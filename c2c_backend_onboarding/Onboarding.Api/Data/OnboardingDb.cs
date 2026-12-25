using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Data;

public partial class OnboardingDb(DbContextOptions<OnboardingDb> options, Cipher cipher) : DbContext(options)
{
    public DbSet<OnboardingCase> Cases => Set<OnboardingCase>();
    public DbSet<Employee> Employees => Set<Employee>();
    public DbSet<Invitation> Invitations => Set<Invitation>();
    public DbSet<Policy> Policies => Set<Policy>();
    public DbSet<PolicyAcceptance> Acceptances => Set<PolicyAcceptance>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<ChecklistTemplate> Templates => Set<ChecklistTemplate>();
    public DbSet<AuditLog> Logs => Set<AuditLog>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<IntegrationEvent> Events => Set<IntegrationEvent>();
    public DbSet<Setting> Settings => Set<Setting>();
    public DbSet<User> Users => Set<User>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<LoginCode> LoginCodes => Set<LoginCode>();

    /// <summary>ข้อมูลของแต่ละคนครบทุกส่วน แยกเป็นหลายคำสั่งเพื่อไม่ให้แถวคูณกัน</summary>
    public IQueryable<OnboardingCase> FullCases => Cases.AsSplitQuery()
        .Include(c => c.Employee).Include(c => c.Info).Include(c => c.Evaluation).Include(c => c.Invitations)
        .Include(c => c.Tasks).ThenInclude(t => t.Assignments).Include(c => c.Documents).Include(c => c.Acceptances)
        .Include(c => c.Trainings).Include(c => c.FollowUps).Include(c => c.Teaching).Include(c => c.Goals).ThenInclude(g => g.Updates).Include(c => c.Requests).ThenInclude(r => r.Messages);

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        foreach (var type in typeof(Department).Assembly.GetTypes().Where(t => t.IsEnum && t.Namespace == typeof(Department).Namespace))
            b.Properties(type).HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Ignore<QuizQuestion>();
        m.Entity<Employee>(e => { e.ToTable("employees"); e.HasIndex(x => x.ManpowerId).IsUnique(); e.HasIndex(x => x.StartDate); });
        m.Entity<OnboardingCase>(e =>
        {
            e.ToTable("onboarding_records");
            e.HasOne(x => x.Employee).WithOne().HasForeignKey<OnboardingCase>(x => x.Id);
            e.HasIndex(x => x.CheckInCode).IsUnique();
            e.HasOne(x => x.Info).WithOne().HasForeignKey<AdditionalInfo>(x => x.CaseId);
            e.HasOne(x => x.Evaluation).WithOne().HasForeignKey<Evaluation>(x => x.CaseId);
            e.HasMany(x => x.Invitations).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Tasks).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Documents).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Acceptances).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Trainings).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.FollowUps).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Teaching).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Goals).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Requests).WithOne().HasForeignKey(x => x.CaseId);
            e.HasMany(x => x.Logs).WithOne().HasForeignKey(x => x.CaseId);
            foreach (var name in new[] { "CurrentDocuments", "CurrentPolicies", "Invite" }) e.Ignore(name);
        });
        m.Entity<AdditionalInfo>(e =>
        {
            e.ToTable("employee_additional_info"); e.HasKey(x => x.CaseId);
            Encrypt(e.Property(x => x.Address)); Encrypt(e.Property(x => x.EmergencyName)); Encrypt(e.Property(x => x.EmergencyPhone)); Encrypt(e.Property(x => x.BankAccount));
        });
        m.Entity<Invitation>(e => { e.ToTable("invitations"); e.HasIndex(x => x.TokenHash).IsUnique(); Encrypt(e.Property(x => x.Token)); });
        m.Entity<TaskItem>(e =>
        {
            e.ToTable("onboarding_tasks"); e.HasKey(x => new { x.CaseId, x.Key }); e.HasIndex(x => new { x.Department, x.Status, x.Due });
            e.HasMany(x => x.Assignments).WithOne().HasForeignKey(x => new { x.CaseId, x.TaskKey });
        });
        m.Entity<TaskAssignment>().ToTable("task_assignments");
        m.Entity<Document>(e => { e.ToTable("employee_documents"); e.HasIndex(x => new { x.CaseId, x.Type, x.Revision }).IsUnique(); e.HasIndex(x => x.Status); });
        m.Entity<Policy>(e => { e.ToTable("policies"); e.HasKey(x => new { x.Id, x.Version }); });
        m.Entity<PolicyAcceptance>(e => { e.ToTable("policy_acceptances"); e.HasKey(x => new { x.CaseId, x.PolicyId, x.Version }); e.HasOne<Policy>().WithMany().HasForeignKey(x => new { x.PolicyId, x.Version }); });
        m.Entity<Course>(e => { e.ToTable("training_courses"); Json(e.Property(x => x.Quiz)); e.Property(x => x.Revision).IsConcurrencyToken(); });
        m.Entity<TrainingRecord>(e => { e.ToTable("training_records"); e.HasKey(x => new { x.CaseId, x.CourseId, x.Attempt }); e.HasOne<Course>().WithMany().HasForeignKey(x => x.CourseId); });
        m.Entity<FollowUp>(e => { e.ToTable("follow_ups"); e.HasKey(x => new { x.CaseId, x.Day }); });
        m.Entity<TeachingSession>().ToTable("teaching_sessions");
        m.Entity<Goal>().ToTable("goals");
        m.Entity<GoalUpdate>(e => { e.ToTable("goal_updates"); e.HasOne<Goal>().WithMany(x => x.Updates).HasForeignKey(x => x.GoalId); });
        // หัวหน้าลบงานได้โดยไม่ต้องรู้ว่ามีเรื่องที่ส่งถึง HR ผูกอยู่
        m.Entity<SupportRequest>(e => { e.ToTable("support_requests"); e.HasOne<Goal>().WithMany().HasForeignKey(x => x.GoalId).OnDelete(DeleteBehavior.SetNull); e.HasMany(x => x.Messages).WithOne().HasForeignKey(x => x.RequestId); });
        m.Entity<RequestMessage>(e => { e.ToTable("request_messages"); Encrypt(e.Property(x => x.Text)); });
        m.Entity<Evaluation>(e => { e.ToTable("probation_evaluations"); e.HasKey(x => x.CaseId); });
        m.Entity<ChecklistTemplate>(e => { e.ToTable("checklist_templates"); e.HasMany(x => x.Items).WithOne().HasForeignKey(x => x.TemplateId); e.Property(x => x.Revision).IsConcurrencyToken(); });
        m.Entity<ChecklistItem>(e => { e.ToTable("checklist_items"); e.HasKey(x => new { x.TemplateId, x.Key }); });
        m.Entity<AuditLog>(e => { e.ToTable("audit_logs"); e.HasIndex(x => x.CaseId); });
        m.Entity<Notification>(e => { e.ToTable("notifications"); e.HasIndex(x => x.DedupeKey).IsUnique(); Encrypt(e.Property(x => x.Body)); });
        m.Entity<IntegrationEvent>(e => { e.ToTable("integration_events"); e.Property(x => x.Payload).HasColumnType("jsonb"); });
        m.Entity<Setting>(e => { e.ToTable("settings"); e.HasKey(x => x.Key); e.Property(x => x.Value).HasColumnType("jsonb"); });
        m.Entity<User>(e =>
        {
            e.ToTable("users"); e.HasIndex(x => x.Email).IsUnique();
            e.HasOne<OnboardingCase>().WithMany().HasForeignKey(x => x.CaseId);
        });
        m.Entity<Session>(e => { e.ToTable("sessions"); e.HasKey(x => x.TokenHash); });
        m.Entity<LoginCode>(e => { e.ToTable("login_codes"); e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId); });

        // Id สร้างในโค้ด ไม่ใช่ฐานข้อมูล
        foreach (var key in m.Model.GetEntityTypes().Where(t => t.ClrType != typeof(AuditLog)).SelectMany(t => t.FindPrimaryKey()!.Properties))
            key.ValueGenerated = Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.Never;
        foreach (var p in m.Model.GetEntityTypes().SelectMany(t => t.GetProperties()))
            p.SetColumnName(Upper().Replace(p.GetColumnName(), "_$1").ToLowerInvariant());
    }

    void Encrypt(PropertyBuilder<string> p) => p.HasConversion(new ValueConverter<string, string>(v => cipher.Encrypt(v), v => cipher.Decrypt(v))).HasColumnName(p.Metadata.Name + "Enc");

    static void Json<T>(PropertyBuilder<T> p) => p.HasColumnType("jsonb").HasConversion(
        new ValueConverter<T, string>(v => JsonSerializer.Serialize(v, JsonDefaults.Options), v => JsonSerializer.Deserialize<T>(v, JsonDefaults.Options)!),
        new ValueComparer<T>((a, b) => JsonSerializer.Serialize(a, JsonDefaults.Options) == JsonSerializer.Serialize(b, JsonDefaults.Options),
            v => JsonSerializer.Serialize(v, JsonDefaults.Options).GetHashCode(), v => JsonSerializer.Deserialize<T>(JsonSerializer.Serialize(v, JsonDefaults.Options), JsonDefaults.Options)!));

    [GeneratedRegex("(?<=[a-z0-9])([A-Z])")]
    private static partial Regex Upper();
}
