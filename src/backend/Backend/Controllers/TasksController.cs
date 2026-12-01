using System.ComponentModel.DataAnnotations;
using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Backend.Controllers;

[Route("api/workspaces/{workspaceId}/tasks")]
public sealed class TasksController(BaseDeskDb db) : WorkspaceControllerBase(db)
{
    private const string StatusPattern = "^(todo|inProgress|done)$";

    private IQueryable<WorkTask> Records(Guid workspaceId) => Db.Tasks.Where(item =>
        item.WorkspaceId == workspaceId && Workspaces.Any(workspace => workspace.Id == item.WorkspaceId));

    [HttpGet]
    public async Task<IActionResult> List(Guid workspaceId, CancellationToken ct)
    {
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();
        return Ok(new { items = await Records(workspaceId).AsNoTracking().OrderBy(item => item.CreatedAt).ToListAsync(ct) });
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> Get(Guid workspaceId, Guid id, CancellationToken ct)
    {
        var task = await Records(workspaceId).AsNoTracking().SingleOrDefaultAsync(item => item.Id == id, ct);
        return task is null ? NotFound() : Ok(task);
    }

    [HttpPost]
    public async Task<IActionResult> Create(Guid workspaceId, TaskInput input, CancellationToken ct)
    {
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();
        if (!await ValidClient(workspaceId, input.ClientId, ct)) return ValidationProblem(ModelState);

        var task = new WorkTask { WorkspaceId = workspaceId, Title = input.Title.Trim() };
        Apply(task, input);
        Db.Tasks.Add(task);
        await Db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Get), new { workspaceId, id = task.Id }, task);
    }

    [HttpPut("{id}")]
    public async Task<IActionResult> Update(Guid workspaceId, Guid id, TaskInput input, CancellationToken ct)
    {
        var task = await Records(workspaceId).SingleOrDefaultAsync(item => item.Id == id, ct);
        if (task is null) return NotFound();
        if (!await ValidClient(workspaceId, input.ClientId, ct)) return ValidationProblem(ModelState);

        Apply(task, input);
        await Db.SaveChangesAsync(ct);
        return Ok(task);
    }

    [HttpPatch("{id}/status")]
    public async Task<IActionResult> UpdateStatus(Guid workspaceId, Guid id, StatusInput input, CancellationToken ct)
    {
        var query = Records(workspaceId).Where(item => item.Id == id);
        var updatedAt = RecordClock.UtcNow;
        var count = await query.ExecuteUpdateAsync(setters => setters
            .SetProperty(item => item.Status, input.Status)
            .SetProperty(item => item.UpdatedAt, updatedAt), ct);
        if (count == 0) return NotFound();

        var task = await query.AsNoTracking().SingleOrDefaultAsync(ct);
        return task is null ? NotFound() : Ok(task);
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> Delete(Guid workspaceId, Guid id, CancellationToken ct)
    {
        var task = await Records(workspaceId).SingleOrDefaultAsync(item => item.Id == id, ct);
        if (task is null) return NotFound();
        Db.Tasks.Remove(task);
        await Db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<bool> ValidClient(Guid workspaceId, Guid? clientId, CancellationToken ct)
    {
        if (clientId is null || await Db.Clients.AnyAsync(item => item.WorkspaceId == workspaceId && item.Id == clientId, ct))
            return true;

        ModelState.AddModelError("clientId", "Клиент не найден в этом рабочем пространстве.");
        return false;
    }

    private static void Apply(WorkTask task, TaskInput input)
    {
        task.Title = input.Title.Trim();
        task.Description = Optional(input.Description);
        task.ClientId = input.ClientId;
        task.Status = input.Status;
        if (input.HasDueAt || task.DueDate != input.DueDate)
            task.DueAt = input.DueAt?.ToUniversalTime();
        task.DueDate = input.DueDate;
        task.Priority = input.Priority;
        task.Assignee = Optional(input.Assignee);
        task.UpdatedAt = RecordClock.UtcNow;
    }

    public sealed class StatusInput
    {
        [Required, RegularExpression(StatusPattern)]
        public string Status { get; init; } = "";
    }

    public sealed class TaskInput
    {
        [Required, StringLength(200)]
        public string Title { get; init; } = "";

        [StringLength(4000)]
        public string? Description { get; init; }

        public Guid? ClientId { get; init; }
        public DateOnly? DueDate { get; init; }
        private DateTimeOffset? dueAt;
        [System.Text.Json.Serialization.JsonIgnore]
        public bool HasDueAt { get; private set; }

        public DateTimeOffset? DueAt
        {
            get => dueAt;
            init { dueAt = value; HasDueAt = true; }
        }

        [RegularExpression(StatusPattern), Required]
        public string Status { get; init; } = "todo";

        [RegularExpression("^(low|medium|high)$"), Required]
        public string Priority { get; init; } = "medium";

        [StringLength(160)]
        public string? Assignee { get; init; }
    }
}
