/*using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Backend.Controllers;

[ApiController]
public abstract class WorkspaceControllerBase(BaseDeskDb db) : Controller
{
    protected Guid UserId { get; private set; }
    protected BaseDeskDb Db { get; } = db;

    public override void OnActionExecuting(ActionExecutingContext context)
    {
        if (!Guid.TryParse(Request.Headers["X-BaseDesk-User"].ToString(), out var userId) || userId == Guid.Empty)
        {
            context.Result = BadRequest(new ProblemDetails
            {
                Status = 400,
                Title = "Отсутствует идентификатор демонстрационного аккаунта."
            });
            return;
        }

        UserId = userId;
    }

    protected IQueryable<Organization> Organizations =>
        Db.Organizations.Where(item => item.Members.Any(member => member.UserId == UserId));

    protected IQueryable<Workspace> Workspaces =>
        Db.Workspaces.Where(item => Organizations.Any(org => org.Id == item.OrganizationId));

    protected static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
*/