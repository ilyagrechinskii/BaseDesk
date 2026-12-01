using System.ComponentModel.DataAnnotations;
using Backend.Data;
using Backend.Infrastructure;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Backend.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(BaseDeskDb db, WorkspaceSignIn signIn) : ControllerBase
{
    [HttpPost("session")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Login(LoginInput input, CancellationToken ct)
    {
        var account = await signIn.Verify(input.Email, input.Password, ct);
        if (account is null) return Problem(statusCode: 401, title: "Неверная электронная почта или пароль.");
        var token = await signIn.StartSession(account, ct);
        return Ok(new { userId = account.Id, account.Email, token });
    }

    [HttpPost("accounts")]
    [EnableRateLimiting("login")]
    public async Task<IActionResult> Register(LoginInput input, CancellationToken ct)
    {
        if (input.Password.Length < 12)
            return Problem(statusCode: 400, title: "Пароль должен содержать не менее 12 символов.");

        var account = signIn.AddAccount(input.Email, input.Password);
        try
        {
            var token = await signIn.StartSession(account, ct);
            return StatusCode(201, new { userId = account.Id, account.Email, token });
        }
        catch (DbUpdateException error) when (error.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation, ConstraintName: "IX_Accounts_Email" })
        {
            return Problem(statusCode: 409, title: "Аккаунт с таким email уже существует. Войдите в него.");
        }
    }

    [HttpDelete("session")]
    public async Task<IActionResult> Logout(CancellationToken ct)
    {
        var key = WorkspaceSignIn.SessionKey(Request);
        if (key is not null)
            await db.AccountSessions.Where(item => item.TokenHash == key).ExecuteDeleteAsync(ct);
        return NoContent();
    }

    public sealed class LoginInput
    {
        [Required, EmailAddress, StringLength(254)]
        public string Email { get; init; } = "";

        [Required, StringLength(256)]
        public string Password { get; init; } = "";
    }
}
