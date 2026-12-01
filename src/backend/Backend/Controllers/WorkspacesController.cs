using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using static Backend.Controllers.OrganizationsController;

namespace Backend.Controllers;

[Route("api/workspaces/{workspaceId}")]
public sealed class WorkspacesController(BaseDeskDb db) : WorkspaceControllerBase(db)
{
    [HttpGet]
    public async Task<IActionResult> Get(Guid workspaceId, CancellationToken ct)
    {
        var workspace = await Workspaces.AsNoTracking().SingleOrDefaultAsync(item => item.Id == workspaceId, ct);
        return workspace is null ? NotFound() : Ok(WorkspaceDto(workspace));
    }

    [HttpGet("sections")]
    public async Task<IActionResult> Sections(Guid workspaceId, CancellationToken ct)
    {
        var workspace = await Workspaces.AsNoTracking().Include(item => item.Sections)
            .SingleOrDefaultAsync(item => item.Id == workspaceId, ct);
        return workspace is null ? NotFound() : Ok(new
        {
            items = workspace.Sections.OrderBy(item => item.Position).Select(SectionDto)
        });
    }

    [HttpPut("sections/{key}")]
    public async Task<IActionResult> Connect(Guid workspaceId, SectionType key, CancellationToken ct)
    {
        if (!Enum.IsDefined(key)) return Problem(statusCode: 400, title: "Неизвестный раздел.");
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();

        var existing = Db.Sections.Where(item => item.WorkspaceId == workspaceId && item.Type == key);
        var section = await existing.SingleOrDefaultAsync(ct);
        if (section is not null)
        {
            if (!section.Enabled)
            {
                section.Enabled = true;
                await Db.SaveChangesAsync(ct);
            }
            return Ok(SectionDto(section));
        }

        section = NewSection(workspaceId, key);
        Db.Sections.Add(section);
        try
        {
            await Db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            Db.Entry(section).State = EntityState.Detached;
            section = await existing.SingleAsync(ct);
            if (!section.Enabled)
            {
                section.Enabled = true;
                await Db.SaveChangesAsync(ct);
            }
        }
        return Ok(SectionDto(section));
    }

    [HttpDelete("sections/{key}")]
    public async Task<IActionResult> Disconnect(Guid workspaceId, SectionType key, CancellationToken ct)
    {
        if (!Enum.IsDefined(key)) return Problem(statusCode: 400, title: "Неизвестный раздел.");
        if (!await Workspaces.AnyAsync(item => item.Id == workspaceId, ct)) return NotFound();
        var section = await Db.Sections.SingleOrDefaultAsync(item => item.WorkspaceId == workspaceId && item.Type == key, ct);
        if (section is null) return NotFound();
        if (section.Enabled)
        {
            section.Enabled = false;
            await Db.SaveChangesAsync(ct);
        }
        return Ok(SectionDto(section));
    }
}
