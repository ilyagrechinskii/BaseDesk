using Backend.Contracts.Members;
using Backend.Contracts.Sections;
using Backend.Domain;
using Backend.Domain.Clients;
using Backend.Domain.Members;
using Backend.Domain.Organizations;
using Backend.Domain.Sections;
using Backend.Domain.Tasks;
using Backend.Domain.Workspaces;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<Section> Sections => Set<Section>();
    public DbSet<OrganizationMember> Members => Set<OrganizationMember>();
    public DbSet<Client> Clients => Set<Client>();
    public DbSet<TaskItem> Tasks => Set<TaskItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ---------- Organization ----------
        modelBuilder.Entity<Organization>(entity =>
        {
            entity.ToTable("organizations");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).IsRequired().HasMaxLength(120);
            entity.Property(x => x.Description).HasColumnType("text");
            entity.Property(x => x.CreatedAt).IsRequired();
            entity.Property(x => x.UpdatedAt).IsRequired();

            entity.HasMany(x => x.Workspaces)
                  .WithOne(w => w.Organization)
                  .HasForeignKey(w => w.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(x => x.Members)
                  .WithOne(m => m.Organization)
                  .HasForeignKey(m => m.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ---------- Workspace ----------
        modelBuilder.Entity<Workspace>(entity =>
        {
            entity.ToTable("workspaces");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).IsRequired().HasMaxLength(120);

            entity.HasOne(x => x.Organization)
                  .WithMany(o => o.Workspaces)
                  .HasForeignKey(x => x.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(x => x.Sections)
                  .WithOne(s => s.Workspace)
                  .HasForeignKey(s => s.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(x => x.Clients)
                  .WithOne(c => c.Workspace)
                  .HasForeignKey(c => c.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(x => x.Tasks)
                  .WithOne(t => t.Workspace)
                  .HasForeignKey(t => t.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => x.OrganizationId);
        });

        // ---------- Section ----------
        modelBuilder.Entity<Section>(entity =>
        {
            entity.ToTable("sections");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Type).IsRequired().HasConversion<int>();
            entity.Property(x => x.Title).IsRequired().HasMaxLength(80);
            entity.Property(x => x.Position).IsRequired();
            entity.Property(x => x.Enabled).IsRequired().HasDefaultValue(true);

            entity.HasOne(x => x.Workspace)
                  .WithMany(w => w.Sections)
                  .HasForeignKey(x => x.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => new { x.WorkspaceId, x.Type }).IsUnique();
            entity.HasIndex(x => new { x.WorkspaceId, x.Position }).IsUnique();
        });

        // ---------- OrganizationMember ----------
        modelBuilder.Entity<OrganizationMember>(entity =>
        {
            entity.ToTable("organization_members");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.UserId).IsRequired();
            entity.Property(x => x.Role).IsRequired().HasConversion<int>();

            entity.HasOne(x => x.Organization)
                  .WithMany(o => o.Members)
                  .HasForeignKey(x => x.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();
        });

        // ---------- Client ----------
        modelBuilder.Entity<Client>(entity =>
        {
            entity.ToTable("clients");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Name).IsRequired().HasMaxLength(120);
            entity.Property(x => x.Email).HasMaxLength(200);
            entity.Property(x => x.Phone).HasMaxLength(50);
            entity.Property(x => x.Notes).HasColumnType("text");
            entity.Property(x => x.CreatedAt).IsRequired();
            entity.Property(x => x.UpdatedAt).IsRequired();

            entity.HasOne(x => x.Workspace)
                  .WithMany(w => w.Clients)
                  .HasForeignKey(x => x.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => x.WorkspaceId);
        });

        // ---------- TaskItem ----------
        modelBuilder.Entity<TaskItem>(entity =>
        {
            entity.ToTable("tasks");
            entity.HasKey(x => x.Id);
            entity.Property(x => x.Title).IsRequired().HasMaxLength(200);
            entity.Property(x => x.Description).HasColumnType("text");
            entity.Property(x => x.Status).IsRequired().HasConversion<int>();
            entity.Property(x => x.Priority).IsRequired().HasConversion<int>();
            entity.Property(x => x.CreatedAt).IsRequired();
            entity.Property(x => x.UpdatedAt).IsRequired();
            entity.Property(x => x.DueDate).HasColumnType("timestamp with time zone");
            entity.Property(x => x.NotifiedForDueDate).HasColumnType("timestamp with time zone");

            entity.HasOne(x => x.Workspace)
                  .WithMany(w => w.Tasks)
                  .HasForeignKey(x => x.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => x.WorkspaceId);
            entity.HasIndex(x => new { x.WorkspaceId, x.Status });
            entity.HasIndex(x => new { x.WorkspaceId, x.Status, x.DueDate }).HasDatabaseName("ix_tasks_workspace_status_due_date");
        });
    }

    public override int SaveChanges()
    {
        ApplyAuditInfo();
        return base.SaveChanges();
    }

    public override Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        ApplyAuditInfo();
        return base.SaveChangesAsync(cancellationToken);
    }

    private void ApplyAuditInfo()
    {
        var now = DateTimeOffset.UtcNow;

        foreach (var entry in ChangeTracker.Entries())
        {
            if (entry.Entity is not IAuditableEntity auditable) continue;

            if (entry.State == EntityState.Added)
            {
                if (auditable.CreatedAt == default)
                    auditable.CreatedAt = now;
                auditable.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                auditable.UpdatedAt = now;
            }
        }
    }
}