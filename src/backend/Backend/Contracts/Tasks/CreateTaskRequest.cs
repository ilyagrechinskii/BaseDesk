using System.ComponentModel.DataAnnotations;
using Backend.Domain.Tasks;

namespace Backend.Contracts.Tasks;

public record CreateTaskRequest(
    [Required, StringLength(200, MinimumLength = 1)] string Title,
    [StringLength(5000)] string? Description,
    TaskItemStatus? Status,
    TaskPriority? Priority,
    DateTimeOffset? DueDate);