using Backend.Contracts.Sections;
using Backend.Domain.Workspaces;

namespace Backend.Domain.Sections;

public class Section
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }
    public SectionType Type { get; set; }
    public string Title { get; set; } = null!;
    public int Position { get; set; }
    public bool Enabled { get; set; } = true;

    public Workspace Workspace { get; set; } = null!;
}