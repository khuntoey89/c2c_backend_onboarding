using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Application.Services;

/// <summary>
/// Queues emails in the notifications table (the outbox). A background job sends them and retries up to 3 times.
/// Each notification has a dedup key so a re-run never sends the same email twice.
/// </summary>
public class NotificationService(IAppDbContext db, IClock clock, IOutboxSignal signal)
{
    private readonly HashSet<string> _queuedThisScope = [];

    public async Task<bool> QueueAsync(string? email, string? name, string type, EmailContent content, string dedupKey,
        Guid? caseId = null, Guid? taskId = null, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(email)) return false;
        if (!_queuedThisScope.Add(dedupKey)) return false;
        if (await db.Notifications.AnyAsync(n => n.DedupKey == dedupKey, ct)) return false;

        db.Notifications.Add(new Notification
        {
            RecipientEmail = email.Trim(),
            RecipientName = name,
            Type = type,
            CaseId = caseId,
            TaskId = taskId,
            Subject = content.Subject,
            BodyHtml = content.Html,
            DedupKey = dedupKey,
            Status = NotificationStatus.PENDING,
            NextAttemptAt = clock.Now,
        });
        return true;
    }

    /// <summary>Call after SaveChanges so the sender picks the new rows up immediately.</summary>
    public void Flush() => signal.Notify();
}

/// <summary>Explicit, human-readable audit entries for business events (data changes are audited automatically by the DbContext).</summary>
public class AuditWriter(IAppDbContext db, ICurrentUser user, IClock clock)
{
    public void Write(string action, string entity, string entityId, Guid? caseId, string? afterJson = null, string? beforeJson = null, string? actor = null) =>
        db.AuditLogs.Add(new AuditLog
        {
            Actor = actor ?? user.Actor,
            Action = action,
            Entity = entity,
            EntityId = entityId,
            CaseId = caseId,
            BeforeJson = beforeJson,
            AfterJson = afterJson,
            At = clock.Now,
        });
}

public record Person(string EmployeeId, string Name, string? Email, string? Position, string? Nickname);

/// <summary>Looks people up in team_members and the staff directory.</summary>
public class PeopleDirectory(IAppDbContext db)
{
    public async Task<Person?> FindAsync(string? employeeId, string? email = null, CancellationToken ct = default)
    {
        if (!string.IsNullOrWhiteSpace(employeeId))
        {
            var d = await db.StaffDirectory.FirstOrDefaultAsync(x => x.EmployeeId == employeeId, ct);
            if (d is not null) return new Person(d.EmployeeId, d.DisplayName, d.Email, d.PositionName, d.Nickname);
            var m = await db.TeamMembers.FirstOrDefaultAsync(x => x.EmployeeId == employeeId, ct);
            if (m is not null) return new Person(m.EmployeeId, m.DisplayName, m.Email, null, null);
        }
        if (!string.IsNullOrWhiteSpace(email))
        {
            var d = await db.StaffDirectory.FirstOrDefaultAsync(x => x.Email == email, ct);
            if (d is not null) return new Person(d.EmployeeId, d.DisplayName, d.Email, d.PositionName, d.Nickname);
        }
        return null;
    }

    public Task<List<TeamMember>> TeamAsync(Team team, CancellationToken ct = default) =>
        db.TeamMembers.Where(m => m.IsActive && m.Team == team).OrderBy(m => m.DisplayName).ToListAsync(ct);

    public Task<List<TeamMember>> HrAsync(CancellationToken ct = default) => TeamAsync(Team.HR, ct);
}
