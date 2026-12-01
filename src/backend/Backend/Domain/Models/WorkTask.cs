using System.ComponentModel.DataAnnotations;

namespace Backend.Domain.Models;

public sealed class WorkTask
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid WorkspaceId { get; init; }
    public Guid? ClientId { get; set; }

    [MaxLength(200)]
    public required string Title { get; set; }

    [MaxLength(4000)]
    public string? Description { get; set; }

    [MaxLength(10)]
    public string Status { get; set; } = "todo";

    [MaxLength(6)]
    public string Priority { get; set; } = "medium";

    [MaxLength(160)]
    public string? Assignee { get; set; }

    public DateOnly? DueDate { get; set; }
    public DateTimeOffset? DueAt { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = RecordClock.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = RecordClock.UtcNow;
}
