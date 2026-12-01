using System.ComponentModel.DataAnnotations;
using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[Route("api/workspaces/{workspaceId}/clients")]
public sealed class ClientsController(BaseDeskDb db) : WorkspaceControllerBase(db)
{
    private IQueryable<Client> Records(Guid workspaceId) => Db.Clients.Where(item =>
        item.WorkspaceId == workspaceId && Workspaces.Any(workspace => workspace.Id == item.WorkspaceId));

    [HttpGet]
    public async Task<IActionResult> List(Guid workspaceId, CancellationToken ct)
    {
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();
        var list = await Records(workspaceId).AsNoTracking().OrderBy(item => item.Name).ThenBy(item => item.Id).ToListAsync(ct);
        return Ok(new { items = list.Select(ToDto) });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(Guid workspaceId, Guid id, CancellationToken ct)
    {
        var client = await Records(workspaceId).AsNoTracking().SingleOrDefaultAsync(item => item.Id == id, ct);
        return client is null ? NotFound() : Ok(ToDto(client));
    }

    [HttpPost]
    public async Task<IActionResult> Create(Guid workspaceId, ClientInput input, CancellationToken ct)
    {
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();
        var client = new Client { WorkspaceId = workspaceId, Name = input.Name.Trim() };
        Apply(client, input);
        Db.Clients.Add(client);
        await Db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { workspaceId, id = client.Id }, ToDto(client));
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(Guid workspaceId, Guid id, ClientInput input, CancellationToken ct)
    {
        var client = await Records(workspaceId).SingleOrDefaultAsync(item => item.Id == id, ct);
        if (client is null) return NotFound();
        Apply(client, input);
        await Db.SaveChangesAsync(ct);
        return Ok(ToDto(client));
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(Guid workspaceId, Guid id, CancellationToken ct)
    {
        var client = await Records(workspaceId).SingleOrDefaultAsync(item => item.Id == id, ct);
        if (client is null) return NotFound();
        if (await Db.Tasks.AnyAsync(item => item.WorkspaceId == workspaceId && item.ClientId == id, ct))
        {
            return Problem(statusCode: 409, title: "Клиент связан с задачами. Снимите связь перед удалением.");
        }
        Db.Clients.Remove(client);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void Apply(Client client, ClientInput input)
    {
        client.Name = input.Name.Trim();
        client.Email = Optional(input.Email);
        client.Phone = Optional(input.Phone);
        client.Notes = Optional(input.Notes);
        if (input.HasLastContact) client.LastContact = input.LastContact;
        if (input.HasOwner) client.Owner = Optional(input.Owner);
        client.UpdatedAt = RecordClock.UtcNow;
    }

    private static object ToDto(Client item) =>
        new { item.Id, item.WorkspaceId, item.Name, item.Email, item.Phone, item.Notes, item.LastContact, item.Owner, item.CreatedAt, item.UpdatedAt };

    public sealed class ClientInput
    {
        [Required(ErrorMessage = "Введите имя или название компании."), StringLength(160, ErrorMessage = "Максимум 160 символов.")]
        public string Name { get; init; } = "";

        [StringLength(254, ErrorMessage = "Максимум 254 символа."), EmailAddress(ErrorMessage = "Введите корректный адрес электронной почты.")]
        public string? Email { get; init; }

        [StringLength(32, ErrorMessage = "Максимум 32 символа.")]
        public string? Phone { get; init; }

        [StringLength(2000, ErrorMessage = "Максимум 2000 символов.")]
        public string? Notes { get; init; }

        [System.Text.Json.Serialization.JsonIgnore]
        public bool HasLastContact { get; private set; }

        [System.Text.Json.Serialization.JsonIgnore]
        public bool HasOwner { get; private set; }

        private DateOnly? lastContact;
        private string? owner;

        public DateOnly? LastContact
        {
            get => lastContact;
            init { lastContact = value; HasLastContact = true; }
        }

        [StringLength(160)]
        public string? Owner
        {
            get => owner;
            init { owner = value; HasOwner = true; }
        }
    }
}
