using Backend.Domain.Clients;
using Backend.Domain.Organizations;
using Backend.Domain.Sections;
using Backend.Domain.Tasks;

namespace Backend.Domain.Workspaces;

public class Workspace
{
    public Guid Id { get; set; }
    public Guid OrganizationId { get; set; }
    public string Name { get; set; } = null!;

    public Organization Organization { get; set; } = null!;
    public ICollection<Section> Sections { get; set; } = new List<Section>();
    public ICollection<Client> Clients { get; set; } = new List<Client>();
    public ICollection<TaskItem> Tasks { get; set; } = new List<TaskItem>();
}