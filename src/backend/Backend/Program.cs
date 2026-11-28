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

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.Converters.Add(
        new JsonStringEnumConverter(JsonNamingPolicy.CamelCase));
});

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

var app = builder.Build();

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
// Mappers
// ============================================================

static WorkspaceResponse MapWorkspace(Workspace w) =>
    new(w.Id, w.OrganizationId, w.Name,
        w.Sections.OrderBy(s => s.Position).Select(MapSection).ToList());

static SectionResponse MapSection(Section s) =>
    new(s.Id, s.WorkspaceId, s.Type, s.Title, s.Position, s.Enabled);

app.Run();
