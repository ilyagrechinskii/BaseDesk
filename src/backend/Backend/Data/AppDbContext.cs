using Backend.Contracts.Members;
using Backend.Contracts.Sections;
using Backend.Domain.Members;
using Backend.Domain.Organizations;
using Backend.Domain.Sections;
using Backend.Domain.Workspaces;
using Microsoft.EntityFrameworkCore;

namespace Backend.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Organization> Organizations => Set<Organization>();
    public DbSet<Workspace> Workspaces => Set<Workspace>();
    public DbSet<Section> Sections => Set<Section>();
    public DbSet<OrganizationMember> Members => Set<OrganizationMember>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // ---------- Organization ----------
        modelBuilder.Entity<Organization>(entity =>
        {
            entity.ToTable("organizations");
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Name)
                  .IsRequired()
                  .HasMaxLength(120);                    // [StringLength(120)]

            entity.Property(x => x.Description)
                  .HasColumnType("text");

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

            entity.Property(x => x.Name)
                  .IsRequired()
                  .HasMaxLength(120);                    // [StringLength(120)]

            entity.HasOne(x => x.Organization)
                  .WithMany(o => o.Workspaces)
                  .HasForeignKey(x => x.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasMany(x => x.Sections)
                  .WithOne(s => s.Workspace)
                  .HasForeignKey(s => s.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => x.OrganizationId);
        });

        // ---------- Section ----------
        modelBuilder.Entity<Section>(entity =>
        {
            entity.ToTable("sections");
            entity.HasKey(x => x.Id);

            entity.Property(x => x.Type)
                  .IsRequired()
                  .HasConversion<int>();                  // enum → int

            entity.Property(x => x.Title)
                  .IsRequired()
                  .HasMaxLength(80);                      // [StringLength(80)]

            entity.Property(x => x.Position).IsRequired();  // [Range(0, int.MaxValue)]

            entity.Property(x => x.Enabled)
                  .IsRequired()
                  .HasDefaultValue(true);

            entity.HasOne(x => x.Workspace)
                  .WithMany(w => w.Sections)
                  .HasForeignKey(x => x.WorkspaceId)
                  .OnDelete(DeleteBehavior.Cascade);

            // Правила из UpdateSectionsRequest / CreateWorkspaceRequest:
            // внутри одного workspace не должно быть повторяющихся Type и Position
            entity.HasIndex(x => new { x.WorkspaceId, x.Type }).IsUnique();
            entity.HasIndex(x => new { x.WorkspaceId, x.Position }).IsUnique();
        });

        // ---------- OrganizationMember ----------
        modelBuilder.Entity<OrganizationMember>(entity =>
        {
            entity.ToTable("organization_members");
            entity.HasKey(x => x.Id);

            entity.Property(x => x.UserId).IsRequired();

            entity.Property(x => x.Role)
                  .IsRequired()
                  .HasConversion<int>();                  // enum → int

            entity.HasOne(x => x.Organization)
                  .WithMany(o => o.Members)
                  .HasForeignKey(x => x.OrganizationId)
                  .OnDelete(DeleteBehavior.Cascade);

            // Один пользователь — не более одной записи в организации
            entity.HasIndex(x => new { x.OrganizationId, x.UserId }).IsUnique();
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

    /// <summary>
    /// Автоматически проставляет CreatedAt / UpdatedAt у Organization.
    /// </summary>
    private void ApplyAuditInfo()
    {
        var now = DateTimeOffset.UtcNow;

        foreach (var entry in ChangeTracker.Entries<Organization>())
        {
            if (entry.State == EntityState.Added)
            {
                if (entry.Entity.CreatedAt == default)
                    entry.Entity.CreatedAt = now;
                entry.Entity.UpdatedAt = now;
            }
            else if (entry.State == EntityState.Modified)
            {
                entry.Entity.UpdatedAt = now;
            }
        }
    }
}