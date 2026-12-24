using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Onboarding.Domain.Entities;

namespace Onboarding.Application.Abstractions;

public interface IAppDbContext
{
    DbSet<OnboardingCase> Cases { get; }
    DbSet<OnboardingTask> Tasks { get; }
    DbSet<TaskTemplate> Templates { get; }
    DbSet<TemplateItem> TemplateItems { get; }
    DbSet<TaskAttachment> Attachments { get; }
    DbSet<NewHireProfile> Profiles { get; }
    DbSet<TeamMember> TeamMembers { get; }
    DbSet<StaffDirectoryEntry> StaffDirectory { get; }
    DbSet<MagicLinkToken> MagicLinkTokens { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<IntegrationEvent> IntegrationEvents { get; }
    DbSet<AuditLog> AuditLogs { get; }
    DbSet<SurveyResponse> Surveys { get; }
    DbSet<ProbationEvaluation> ProbationEvaluations { get; }
    DbSet<OrientationModule> OrientationModules { get; }
    DbSet<OrientationProgress> OrientationProgress { get; }

    DatabaseFacade Database { get; }
    Task<int> SaveChangesAsync(CancellationToken ct = default);
}

/// <summary>Business time in Asia/Bangkok. A dev-only offset lets the demo move time forward.</summary>
public interface IClock
{
    DateTimeOffset Now { get; }
    DateOnly Today { get; }
    TimeZoneInfo TimeZone { get; }
}

public enum UserKind { Anonymous, Staff, NewHire, System, Integration }

public interface ICurrentUser
{
    UserKind Kind { get; }
    string? EmployeeId { get; }
    string? Email { get; }
    string? Name { get; }
    /// <summary>Only for new hires (magic-link session).</summary>
    Guid? CaseId { get; }
    /// <summary>Name written to audit logs.</summary>
    string Actor { get; }
}

public interface IFileStorage
{
    Task PutAsync(string key, Stream content, string contentType, CancellationToken ct);
    Task<Stream> GetAsync(string key, CancellationToken ct);
    Task DeleteAsync(string key, CancellationToken ct);
}

public interface IEmailSender
{
    Task SendAsync(string toEmail, string? toName, string subject, string html, CancellationToken ct);
}

/// <summary>Wakes the outbox sender so newly queued emails go out right away (it also polls every minute).</summary>
public interface IOutboxSignal
{
    void Notify();
}
