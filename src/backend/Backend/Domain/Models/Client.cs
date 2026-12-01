using System.ComponentModel.DataAnnotations;

namespace Backend.Domain.Models;

public sealed class Client
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required Guid WorkspaceId { get; init; }

    [MaxLength(160)]
    public required string Name { get; set; }

    [MaxLength(254)]
    public string? Email { get; set; }

    [MaxLength(32)]
    public string? Phone { get; set; }

    [MaxLength(2000)]
    public string? Notes { get; set; }

    public DateOnly? LastContact { get; set; }

    [MaxLength(160)]
    public string? Owner { get; set; }

    public DateTimeOffset CreatedAt { get; init; } = RecordClock.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = RecordClock.UtcNow;
}
