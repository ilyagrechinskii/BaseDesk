using System.Text.Json;
using System.Text.Json.Serialization;
using Backend.Contracts.Common;
using Backend.Contracts.Organizations;
using Backend.Contracts.Sections;
using Backend.Contracts.Workspaces;
using Backend.Data;
using Backend.Domain.Organizations;
using Backend.Domain.Sections;
using Backend.Domain.Workspaces;
using Backend.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Backend.Contracts.Tasks;
using Backend.Domain.Tasks;
using Microsoft.Extensions.Hosting;
using Serilog;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

var migrateWorkspace = args.Contains("--migrate");
var provisionAccount = args.Contains("--provision-account");
var legacyApi = args.Contains("--legacy-api");
var builder = WebApplication.CreateBuilder(args.Where(arg =>
    arg is not ("--migrate" or "--provision-account" or "--legacy-api")).ToArray());

var workspaceConnection = builder.Configuration.GetConnectionString("BaseDesk");
if (!legacyApi)
{
    if (string.IsNullOrWhiteSpace(workspaceConnection))
        throw new InvalidOperationException("Set ConnectionStrings__BaseDesk to start the workspace API.");
    builder.Services.AddControllers(options =>
        options.ModelMetadataDetailsProviders.Add(new Microsoft.AspNetCore.Mvc.ModelBinding.Metadata.SystemTextJsonValidationMetadataProvider()))
        .AddJsonOptions(options =>
        {
            options.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
            options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
        });
    builder.Services.AddProblemDetails();
    builder.Services.Configure<Microsoft.AspNetCore.Mvc.JsonOptions>(options => options.AllowInputFormatterExceptionMessages = false);
    builder.Services.AddExceptionHandler<Backend.Errors.ApiExceptionHandler>();
    builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
        policy.WithOrigins("basedesk://app").AllowAnyHeader().AllowAnyMethod()));
    builder.Services.AddDbContext<BaseDeskDb>(options => options.UseNpgsql(workspaceConnection));

    builder.Services.AddScoped<WorkspaceSignIn>();
    builder.Services.AddRateLimiter(options =>
    {
        options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
        options.AddPolicy("login", context => RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
    });

    var workspaceApp = builder.Build();
    if (migrateWorkspace || provisionAccount)
    {
        await using var scope = workspaceApp.Services.CreateAsyncScope();
        var workspaceDb = scope.ServiceProvider.GetRequiredService<BaseDeskDb>();
        if (migrateWorkspace) await workspaceDb.Database.MigrateAsync();
        if (provisionAccount) await WorkspaceSignIn.Provision(workspaceDb,
            builder.Configuration["BaseDeskAuth:Email"], builder.Configuration["BaseDeskAuth:Password"]);
        return;
    }

    workspaceApp.UseExceptionHandler();
    workspaceApp.UseStatusCodePages();
    workspaceApp.UseRouting();
    workspaceApp.UseCors();
    workspaceApp.UseRateLimiter();
    workspaceApp.MapControllers();
    workspaceApp.MapGet("/api/health", () => Results.Ok(new { application = "BaseDesk", status = "ok" }));
    await workspaceApp.RunAsync();
    return;
}

if (migrateWorkspace || provisionAccount)
    throw new InvalidOperationException("Workspace commands require the workspace API mode.");

Log.Logger = new LoggerConfiguration()
    .ReadFrom.Configuration(new ConfigurationBuilder()
        .SetBasePath(Directory.GetCurrentDirectory())
        .AddJsonFile("appsettings.json", optional: false)
        .AddJsonFile($"appsettings.{Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? "Production"}.json", optional: true)
        .AddUserSecrets<Program>(optional: true)
        .AddEnvironmentVariables()
        .Build())
    .CreateLogger();

try
{
    //var builder = WebApplication.CreateBuilder(args);
    builder.Host.UseSerilog();
}
catch (Exception ex)
{
    Log.Fatal(ex, "Host terminated unexpectedly");
    throw;
}
finally
{
    Log.CloseAndFlush();
}

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(
        new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
});

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

var isDevelopment = builder.Environment.IsDevelopment();

