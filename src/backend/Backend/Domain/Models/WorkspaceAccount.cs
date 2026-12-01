using System.ComponentModel.DataAnnotations;

namespace Backend.Domain.Models;

public sealed class WorkspaceAccount
{
    public Guid Id { get; set; }
    [MaxLength(254)]
    public required string Email { get; set; }
    [MaxLength(512)]
    public required string PasswordHash { get; set; }
}

public sealed class AccountSession
{
    [MaxLength(64)]
    public required string TokenHash { get; init; }
    public Guid AccountId { get; init; }
    public DateTimeOffset ExpiresAt { get; init; }
}
