using Backend.Domain.Tasks;

namespace Backend.Contracts.Tasks;

public record TaskResponse(
    Guid Id,
    Guid WorkspaceId,
    string Title,
    string? Description,
    TaskItemStatus Status,
    TaskPriority Priority,
    DateTimeOffset? DueDate,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);