using Backend.Domain.Workspaces;

namespace Backend.Domain.Tasks;

public class TaskItem : IAuditableEntity
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }

    public string Title { get; set; } = null!;               // обязательное, ≤200
    public string? Description { get; set; }                  // опциональное, text
    public TaskStatus Status { get; set; } = TaskStatus.New;  // по умолчанию New
    public TaskPriority Priority { get; set; } = TaskPriority.Medium;
    public DateTimeOffset? DueDate { get; set; }              // опциональное

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public Workspace Workspace { get; set; } = null!;
}