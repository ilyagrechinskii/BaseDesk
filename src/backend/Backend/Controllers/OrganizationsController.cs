using System.ComponentModel.DataAnnotations;
using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[Route("api/organizations")]
public sealed class OrganizationsController(BaseDeskDb db) : WorkspaceControllerBase(db)
{
    [HttpGet("current")]
    public Task<IActionResult> Current(CancellationToken ct) =>
        ReadOrganization(Organizations.Where(org => org.Members.Any(member =>
            member.UserId == UserId && member.Role == OrganizationRole.Owner)), ct);

    [HttpGet("{id}")]
    public Task<IActionResult> Get(Guid id, CancellationToken ct) =>
        ReadOrganization(Organizations.Where(item => item.Id == id), ct);

    [HttpPost]
    public async Task<IActionResult> Create(OrganizationInput input, CancellationToken ct)
    {
        if (await Organizations.AnyAsync(org => org.Members.Any(member =>
            member.UserId == UserId && member.Role == OrganizationRole.Owner), ct))
        {
            return Problem(statusCode: 409, title: "У аккаунта уже есть организация.");
        }

        var org = new Organization { Name = input.Name.Trim(), Description = Optional(input.Description), Logo = input.Logo };
        var workspace = new Workspace { OrganizationId = org.Id, Name = "Основное рабочее пространство" };
        org.Workspaces.Add(workspace);
        org.Members.Add(new OrganizationMember { OrganizationId = org.Id, UserId = UserId, Role = OrganizationRole.Owner });
        foreach (var key in input.SectionKeys)
        {
            workspace.Sections.Add(NewSection(workspace.Id, key));
        }

        Db.Organizations.Add(org);
        await Db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { id = org.Id }, ContextDto(org, workspace));
    }

    private async Task<IActionResult> ReadOrganization(IQueryable<Organization> query, CancellationToken ct)
    {
        var org = await query.AsNoTracking().AsSingleQuery()
            .Include(item => item.Members.Where(member => member.UserId == UserId))
            .Include(item => item.Workspaces)
            .ThenInclude(item => item.Sections).SingleOrDefaultAsync(ct);
        var workspace = org?.Workspaces.SingleOrDefault();
        return org is null || workspace is null ? NotFound() : Ok(ContextDto(org, workspace));
    }

    private object ContextDto(Organization org, Workspace workspace) => new
    {
        membership = new { userId = UserId, role = org.Members.Single(member => member.UserId == UserId).Role },
        organization = new { org.Id, org.Name, org.Description, org.Logo, org.CreatedAt, org.UpdatedAt },
        workspace = WorkspaceDto(workspace),
        sections = workspace.Sections.OrderBy(item => item.Position).Select(SectionDto)
    };

    internal static object WorkspaceDto(Workspace item) => new { item.Id, item.OrganizationId, item.Name };

    internal static object SectionDto(Section item) =>
        new { item.Id, item.WorkspaceId, key = item.Type, item.Title, item.Position, item.Enabled };

    internal static Section NewSection(Guid workspaceId, SectionType key) => new()
    {
        WorkspaceId = workspaceId,
        Type = key,
        Title = key switch
        {
            SectionType.Clients => "Клиенты",
            SectionType.Orders => "Заказы",
            SectionType.Warehouse => "Склад",
            SectionType.Tasks => "Задачи",
            _ => throw new ArgumentOutOfRangeException(nameof(key))
        },
        Position = (int)key - 1
    };

    public sealed class OrganizationInput : IValidatableObject
    {
        [Required(ErrorMessage = "Введите название организации."), StringLength(120, ErrorMessage = "Максимум 120 символов.")]
        public string Name { get; init; } = "";

        [StringLength(1000, ErrorMessage = "Максимум 1000 символов.")]
        public string? Description { get; init; }

        [StringLength(350000, ErrorMessage = "Файл логотипа слишком большой.")]
        public string? Logo { get; init; }

        [Required]
        public SectionType[] SectionKeys { get; init; } = [];

        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (SectionKeys.Length > 4 || SectionKeys.Distinct().Count() != SectionKeys.Length ||
                SectionKeys.Any(key => !Enum.IsDefined(key)))
            {
                yield return new ValidationResult("Выберите уникальные разделы из списка.", ["sectionKeys"]);
            }

            if (Logo is not null && !ValidLogo(Logo))
            {
                yield return new ValidationResult("Загрузите логотип в PNG, JPEG или WebP.", ["logo"]);
            }
        }

        private static bool ValidLogo(string value)
        {
            var separator = value.IndexOf(',');
            if (separator < 0) return false;
            var prefix = value[..separator];
            if (prefix is not ("data:image/png;base64" or "data:image/jpeg;base64" or "data:image/webp;base64"))
                return false;

            var bytes = new byte[(value.Length - separator) * 3 / 4];
            return Convert.TryFromBase64Chars(value.AsSpan(separator + 1), bytes, out var length) &&
                length is > 0 and <= 262144;
        }
    }
}
