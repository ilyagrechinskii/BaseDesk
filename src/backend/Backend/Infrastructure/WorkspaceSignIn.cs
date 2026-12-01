using System.ComponentModel.DataAnnotations;
using System.Security.Cryptography;
using System.Text;
using Backend.Data;
using Backend.Domain.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Backend.Infrastructure;

public sealed class WorkspaceSignIn(BaseDeskDb db)
{
    private static readonly PasswordHasher<WorkspaceAccount> Hasher = new();
    private static readonly WorkspaceAccount Unknown = new() { Email = "", PasswordHash = "" };

    static WorkspaceSignIn() =>
        Unknown.PasswordHash = Hasher.HashPassword(Unknown, Convert.ToHexString(RandomNumberGenerator.GetBytes(32)));

    public async Task<WorkspaceAccount?> Verify(string email, string password, CancellationToken ct)
    {
        var normalized = email.Trim().ToLowerInvariant();
        var account = await db.Accounts.SingleOrDefaultAsync(item => item.Email == normalized, ct);
        var candidate = account ?? Unknown;
        var result = Hasher.VerifyHashedPassword(candidate, candidate.PasswordHash, password);
        if (result == PasswordVerificationResult.Failed || account is null) return null;
        if (result == PasswordVerificationResult.SuccessRehashNeeded)
            account.PasswordHash = Hasher.HashPassword(account, password);
        return account;
    }

    public WorkspaceAccount AddAccount(string email, string password)
    {
        var account = new WorkspaceAccount
        {
            Id = Guid.NewGuid(), Email = email.Trim().ToLowerInvariant(), PasswordHash = ""
        };
        account.PasswordHash = Hasher.HashPassword(account, password);
        db.Accounts.Add(account);
        return account;
    }

    public async Task<string> StartSession(WorkspaceAccount account, CancellationToken ct)
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        var now = DateTimeOffset.UtcNow;
        await db.AccountSessions.Where(item => item.AccountId == account.Id && item.ExpiresAt <= now)
            .ExecuteDeleteAsync(ct);
        db.AccountSessions.Add(new AccountSession
        {
            TokenHash = Hash(token), AccountId = account.Id, ExpiresAt = now.AddDays(7)
        });
        await db.SaveChangesAsync(ct);
        return token;
    }

    public static string? SessionKey(HttpRequest request)
    {
        var header = request.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) return null;
        var token = header[7..];
        return token.Length == 64 && token.All(Uri.IsHexDigit) ? Hash(token) : null;
    }

    public static async Task Provision(BaseDeskDb db, string? email, string? password)
    {
        email = email?.Trim().ToLowerInvariant();
        if (string.IsNullOrEmpty(email) || email.Length > 254 || !new EmailAddressAttribute().IsValid(email) ||
            password is null || password.Length is < 12 or > 256)
            throw new InvalidOperationException("Set BaseDeskAuth__Email and BaseDeskAuth__Password (12 to 256 characters).");

        var account = await db.Accounts.SingleOrDefaultAsync(item => item.Email == email);
        if (account is null)
        {
            // Keep the workspace ID associated with an existing demo email when the operator provisions it.
            var id = Guid.ParseExact(Hash("basedesk-demo:" + email)[..32], "N");
            account = new WorkspaceAccount { Id = id, Email = email, PasswordHash = "" };
            db.Accounts.Add(account);
        }

        account.PasswordHash = Hasher.HashPassword(account, password);
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.AccountSessions.Where(item => item.AccountId == account.Id).ExecuteDeleteAsync();
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }

    private static string Hash(string value) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));
}
