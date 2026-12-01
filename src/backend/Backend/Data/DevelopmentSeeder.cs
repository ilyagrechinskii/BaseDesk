using Backend.Domain.Clients;
using Backend.Domain.Organizations;
using Backend.Domain.Sections;
using Backend.Domain.Tasks;
using Backend.Domain.Workspaces;
using Microsoft.EntityFrameworkCore;
using Backend.Contracts.Sections;

namespace Backend.Data;

public static class DevelopmentSeeder
{
    // Стабильные Guid — чтобы повторный запуск не создавал дубликаты
    private static readonly Guid OrgId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid WsId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private static readonly Guid Client1Id = Guid.Parse("33333333-3333-3333-3333-333333333331");
    private static readonly Guid Client2Id = Guid.Parse("33333333-3333-3333-3333-333333333332");
    private static readonly Guid Task1Id = Guid.Parse("44444444-4444-4444-4444-444444444441");
    private static readonly Guid Task2Id = Guid.Parse("44444444-4444-4444-4444-444444444442");

    public static async Task SeedAsync(AppDbContext db, CancellationToken ct = default)
    {
        // ---- Organization ----
        if (!await db.Organizations.AnyAsync(o => o.Id == OrgId, ct))
        {
            db.Organizations.Add(new Organization
            {
                Id = OrgId,
                Name = "Demo Organization",
                Description = "Тестовая организация (Development)",
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync(ct);
        }

        // ---- Workspace ----
        if (!await db.Workspaces.AnyAsync(w => w.Id == WsId, ct))
        {
            db.Workspaces.Add(new Workspace
            {
                Id = WsId,
                OrganizationId = OrgId,
                Name = "Demo Workspace"
            });
            await db.SaveChangesAsync(ct);
        }

        // ---- Sections (если ещё не созданы) ----
        var existingSectionTypes = await db.Sections
            .Where(s => s.WorkspaceId == WsId)
            .Select(s => s.Type)
            .ToListAsync(ct);

        var sectionTypes = new[] { SectionType.Clients, SectionType.Tasks };
        foreach (var type in sectionTypes)
        {
            if (existingSectionTypes.Contains(type)) continue;

            db.Sections.Add(new Section
            {
                Id = Guid.NewGuid(),
                WorkspaceId = WsId,
                Type = type,
                Title = type == SectionType.Clients ? "Клиенты" : "Задачи",
                Position = (int)type - 1,
                Enabled = true
            });
        }
        await db.SaveChangesAsync(ct);

        // ---- Clients ----
        if (!await db.Clients.AnyAsync(c => c.Id == Client1Id, ct))
        {
            db.Clients.Add(new Client
            {
                Id = Client1Id,
                WorkspaceId = WsId,
                Name = "Иван Петров",
                Email = "ivan.petrov@example.com",
                Phone = "+7 900 000-00-01",
                Notes = "Тестовый клиент №1",
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }

        if (!await db.Clients.AnyAsync(c => c.Id == Client2Id, ct))
        {
            db.Clients.Add(new Client
            {
                Id = Client2Id,
                WorkspaceId = WsId,
                Name = "ООО «Ромашка»",
                Email = "contact@romashka.example",
                Phone = "+7 900 000-00-02",
                Notes = "Тестовый клиент №2",
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }
        await db.SaveChangesAsync(ct);

        // ---- Tasks ----
        if (!await db.Tasks.AnyAsync(t => t.Id == Task1Id, ct))
        {
            db.Tasks.Add(new TaskItem
            {
                Id = Task1Id,
                WorkspaceId = WsId,
                Title = "Позвонить клиенту",
                Description = "Договориться о встрече",
                Status = TaskItemStatus.New,
                Priority = TaskPriority.High,
                DueDate = DateTimeOffset.UtcNow.AddDays(3),
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }

        if (!await db.Tasks.AnyAsync(t => t.Id == Task2Id, ct))
        {
            db.Tasks.Add(new TaskItem
            {
                Id = Task2Id,
                WorkspaceId = WsId,
                Title = "Подготовить коммерческое предложение",
                Description = "Для ООО «Ромашка»",
                Status = TaskItemStatus.InProgress,
                Priority = TaskPriority.Critical,
                DueDate = DateTimeOffset.UtcNow.AddDays(7),
                CreatedAt = DateTimeOffset.UtcNow,
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }

        await db.SaveChangesAsync(ct);
    }
}