builder.Services.AddDbContext<AppDbContext>(options =>
    options
        .UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
        .UseAsyncSeeding(async (context, _, ct) =>
        {
            // Сидинг только в Development. Защита на случай,
            // если миграции применят в другом окружении (например, вручную).
            if (!isDevelopment) return;

            await DevelopmentSeeder.SeedAsync((AppDbContext)context, ct);
        }));

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();

    var pending = (await db.Database.GetPendingMigrationsAsync()).ToList();
    if (pending.Count > 0)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogInformation("Применяются миграции: {Migrations}", string.Join(", ", pending));
        await db.Database.MigrateAsync();
    }
    else
    {
        await DevelopmentSeeder.SeedAsync(db);
    }
}

app.UseExceptionHandler();

app.UseStatusCodePages(async context =>
{
    var response = context.HttpContext.Response;
    var (code, message) = response.StatusCode switch
    {
        400 => ("invalid_request", "Запрос содержит некорректные данные."),
        401 => ("unauthorized", "Требуется авторизация."),
        403 => ("forbidden", "Доступ запрещён."),
        404 => ("not_found", "Ресурс не найден."),
        405 => ("method_not_allowed", "HTTP-метод не поддерживается."),
        415 => ("unsupported_media_type", "Неподдерживаемый тип содержимого."),
        _ => ("error", "Ошибка при обработке запроса.")
    };
    await response.WriteAsJsonAsync(new ErrorResponse(code, message));
});

app.MapGet("/api/health", () => Results.Json(new { status = "ok" }));

// ============================================================
// Organizations
// ============================================================

app.MapPost("/api/organizations", async (CreateOrganizationRequest req, AppDbContext db) =>
{
    var name = req.Name.Trim();
    var desc = req.Description?.Trim();

    if (string.IsNullOrWhiteSpace(name))
        return ApiResults.ValidationProblem(new[] { new FieldError("name", "Поле обязательно.") });

    if (await db.Organizations.AnyAsync(o => o.Name == name))
        return ApiResults.Conflict($"Организация с именем '{name}' уже существует.");

    var org = new Organization { Name = name, Description = desc };
    db.Organizations.Add(org);
    await db.SaveChangesAsync();

    return Results.Created(
        $"/api/organizations/{org.Id}",
        new OrganizationResponse(org.Id, org.Name, org.Description, org.CreatedAt, org.UpdatedAt, 0, 0));
})
.AddEndpointFilter<ValidationFilter<CreateOrganizationRequest>>();

app.MapGet("/api/organizations/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var org = await db.Organizations.AsNoTracking().FirstOrDefaultAsync(o => o.Id == id);
    if (org is null)
        return ApiResults.NotFound($"Организация {id} не найдена.");

    var wc = await db.Workspaces.CountAsync(w => w.OrganizationId == id);
    var mc = await db.Members.CountAsync(m => m.OrganizationId == id);

    return Results.Ok(new OrganizationResponse(
        org.Id, org.Name, org.Description, org.CreatedAt, org.UpdatedAt, wc, mc));
});

app.MapPut("/api/organizations/{id:guid}",
    async (Guid id, UpdateOrganizationRequest req, AppDbContext db) =>
    {
        var name = req.Name.Trim();
        var desc = req.Description?.Trim();

        if (string.IsNullOrWhiteSpace(name))
            return ApiResults.ValidationProblem(new[] { new FieldError("name", "Поле обязательно.") });

        var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == id);
        if (org is null)
            return ApiResults.NotFound($"Организация {id} не найдена.");

        if (await db.Organizations.AnyAsync(o => o.Id != id && o.Name == name))
            return ApiResults.Conflict($"Организация с именем '{name}' уже существует.");

        org.Name = name;
        org.Description = desc;
        await db.SaveChangesAsync();

        var wc = await db.Workspaces.CountAsync(w => w.OrganizationId == id);
        var mc = await db.Members.CountAsync(m => m.OrganizationId == id);

        return Results.Ok(new OrganizationResponse(
            org.Id, org.Name, org.Description, org.CreatedAt, org.UpdatedAt, wc, mc));
    })
.AddEndpointFilter<ValidationFilter<UpdateOrganizationRequest>>();

