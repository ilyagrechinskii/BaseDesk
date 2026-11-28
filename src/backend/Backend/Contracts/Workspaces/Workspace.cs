using Backend.Domain.Organizations;
using Backend.Domain.Sections;

namespace Backend.Domain.Workspaces;

public class Workspace
{
    public Guid Id { get; set; }
    public Guid OrganizationId { get; set; }
    public string Name { get; set; } = null!;

    public Organization Organization { get; set; } = null!;
    public ICollection<Section> Sections { get; set; } = new List<Section>();
}