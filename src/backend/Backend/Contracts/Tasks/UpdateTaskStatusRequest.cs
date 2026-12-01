using System.ComponentModel.DataAnnotations;
using Backend.Domain.Tasks;

namespace Backend.Contracts.Tasks;

public record UpdateTaskStatusRequest(
    [Required] TaskItemStatus Status);