app.MapDelete("/api/organizations/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var org = await db.Organizations.FirstOrDefaultAsync(o => o.Id == id);
    if (org is null)
        return ApiResults.NotFound($"Организация {id} не найдена.");

    if (await db.Workspaces.AnyAsync(w => w.OrganizationId == id))
        return ApiResults.Conflict("Нельзя удалить организацию, содержащую рабочие пространства.");

    db.Organizations.Remove(org);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// ============================================================
// Workspaces
// ============================================================

app.MapGet("/api/organizations/{orgId:guid}/workspaces",
    async (Guid orgId, AppDbContext db) =>
    {
        if (!await db.Organizations.AnyAsync(o => o.Id == orgId))
            return ApiResults.NotFound($"Организация {orgId} не найдена.");

        var list = await db.Workspaces
            .AsNoTracking()
            .Where(w => w.OrganizationId == orgId)
            .Include(w => w.Sections)
            .ToListAsync();

        return Results.Ok(list.Select(MapWorkspace).ToList());
    });

app.MapPost("/api/organizations/{orgId:guid}/workspaces",
    async (Guid orgId, CreateWorkspaceRequest req, AppDbContext db) =>
    {
        var name = req.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
            return ApiResults.ValidationProblem(new[] { new FieldError("name", "Поле обязательно.") });

        if (!await db.Organizations.AnyAsync(o => o.Id == orgId))
            return ApiResults.NotFound($"Организация {orgId} не найдена.");

        if (await db.Workspaces.AnyAsync(w => w.OrganizationId == orgId && w.Name == name))
            return ApiResults.Conflict($"Рабочее пространство с именем '{name}' уже существует в этой организации.");

        var ws = new Workspace
        {
            OrganizationId = orgId,
            Name = name,
            Sections = (req.Sections ?? Array.Empty<SectionItemRequest>())
                .Select(s => new Section
                {
                    Type = s.Type,
                    Title = s.Title.Trim(),
                    Position = s.Position,
                    Enabled = s.Enabled ?? true
                })
                .ToList()
        };

        db.Workspaces.Add(ws);
        await db.SaveChangesAsync();

        return Results.Created($"/api/workspaces/{ws.Id}", MapWorkspace(ws));
    })
.AddEndpointFilter<ValidationFilter<CreateWorkspaceRequest>>();

app.MapGet("/api/workspaces/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var ws = await db.Workspaces
        .AsNoTracking()
        .Include(w => w.Sections)
        .FirstOrDefaultAsync(w => w.Id == id);

    return ws is null
        ? ApiResults.NotFound($"Рабочее пространство {id} не найдено.")
        : Results.Ok(MapWorkspace(ws));
});

app.MapPut("/api/workspaces/{id:guid}",
    async (Guid id, UpdateWorkspaceRequest req, AppDbContext db) =>
    {
        var name = req.Name.Trim();
        if (string.IsNullOrWhiteSpace(name))
            return ApiResults.ValidationProblem(new[] { new FieldError("name", "Поле обязательно.") });

        var ws = await db.Workspaces
            .Include(w => w.Sections)
            .FirstOrDefaultAsync(w => w.Id == id);
        if (ws is null)
            return ApiResults.NotFound($"Рабочее пространство {id} не найдено.");

        if (await db.Workspaces.AnyAsync(w =>
                w.Id != id && w.OrganizationId == ws.OrganizationId && w.Name == name))
            return ApiResults.Conflict($"Рабочее пространство с именем '{name}' уже существует в этой организации.");

        ws.Name = name;
        await db.SaveChangesAsync();

        return Results.Ok(MapWorkspace(ws));
    })
.AddEndpointFilter<ValidationFilter<UpdateWorkspaceRequest>>();

app.MapDelete("/api/workspaces/{id:guid}", async (Guid id, AppDbContext db) =>
{
    var ws = await db.Workspaces.FirstOrDefaultAsync(w => w.Id == id);
    if (ws is null)
        return ApiResults.NotFound($"Рабочее пространство {id} не найдено.");

    db.Workspaces.Remove(ws);
    await db.SaveChangesAsync();
    return Results.NoContent();
});

// ============================================================
// Sections
// ============================================================

