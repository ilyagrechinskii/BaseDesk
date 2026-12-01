using Backend.Domain.Members;
using Backend.Domain.Workspaces;

namespace Backend.Domain.Organizations;

public class Organization : IAuditableEntity
{
    public Guid Id { get; set; }
    public string Name { get; set; } = null!;
    public string? Description { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public ICollection<Workspace> Workspaces { get; set; } = new List<Workspace>();
    public ICollection<OrganizationMember> Members { get; set; } = new List<OrganizationMember>();
}