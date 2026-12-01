using Backend.Domain.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public sealed class BaseDeskDb(DbContextOptions<BaseDeskDb> options) : DbContext(options)
{
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<OrganizationMember> Members => Set<OrganizationMember>();
    public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<Section> Sections => Set<Section>();
    public DbSet<Client> Clients => Set<Client>();
    public DbSet<WorkTask> Tasks => Set<WorkTask>();
    public DbSet<WorkspaceAccount> Accounts => Set<WorkspaceAccount>();
    public DbSet<AccountSession> AccountSessions => Set<AccountSession>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<WorkspaceAccount>().HasIndex(item => item.Email).IsUnique();
        model.Entity<AccountSession>().HasKey(item => item.TokenHash);
        model.Entity<AccountSession>().HasOne<WorkspaceAccount>().WithMany().HasForeignKey(item => item.AccountId);

        model.Entity<Organization>().Property(item => item.Description).HasMaxLength(1000);
        model.Entity<Organization>().Property(item => item.Logo).HasMaxLength(350000);
        model.Entity<OrganizationMember>().HasKey(item => new { item.OrganizationId, item.UserId });
        model.Entity<OrganizationMember>().HasIndex(item => item.UserId).IsUnique()
            .HasFilter($"\"Role\" = {(int)OrganizationRole.Owner}");
        model.Entity<Workspace>().HasIndex(item => item.OrganizationId).IsUnique();
        model.Entity<Section>().HasIndex(item => new { item.WorkspaceId, item.Type }).IsUnique();
        model.Entity<Client>().HasOne<Workspace>().WithMany().HasForeignKey(item => item.WorkspaceId);
        model.Entity<Client>().HasAlternateKey(item => new { item.WorkspaceId, item.Id });
        model.Entity<WorkTask>().HasOne<Workspace>().WithMany().HasForeignKey(item => item.WorkspaceId);
        model.Entity<WorkTask>().HasOne<Client>().WithMany()
            .HasForeignKey(item => new { item.WorkspaceId, item.ClientId })
            .HasPrincipalKey(item => new { item.WorkspaceId, item.Id })
            .OnDelete(DeleteBehavior.Restrict);
    }
}