app.MapGet("/api/workspaces/{id:guid}/sections",
    async (Guid id, AppDbContext db) =>
    {
        if (!await db.Workspaces.AnyAsync(w => w.Id == id))
            return ApiResults.NotFound($"Рабочее пространство {id} не найдено.");

        var sections = await db.Sections
            .AsNoTracking()
            .Where(s => s.WorkspaceId == id)
            .OrderBy(s => s.Position)
            .ToListAsync();

        return Results.Ok(sections.Select(MapSection).ToList());
    });

app.MapPut("/api/workspaces/{id:guid}/sections",
    async (Guid id, UpdateSectionsRequest req, AppDbContext db) =>
    {
        if (!await db.Workspaces.AnyAsync(w => w.Id == id))
            return ApiResults.NotFound($"Рабочее пространство {id} не найдено.");

        // DELETE + INSERT делаем атомарно, чтобы не нарушить уникальные
        // индексы (WorkspaceId, Type) и (WorkspaceId, Position) на полпути.
        await using var tx = await db.Database.BeginTransactionAsync();

        await db.Sections.Where(s => s.WorkspaceId == id).ExecuteDeleteAsync();

        var newSections = req.Sections
            .Select(s => new Section
            {
                WorkspaceId = id,
                Type = s.Type,
                Title = s.Title.Trim(),
                Position = s.Position,
                Enabled = s.Enabled ?? true
            })
            .ToList();

        db.Sections.AddRange(newSections);
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        return Results.Ok(newSections.OrderBy(s => s.Position).Select(MapSection).ToList());
    })
.AddEndpointFilter<ValidationFilter<UpdateSectionsRequest>>();

// ============================================================
// Tasks
// ============================================================

app.MapGet("/api/workspaces/{workspaceId:guid}/tasks",
    async (Guid workspaceId,
           string? status, string? priority,
           DateTimeOffset? dueFrom, DateTimeOffset? dueTo,
           string? search,
           AppDbContext db) =>
    {
        if (!await db.Workspaces.AnyAsync(w => w.Id == workspaceId))
            return ApiResults.NotFound($"Рабочее пространство {workspaceId} не найдено.");

        var query = db.Tasks.AsNoTracking().Where(t => t.WorkspaceId == workspaceId);

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<TaskItemStatus>(status, ignoreCase: true, out var st) ||
                !Enum.IsDefined(st))
                return ApiResults.ValidationProblem(new[] {
                    new FieldError("status", "Недопустимый статус.") });
            query = query.Where(t => t.Status == st);
        }

        if (!string.IsNullOrWhiteSpace(priority))
        {
            if (!Enum.TryParse<TaskPriority>(priority, ignoreCase: true, out var pr) ||
                !Enum.IsDefined(pr))
                return ApiResults.ValidationProblem(new[] {
                    new FieldError("priority", "Недопустимый приоритет.") });
            query = query.Where(t => t.Priority == pr);
        }

        if (dueFrom.HasValue) query = query.Where(t => t.DueDate != null && t.DueDate >= dueFrom);
        if (dueTo.HasValue) query = query.Where(t => t.DueDate != null && t.DueDate <= dueTo);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim();
            query = query.Where(t => EF.Functions.ILike(t.Title, $"%{s}%"));
        }

        var list = await query
            .OrderBy(t => t.DueDate == null)   // задачи со сроком — выше
            .ThenBy(t => t.DueDate)
            .ThenByDescending(t => t.CreatedAt)
            .ToListAsync();

        return Results.Ok(list.Select(MapTask).ToList());
    });

app.MapGet("/api/workspaces/{workspaceId:guid}/tasks/{id:guid}",
    async (Guid workspaceId, Guid id, AppDbContext db) =>
    {
        var task = await db.Tasks.AsNoTracking()
            .FirstOrDefaultAsync(t => t.Id == id && t.WorkspaceId == workspaceId);

        return task is null
            ? ApiResults.NotFound($"Задача {id} не найдена в рабочем пространстве {workspaceId}.")
            : Results.Ok(MapTask(task));
    });

