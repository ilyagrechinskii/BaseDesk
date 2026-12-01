using Backend.Data;
using Backend.Domain.Models;
using Backend.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Backend.Controllers;

[ApiController]
public abstract class WorkspaceControllerBase(BaseDeskDb db) : Controller
{
    protected Guid UserId { get; private set; }
    protected BaseDeskDb Db { get; } = db;

    public override async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var key = WorkspaceSignIn.SessionKey(Request);
        var now = DateTimeOffset.UtcNow;
        var accountId = key is null ? null : await Db.AccountSessions
            .Where(item => item.TokenHash == key && item.ExpiresAt > now)
            .Select(item => (Guid?)item.AccountId).SingleOrDefaultAsync(Request.HttpContext.RequestAborted);
        if (!accountId.HasValue)
        {
            context.Result = Problem(statusCode: 401, title: "Войдите в аккаунт BaseDesk.");
            return;
        }
        UserId = accountId.Value;
        await next();
    }

    protected IQueryable<Organization> Organizations =>
        Db.Organizations.Where(item => item.Members.Any(member => member.UserId == UserId));

    protected IQueryable<Workspace> Workspaces =>
        Db.Workspaces.Where(item => Organizations.Any(org => org.Id == item.OrganizationId));

    protected static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
