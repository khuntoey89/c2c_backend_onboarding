using c2c_backend_onboarding.Entities;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Data;

public class OnboardingDbContext(DbContextOptions<OnboardingDbContext> options) : DbContext(options)
{
    public DbSet<MockManpowerHeadcount> MockManpowerHeadcounts => Set<MockManpowerHeadcount>();
    public DbSet<OnboardingCase> OnboardingCases => Set<OnboardingCase>();
    public DbSet<OnboardingDocument> OnboardingDocuments => Set<OnboardingDocument>();
    public DbSet<ReadinessTask> ReadinessTasks => Set<ReadinessTask>();
    public DbSet<OrientationModule> OrientationModules => Set<OrientationModule>();
    public DbSet<OrientationProgress> OrientationProgresses => Set<OrientationProgress>();
    public DbSet<EmployeeBenefit> EmployeeBenefits => Set<EmployeeBenefit>();
    public DbSet<PulseCheck> PulseChecks => Set<PulseCheck>();
    public DbSet<ProbationEvaluation> ProbationEvaluations => Set<ProbationEvaluation>();
    public DbSet<OnboardingNotification> OnboardingNotifications => Set<OnboardingNotification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<MockManpowerHeadcount>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.ManpowerRequestNo).IsUnique();
            entity.Property(e => e.DepartmentName).HasMaxLength(150);
            entity.Property(e => e.PositionTitle).HasMaxLength(150);
            entity.Property(e => e.ManpowerRequestNo).HasMaxLength(50);
            entity.Property(e => e.Status).HasMaxLength(30);
        });

        modelBuilder.Entity<OnboardingCase>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.InviteToken).IsUnique();
            entity.HasIndex(e => e.ManpowerRequestNo);
            entity.Property(e => e.ManpowerRequestNo).HasMaxLength(50);
            entity.Property(e => e.InviteToken).HasMaxLength(100);
            entity.Property(e => e.TitleTh).HasMaxLength(20);
            entity.Property(e => e.FirstNameTh).HasMaxLength(100);
            entity.Property(e => e.LastNameTh).HasMaxLength(100);
            entity.Property(e => e.FirstNameEn).HasMaxLength(100);
            entity.Property(e => e.LastNameEn).HasMaxLength(100);
            entity.Property(e => e.Gender).HasMaxLength(20);
            entity.Property(e => e.NationalId).HasMaxLength(20);
            entity.Property(e => e.Phone).HasMaxLength(30);
            entity.Property(e => e.PersonalEmail).HasMaxLength(150);
            entity.Property(e => e.CompanyEmail).HasMaxLength(150);
            entity.Property(e => e.Nickname).HasMaxLength(50);
            entity.Property(e => e.EmploymentType).HasMaxLength(30);
            entity.Property(e => e.DepartmentName).HasMaxLength(150);
            entity.Property(e => e.PositionTitle).HasMaxLength(150);
            entity.Property(e => e.SupervisorName).HasMaxLength(150);
            entity.Property(e => e.SupervisorEmail).HasMaxLength(150);
            entity.Property(e => e.BuddyName).HasMaxLength(150);
            entity.Property(e => e.CurrentStage).HasMaxLength(30);
            entity.Property(e => e.OverallStatus).HasMaxLength(30);
        });

        modelBuilder.Entity<OnboardingDocument>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.Documents)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.DocType).HasMaxLength(40);
            entity.Property(e => e.DocLabelTh).HasMaxLength(150);
            entity.Property(e => e.FileName).HasMaxLength(255);
            entity.Property(e => e.MimeType).HasMaxLength(100);
            entity.Property(e => e.Status).HasMaxLength(30);
        });

        modelBuilder.Entity<ReadinessTask>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.ReadinessTasks)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.OwnerTeam).HasMaxLength(30);
            entity.Property(e => e.Title).HasMaxLength(200);
            entity.Property(e => e.Status).HasMaxLength(30);
            entity.Property(e => e.UpdatedBy).HasMaxLength(100);
        });

        modelBuilder.Entity<OrientationModule>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Code).IsUnique();
            entity.Property(e => e.Code).HasMaxLength(50);
            entity.Property(e => e.Title).HasMaxLength(200);
        });

        modelBuilder.Entity<OrientationProgress>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.OrientationProgresses)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.HasOne(e => e.Module)
                .WithMany(m => m.Progresses)
                .HasForeignKey(e => e.ModuleId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.Status).HasMaxLength(30);
        });

        modelBuilder.Entity<EmployeeBenefit>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.Benefits)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.BenefitCode).HasMaxLength(40);
            entity.Property(e => e.TitleTh).HasMaxLength(150);
            entity.Property(e => e.Status).HasMaxLength(30);
        });

        modelBuilder.Entity<PulseCheck>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.PulseChecks)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.Stage).HasMaxLength(30);
            entity.Property(e => e.MoodLabel).HasMaxLength(50);
        });

        modelBuilder.Entity<ProbationEvaluation>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.CaseId).IsUnique();
            entity.HasOne(e => e.Case)
                .WithOne(c => c.ProbationEvaluation)
                .HasForeignKey<ProbationEvaluation>(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.EvaluatorName).HasMaxLength(150);
            entity.Property(e => e.Decision).HasMaxLength(30);
        });

        modelBuilder.Entity<OnboardingNotification>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Case)
                .WithMany(c => c.Notifications)
                .HasForeignKey(e => e.CaseId)
                .OnDelete(DeleteBehavior.Cascade);
            entity.Property(e => e.TargetRole).HasMaxLength(30);
            entity.Property(e => e.Type).HasMaxLength(40);
            entity.Property(e => e.Title).HasMaxLength(200);
        });
    }
}