app.MapPost("/api/workspaces/{workspaceId:guid}/tasks",
    async (Guid workspaceId, CreateTaskRequest req, AppDbContext db) =>
    {
        if (!await db.Workspaces.AnyAsync(w => w.Id == workspaceId))
            return ApiResults.NotFound($"Рабочее пространство {workspaceId} не найдено.");

        if (req.Status is { } s && !Enum.IsDefined(s))
            return ApiResults.ValidationProblem(new[] {
                new FieldError("status", "Недопустимый статус.") });
        if (req.Priority is { } p && !Enum.IsDefined(p))
            return ApiResults.ValidationProblem(new[] {
                new FieldError("priority", "Недопустимый приоритет.") });

        var task = new TaskItem
        {
            WorkspaceId = workspaceId,
            Title = req.Title.Trim(),
            Description = req.Description?.Trim(),
            Status = req.Status ?? TaskItemStatus.New,
            Priority = req.Priority ?? TaskPriority.Medium,
            DueDate = req.DueDate?.ToUniversalTime()
        };

        db.Tasks.Add(task);
        await db.SaveChangesAsync();

        return Results.Created($"/api/workspaces/{workspaceId}/tasks/{task.Id}", MapTask(task));
    })
.AddEndpointFilter<ValidationFilter<CreateTaskRequest>>();

app.MapPut("/api/workspaces/{workspaceId:guid}/tasks/{id:guid}",
    async (Guid workspaceId, Guid id, UpdateTaskRequest req, AppDbContext db) =>
    {
        var task = await db.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.WorkspaceId == workspaceId);
        if (task is null)
            return ApiResults.NotFound($"Задача {id} не найдена в рабочем пространстве {workspaceId}.");

        if (req.Status is { } s && !Enum.IsDefined(s))
            return ApiResults.ValidationProblem(new[] {
                new FieldError("status", "Недопустимый статус.") });
        if (req.Priority is { } p && !Enum.IsDefined(p))
            return ApiResults.ValidationProblem(new[] {
                new FieldError("priority", "Недопустимый приоритет.") });

        task.Title = req.Title.Trim();
        task.Description = req.Description?.Trim();
        if (req.Status.HasValue) task.Status = req.Status.Value;
        if (req.Priority.HasValue) task.Priority = req.Priority.Value;
        task.DueDate = req.DueDate?.ToUniversalTime();

        await db.SaveChangesAsync();
        return Results.Ok(MapTask(task));
    })
.AddEndpointFilter<ValidationFilter<UpdateTaskRequest>>();

app.MapPatch("/api/workspaces/{workspaceId:guid}/tasks/{id:guid}/status",
    async (Guid workspaceId, Guid id, UpdateTaskStatusRequest req, AppDbContext db) =>
    {
        if (!Enum.IsDefined(req.Status))
            return ApiResults.ValidationProblem(new[] {
                new FieldError("status", "Недопустимый статус.") });

        var task = await db.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.WorkspaceId == workspaceId);
        if (task is null)
            return ApiResults.NotFound($"Задача {id} не найдена в рабочем пространстве {workspaceId}.");

        task.Status = req.Status;
        await db.SaveChangesAsync();
        return Results.Ok(MapTask(task));
    })
.AddEndpointFilter<ValidationFilter<UpdateTaskStatusRequest>>();

app.MapDelete("/api/workspaces/{workspaceId:guid}/tasks/{id:guid}",
    async (Guid workspaceId, Guid id, AppDbContext db) =>
    {
        var task = await db.Tasks
            .FirstOrDefaultAsync(t => t.Id == id && t.WorkspaceId == workspaceId);
        if (task is null)
            return ApiResults.NotFound($"Задача {id} не найдена в рабочем пространстве {workspaceId}.");

        db.Tasks.Remove(task);
        await db.SaveChangesAsync();
        return Results.NoContent();
    });

// ============================================================
// Mappers
// ============================================================

static WorkspaceResponse MapWorkspace(Workspace w) =>
    new(w.Id, w.OrganizationId, w.Name,
        w.Sections.OrderBy(s => s.Position).Select(MapSection).ToList());

static SectionResponse MapSection(Section s) =>
    new(s.Id, s.WorkspaceId, s.Type, s.Title, s.Position, s.Enabled);

static TaskResponse MapTask(TaskItem t) =>
    new(t.Id, t.WorkspaceId, t.Title, t.Description,
        t.Status, t.Priority, t.DueDate, t.CreatedAt, t.UpdatedAt);

app.Run();
