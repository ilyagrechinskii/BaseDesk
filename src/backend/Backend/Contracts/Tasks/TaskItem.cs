using System.ComponentModel.DataAnnotations;
using Backend.Domain.Workspaces;

namespace Backend.Domain.Tasks;

public sealed class TaskItem : IAuditableEntity
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }

    [Required, StringLength(200)]
    public string Title { get; set; } = null!;

    [StringLength(4000)]
    public string? Description { get; set; }

    public TaskItemStatus Status { get; set; } = TaskItemStatus.New;
    public TaskPriority Priority { get; set; } = TaskPriority.Medium;

    [StringLength(160)]
    public string? Assignee { get; set; }

    public DateTimeOffset? DueDate { get; set; }

    // Снимок DueDate, для которого уведомление уже отправлено.
    // null — по текущему сроку уведомления ещё не было.
    // Если DueDate изменится, снимок перестанет совпадать — уведомление сработает заново.
    public DateTimeOffset? NotifiedForDueDate { get; set; }

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public Workspace Workspace { get; set; } = null!;
}