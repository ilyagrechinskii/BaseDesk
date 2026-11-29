using Backend.Domain.Workspaces;

namespace Backend.Domain.Clients;

public class Client : IAuditableEntity
{
    public Guid Id { get; set; }
    public Guid WorkspaceId { get; set; }

    public string Name { get; set; } = null!;        // обязательное, ≤120
    public string? Email { get; set; }               // опциональное, ≤200
    public string? Phone { get; set; }               // опциональное, ≤50
    public string? Notes { get; set; }               // опциональное, text

    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    public Workspace Workspace { get; set; } = null!;
}