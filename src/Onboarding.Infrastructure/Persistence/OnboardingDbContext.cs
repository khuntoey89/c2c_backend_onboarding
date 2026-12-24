using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Onboarding.Application.Abstractions;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Infrastructure.Persistence;

/// <summary>
/// Onboarding's own database (never touches spl_c2c_core_business). UUID keys, created_at/updated_at on every table,
/// enums stored as text, and automatic audit rows for case/task/profile changes.
/// </summary>
public class OnboardingDbContext(DbContextOptions<OnboardingDbContext> options, ICurrentUser? currentUser = null, IClock? clock = null)
    : DbContext(options), IAppDbContext
{
    private static readonly JsonSerializerOptions AuditJson = new(JsonSerializerDefaults.Web) { Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() } };

    /// <summary>Never written to audit logs (tokens, file contents).</summary>
    private static readonly HashSet<string> SensitiveProperties = [nameof(MagicLinkToken.TokenHash), nameof(TaskAttachment.FileKey)];

    public DbSet<OnboardingCase> Cases => Set<OnboardingCase>();
    public DbSet<OnboardingTask> Tasks => Set<OnboardingTask>();
    public DbSet<TaskTemplate> Templates => Set<TaskTemplate>();
    public DbSet<TemplateItem> TemplateItems => Set<TemplateItem>();
    public DbSet<TaskAttachment> Attachments => Set<TaskAttachment>();
    public DbSet<NewHireProfile> Profiles => Set<NewHireProfile>();
    public DbSet<TeamMember> TeamMembers => Set<TeamMember>();
    public DbSet<StaffDirectoryEntry> StaffDirectory => Set<StaffDirectoryEntry>();
    public DbSet<MagicLinkToken> MagicLinkTokens => Set<MagicLinkToken>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<IntegrationEvent> IntegrationEvents => Set<IntegrationEvent>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<SurveyResponse> Surveys => Set<SurveyResponse>();
    public DbSet<ProbationEvaluation> ProbationEvaluations => Set<ProbationEvaluation>();
    public DbSet<OrientationModule> OrientationModules => Set<OrientationModule>();
    public DbSet<OrientationProgress> OrientationProgress => Set<OrientationProgress>();

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        b.Properties<CaseStatus>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<Domain.Enums.TaskStatus>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<AssigneeRole>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<EmploymentType>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<WorkLocationType>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<Team>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<ProbationStatus>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<TaskActionType>().HaveConversion<string>().HaveMaxLength(30);
        b.Properties<NotificationStatus>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<AttachmentCategory>().HaveConversion<string>().HaveMaxLength(20);
        b.Properties<EventDirection>().HaveConversion<string>().HaveMaxLength(10);
        b.Properties<JourneyStop>().HaveConversion<string>().HaveMaxLength(10);
        b.Properties<SurveyKind>().HaveConversion<string>().HaveMaxLength(10);
        b.Properties<ProbationDecision>().HaveConversion<string>().HaveMaxLength(10);
        // Npgsql only writes UTC to timestamptz; the app clock works in Asia/Bangkok (+07:00).
        b.Properties<DateTimeOffset>().HaveConversion<UtcDateTimeOffsetConverter>();
    }

    private sealed class UtcDateTimeOffsetConverter() : Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter<DateTimeOffset, DateTimeOffset>(
        v => v.ToUniversalTime(), v => v.ToUniversalTime());

    protected override void OnModelCreating(ModelBuilder mb)
    {
        mb.Entity<OnboardingCase>(e =>
        {
            e.ToTable("onboarding_cases");
            e.HasIndex(x => x.EmployeeId).IsUnique();
            e.HasIndex(x => new { x.Status, x.StartDate }); // dashboard
            e.HasIndex(x => x.SupervisorEmployeeId);
            e.HasIndex(x => x.BuddyEmployeeId);
            e.HasIndex(x => x.Email);
            e.Property(x => x.EmployeeId).HasMaxLength(40);
            e.Property(x => x.FirstNameTh).HasMaxLength(100);
            e.Property(x => x.LastNameTh).HasMaxLength(100);
            e.Property(x => x.Email).HasMaxLength(200);
            e.Property(x => x.DepartmentCode).HasMaxLength(40);
            e.Property(x => x.PositionName).HasMaxLength(150);
            e.HasMany(x => x.Tasks).WithOne(t => t.Case).HasForeignKey(t => t.CaseId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Profile).WithOne(p => p.Case).HasForeignKey<NewHireProfile>(p => p.CaseId).OnDelete(DeleteBehavior.Cascade);
            e.Ignore(x => x.FullNameTh);
            e.Ignore(x => x.IsClosed);
        });

        mb.Entity<OnboardingTask>(e =>
        {
            e.ToTable("onboarding_tasks");
            e.HasIndex(x => new { x.AssigneeEmployeeId, x.Status, x.DueDate }); // "my tasks"
            e.HasIndex(x => new { x.AssigneeRole, x.Status, x.DueDate });
            e.HasIndex(x => x.CaseId);
            e.Property(x => x.Title).HasMaxLength(200);
            e.Property(x => x.Note).HasMaxLength(2000);
            e.HasMany(x => x.Attachments).WithOne(a => a.Task).HasForeignKey(a => a.TaskId).OnDelete(DeleteBehavior.Cascade);
            e.Ignore(x => x.IsFinished);
            e.Ignore(x => x.IsOpen);
        });

        mb.Entity<TaskTemplate>(e =>
        {
            e.ToTable("task_templates");
            e.Property(x => x.Name).HasMaxLength(150);
            EnumList(e.Property(x => x.EmploymentTypes));
            EnumList(e.Property(x => x.WorkLocationTypes));
            e.HasMany(x => x.Items).WithOne(i => i.Template).HasForeignKey(i => i.TemplateId).OnDelete(DeleteBehavior.Cascade);
        });

        mb.Entity<TemplateItem>(e =>
        {
            e.ToTable("template_items");
            e.Property(x => x.Title).HasMaxLength(200);
            e.HasIndex(x => x.TemplateId);
        });

        mb.Entity<TaskAttachment>(e =>
        {
            e.ToTable("task_attachments");
            e.HasIndex(x => x.CaseId);
            e.Property(x => x.FileKey).HasMaxLength(300);
            e.Property(x => x.FileName).HasMaxLength(255);
            e.Property(x => x.ContentType).HasMaxLength(100);
        });

        mb.Entity<NewHireProfile>(e =>
        {
            e.ToTable("newhire_profiles");
            e.HasKey(x => x.CaseId);
        });

        mb.Entity<TeamMember>(e =>
        {
            e.ToTable("team_members");
            e.HasIndex(x => new { x.EmployeeId, x.Team }).IsUnique();
            e.Property(x => x.Email).HasMaxLength(200);
        });

        mb.Entity<StaffDirectoryEntry>(e =>
        {
            e.ToTable("staff_directory");
            e.HasIndex(x => x.EmployeeId).IsUnique();
            e.HasIndex(x => x.Email);
        });

        mb.Entity<MagicLinkToken>(e =>
        {
            e.ToTable("magic_link_tokens");
            e.HasIndex(x => x.TokenHash).IsUnique();
            e.HasIndex(x => new { x.Email, x.CreatedAt });
            e.Property(x => x.TokenHash).HasMaxLength(64);
        });

        mb.Entity<Notification>(e =>
        {
            e.ToTable("notifications");
            e.HasIndex(x => x.DedupKey).IsUnique();
            e.HasIndex(x => new { x.Status, x.NextAttemptAt });
            e.Property(x => x.DedupKey).HasMaxLength(300);
            e.Property(x => x.Type).HasMaxLength(40);
        });

        mb.Entity<IntegrationEvent>(e =>
        {
            e.ToTable("integration_events");
            e.HasKey(x => x.EventId);
            e.Property(x => x.EventId).ValueGeneratedNever();
            e.Property(x => x.PayloadJson).HasColumnType("jsonb");
            e.Property(x => x.EventType).HasMaxLength(60);
            e.Property(x => x.Result).HasMaxLength(30);
            e.HasIndex(x => new { x.Direction, x.Result });
        });

        mb.Entity<AuditLog>(e =>
        {
            e.ToTable("audit_logs");
            e.HasIndex(x => new { x.CaseId, x.At });
            e.Property(x => x.BeforeJson).HasColumnType("jsonb");
            e.Property(x => x.AfterJson).HasColumnType("jsonb");
        });

        mb.Entity<SurveyResponse>(e =>
        {
            e.ToTable("survey_responses");
            e.HasIndex(x => x.CaseId);
            e.Property(x => x.AnswersJson).HasColumnType("jsonb");
        });

        mb.Entity<ProbationEvaluation>(e =>
        {
            e.ToTable("probation_evaluations");
            e.HasIndex(x => x.CaseId).IsUnique();
        });

        mb.Entity<OrientationModule>(e =>
        {
            e.ToTable("orientation_modules");
            e.HasIndex(x => x.Code).IsUnique();
        });

        mb.Entity<OrientationProgress>(e =>
        {
            e.ToTable("orientation_progress");
            e.HasIndex(x => new { x.CaseId, x.ModuleId }).IsUnique();
        });

        // Keys are created by the app (Guid.NewGuid) so entities added through navigations are tracked as Added.
        foreach (var entity in mb.Model.GetEntityTypes())
        {
            var key = entity.FindPrimaryKey();
            if (key?.Properties is [{ ClrType: var t } keyProp] && t == typeof(Guid))
                keyProp.ValueGenerated = Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.Never;
        }
    }

    private static void EnumList<TEnum>(PropertyBuilder<List<TEnum>> property) where TEnum : struct, Enum =>
        property.HasConversion(
                v => v.Select(x => x.ToString()).ToArray(),
                v => v.Select(Enum.Parse<TEnum>).ToList(),
                new ValueComparer<List<TEnum>>((a, b) => a!.SequenceEqual(b!), v => v.Aggregate(0, (h, x) => HashCode.Combine(h, x)), v => v.ToList()))
            .HasColumnType("text[]");

    public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        var now = clock?.Now ?? DateTimeOffset.UtcNow;
        ChangeTracker.DetectChanges();

        foreach (var entry in ChangeTracker.Entries<IHasTimestamps>())
        {
            if (entry.State == EntityState.Added) { entry.Entity.CreatedAt = now; entry.Entity.UpdatedAt = now; }
            else if (entry.State == EntityState.Modified) entry.Entity.UpdatedAt = now;
        }
        foreach (var entry in ChangeTracker.Entries<IntegrationEvent>())
        {
            if (entry.State == EntityState.Added) { entry.Entity.CreatedAt = now; entry.Entity.UpdatedAt = now; }
            else if (entry.State == EntityState.Modified) entry.Entity.UpdatedAt = now;
        }
        foreach (var entry in ChangeTracker.Entries<AuditLog>().Where(e => e.State == EntityState.Added))
        {
            entry.Entity.CreatedAt = now;
            entry.Entity.UpdatedAt = now;
        }

        AddAuditRows(now);
        return await base.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Who changed what, when — for every case, task, profile, attachment and evaluation change.</summary>
    private void AddAuditRows(DateTimeOffset now)
    {
        var actor = currentUser?.Actor ?? "ระบบ";
        var rows = new List<AuditLog>();
        foreach (var entry in ChangeTracker.Entries().Where(e => e.Entity is IAudited && e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted))
        {
            var audited = (IAudited)entry.Entity;
            var props = entry.Properties.Where(p => !SensitiveProperties.Contains(p.Metadata.Name)
                                                    && p.Metadata.Name is not (nameof(Entity.UpdatedAt) or nameof(Entity.CreatedAt)));
            Dictionary<string, object?>? before = null, after = null;

            switch (entry.State)
            {
                case EntityState.Added:
                    after = props.ToDictionary(p => Camel(p.Metadata.Name), p => p.CurrentValue);
                    break;
                case EntityState.Deleted:
                    before = props.ToDictionary(p => Camel(p.Metadata.Name), p => p.OriginalValue);
                    break;
                default:
                    var changed = props.Where(p => p.IsModified && !Equals(p.OriginalValue, p.CurrentValue)).ToList();
                    if (changed.Count == 0) continue;
                    before = changed.ToDictionary(p => Camel(p.Metadata.Name), p => p.OriginalValue);
                    after = changed.ToDictionary(p => Camel(p.Metadata.Name), p => p.CurrentValue);
                    break;
            }

            var key = entry.Metadata.FindPrimaryKey()!.Properties.Select(p => entry.Property(p.Name).CurrentValue?.ToString()).FirstOrDefault() ?? string.Empty;
            rows.Add(new AuditLog
            {
                Actor = actor,
                Action = entry.State switch { EntityState.Added => "Created", EntityState.Deleted => "Deleted", _ => "Updated" },
                Entity = entry.Metadata.ClrType.Name,
                EntityId = key,
                CaseId = audited.AuditCaseId,
                BeforeJson = before is null ? null : JsonSerializer.Serialize(before, AuditJson),
                AfterJson = after is null ? null : JsonSerializer.Serialize(after, AuditJson),
                At = now,
                CreatedAt = now,
                UpdatedAt = now,
            });
        }
        if (rows.Count > 0) AuditLogs.AddRange(rows);
    }

    private static string Camel(string name) => char.ToLowerInvariant(name[0]) + name[1..];
}
