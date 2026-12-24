using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Application.Services;

public record JobRunResult(string Job, int Affected);

/// <summary>
/// Scheduled work. Every job is safe to run again: transitions are idempotent and every email has a dedup key
/// that includes the business date (Asia/Bangkok).
/// </summary>
public class JobsService(
    IAppDbContext db,
    IClock clock,
    NotificationService notifications,
    PeopleDirectory people,
    IFileStorage storage,
    AuditWriter audit,
    IOptions<OnboardingOptions> options,
    IOptions<RetentionOptions> retention,
    ILogger<JobsService> logger)
{
    private readonly OnboardingOptions _opt = options.Value;
    private string Web => _opt.WebBaseUrl.TrimEnd('/');

    /// <summary>00:05 — PREBOARDING → IN_PROGRESS on the start date; IN_PROGRESS → COMPLETED after the onboarding window.</summary>
    public async Task<JobRunResult> AdvanceCasesAsync(CancellationToken ct)
    {
        var cases = await db.Cases.Include(c => c.Tasks)
            .Where(c => c.Status == CaseStatus.PREBOARDING || c.Status == CaseStatus.IN_PROGRESS).ToListAsync(ct);
        var changed = 0;
        foreach (var c in cases)
        {
            var before = c.Status;
            // A case can move two steps if the job did not run for a while.
            while (c.Advance(clock.Today, _opt.CompletionDays, clock.Now)) { }
            if (c.Status != before)
            {
                changed++;
                audit.Write("STATUS_AUTO", "OnboardingCase", c.Id.ToString(), c.Id, $"{{\"from\":\"{before}\",\"to\":\"{c.Status}\"}}", actor: "ระบบ");
            }
        }
        await db.SaveChangesAsync(ct);
        return new JobRunResult("advance-cases", changed);
    }

    /// <summary>08:00 — one summary email per person with tasks due within 2 days or overdue (not one email per task).</summary>
    public async Task<JobRunResult> DailyDigestAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var horizon = today.AddDays(2);
        var due = await db.Tasks.AsNoTracking().Include(t => t.Case)
            .Where(t => (t.Status == Domain.Enums.TaskStatus.TODO || t.Status == Domain.Enums.TaskStatus.IN_PROGRESS) && t.DueDate <= horizon && t.AssigneeEmployeeId != null)
            .Where(t => t.Case!.Status == CaseStatus.PREBOARDING || t.Case.Status == CaseStatus.IN_PROGRESS)
            .ToListAsync(ct);

        var sent = 0;
        foreach (var group in due.GroupBy(t => t.AssigneeEmployeeId!))
        {
            var first = group.First();
            Person? person = first.AssigneeRole == AssigneeRole.NEW_HIRE
                ? new Person(first.Case!.EmployeeId, first.Case.FirstNameTh, first.Case.Email, null, null)
                : await people.FindAsync(group.Key, ct: ct);
            if (person is null) continue;

            var lines = group.OrderBy(t => t.DueDate).Select(t => new EmailTaskLine(t.Title, t.Case!.FullNameTh, t.DueDate, t.DueDate < today)).ToList();
            var url = first.AssigneeRole == AssigneeRole.NEW_HIRE ? $"{Web}/portal/checklist" : $"{Web}/my-tasks";
            if (await notifications.QueueAsync(person.Email, person.Name, "DAILY_DIGEST", EmailTemplates.DailyDigest(person.Name, lines, url),
                    $"digest:{group.Key}:{today:yyyyMMdd}", ct: ct))
                sent++;
        }
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return new JobRunResult("daily-digest", sent);
    }

    /// <summary>Tasks overdue by more than 3 days → HR, grouped by case.</summary>
    public async Task<JobRunResult> HrOverdueAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var limit = today.AddDays(-3);
        var overdue = await db.Tasks.AsNoTracking().Include(t => t.Case)
            .Where(t => (t.Status == Domain.Enums.TaskStatus.TODO || t.Status == Domain.Enums.TaskStatus.IN_PROGRESS) && t.DueDate < limit)
            .Where(t => t.Case!.Status == CaseStatus.PREBOARDING || t.Case.Status == CaseStatus.IN_PROGRESS)
            .ToListAsync(ct);
        if (overdue.Count == 0) return new JobRunResult("hr-overdue", 0);

        var grouped = overdue.GroupBy(t => t.Case!.FullNameTh)
            .Select(g => (g.Key, (IReadOnlyCollection<EmailTaskLine>)g.Select(t => new EmailTaskLine($"{t.Title} ({t.AssigneeName ?? t.AssigneeRole.ToString()})", g.Key, t.DueDate, true)).ToList()))
            .ToList();
        var sent = 0;
        foreach (var hr in await people.HrAsync(ct))
            if (await notifications.QueueAsync(hr.Email, hr.DisplayName, "HR_OVERDUE", EmailTemplates.HrOverdue(grouped, $"{Web}/dashboard"),
                    $"hr-overdue:{hr.EmployeeId}:{today:yyyyMMdd}", ct: ct))
                sent++;
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return new JobRunResult("hr-overdue", sent);
    }

    /// <summary>Day-1 Ready: 2 days before the start date and critical tasks are still open → HR and the teams that owe work.</summary>
    public async Task<JobRunResult> Day1AtRiskAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var cases = await db.Cases.AsNoTracking().Include(c => c.Tasks)
            .Where(c => c.Status == CaseStatus.PREBOARDING && !c.Day1Ready && c.StartDate >= today && c.StartDate <= today.AddDays(2))
            .ToListAsync(ct);
        var sent = 0;
        foreach (var c in cases)
        {
            var pending = c.Tasks.Where(t => t.IsDay1Critical && t.IsOpen).ToList();
            if (pending.Count == 0) continue;
            var lines = pending.Select(t => new EmailTaskLine($"{t.Title} ({t.AssigneeName ?? t.AssigneeRole.ToString()})", c.FullNameTh, t.DueDate, t.DueDate < today)).ToList();

            var recipients = new Dictionary<string, (string Email, string Name)>();
            foreach (var hr in await people.HrAsync(ct)) recipients[hr.EmployeeId] = (hr.Email, hr.DisplayName);
            foreach (var t in pending.Where(t => t.AssigneeEmployeeId is not null && t.AssigneeRole != AssigneeRole.NEW_HIRE))
                if (await people.FindAsync(t.AssigneeEmployeeId, ct: ct) is { Email: not null } p) recipients[p.EmployeeId] = (p.Email, p.Name);

            foreach (var (emp, (email, name)) in recipients)
                if (await notifications.QueueAsync(email, name, "DAY1_AT_RISK", EmailTemplates.Day1AtRisk(name, c.FullNameTh, c.StartDate, lines, $"{Web}/cases/{c.Id}"),
                        $"day1-risk:{c.Id}:{emp}:{today:yyyyMMdd}", c.Id, ct: ct))
                    sent++;
        }
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return new JobRunResult("day1-at-risk", sent);
    }

    /// <summary>D-7: break the silence — tell the new hire what is already ready for them.</summary>
    public async Task<JobRunResult> CountdownAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var cases = await db.Cases.AsNoTracking().Include(c => c.Tasks)
            .Where(c => c.Status == CaseStatus.PREBOARDING && c.StartDate > today && c.StartDate <= today.AddDays(7))
            .ToListAsync(ct);
        var sent = 0;
        foreach (var c in cases)
        {
            var ready = c.Tasks.Where(t => t.IsFinished && t.AssigneeRole is not AssigneeRole.NEW_HIRE and not AssigneeRole.SUPERVISOR).Select(t => t.Title).Take(6).ToList();
            var days = c.StartDate.DayNumber - today.DayNumber;
            if (await notifications.QueueAsync(c.Email, c.FullNameTh, "COUNTDOWN", EmailTemplates.Countdown(c.FirstNameTh, days, c.StartDate, ready, c.BuddyName, $"{Web}/portal"),
                    $"countdown:{c.Id}", c.Id, ct: ct))
                sent++;
        }
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return new JobRunResult("countdown", sent);
    }

    /// <summary>Remind the supervisor 7 days before the probation evaluation is due.</summary>
    public async Task<JobRunResult> ProbationReminderAsync(CancellationToken ct)
    {
        var today = clock.Today;
        var horizon = today.AddDays(_opt.ProbationReminderDaysBefore);
        var due = await db.Tasks.AsNoTracking().Include(t => t.Case)
            .Where(t => t.ActionType == TaskActionType.PROBATION_EVAL && (t.Status == Domain.Enums.TaskStatus.TODO || t.Status == Domain.Enums.TaskStatus.IN_PROGRESS) && t.DueDate <= horizon)
            .Where(t => t.Case!.Status != CaseStatus.CANCELLED)
            .ToListAsync(ct);
        var sent = 0;
        foreach (var t in due)
        {
            var c = t.Case!;
            var person = await people.FindAsync(t.AssigneeEmployeeId, ct: ct);
            if (person is null) continue;
            if (await notifications.QueueAsync(person.Email, person.Name, "PROBATION_REMINDER", EmailTemplates.ProbationReminder(person.Name, c.FullNameTh, t.DueDate, $"{Web}/cases/{c.Id}"),
                    $"probation-reminder:{c.Id}", c.Id, t.Id, ct))
                sent++;
        }
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return new JobRunResult("probation-reminder", sent);
    }

    /// <summary>PDPA: personal data and files of cancelled cases are deleted after the retention period; statistics stay.</summary>
    public async Task<JobRunResult> RetentionAsync(CancellationToken ct)
    {
        var cutoff = clock.Now.AddDays(-retention.Value.CancelledCaseDays);
        var cases = await db.Cases.Where(c => c.Status == CaseStatus.CANCELLED && c.PersonalDataPurgedAt == null && c.CancelledAt < cutoff).ToListAsync(ct);
        foreach (var c in cases)
        {
            var files = await db.Attachments.Where(a => a.CaseId == c.Id && a.PurgedAt == null).ToListAsync(ct);
            foreach (var f in files)
            {
                await SafeDeleteAsync(f, ct);
                f.PurgedAt = clock.Now;
                f.FileName = "(ลบแล้ว)";
            }
            var profile = await db.Profiles.FirstOrDefaultAsync(p => p.CaseId == c.Id, ct);
            if (profile is not null) db.Profiles.Remove(profile);
            await db.Surveys.Where(s => s.CaseId == c.Id).ExecuteDeleteAsync(ct);
            await db.MagicLinkTokens.Where(t => t.CaseId == c.Id).ExecuteDeleteAsync(ct);

            c.TitleTh = null;
            c.FirstNameTh = "(ลบข้อมูลแล้ว)";
            c.LastNameTh = string.Empty;
            c.FirstNameEn = c.LastNameEn = c.Gender = c.Email = c.Phone = c.ProfileImageUrl = null;
            c.BirthDate = null;
            c.Note = null;
            c.PersonalDataPurgedAt = clock.Now;
            audit.Write("PERSONAL_DATA_PURGED", "OnboardingCase", c.Id.ToString(), c.Id, actor: "ระบบ");
        }
        await db.SaveChangesAsync(ct);
        if (cases.Count > 0) logger.LogInformation("Purged personal data of {Count} cancelled cases", cases.Count);
        return new JobRunResult("retention", cases.Count);
    }

    private async Task SafeDeleteAsync(TaskAttachment f, CancellationToken ct)
    {
        try { await storage.DeleteAsync(f.FileKey, ct); }
        catch (Exception ex) { logger.LogWarning(ex, "Could not delete file {Key}", f.FileKey); }
    }

    /// <summary>All daily jobs in order (used by the scheduler and the dev "run jobs now" button).</summary>
    public async Task<IReadOnlyList<JobRunResult>> RunDailyAsync(CancellationToken ct) =>
    [
        await AdvanceCasesAsync(ct),
        await CountdownAsync(ct),
        await Day1AtRiskAsync(ct),
        await DailyDigestAsync(ct),
        await HrOverdueAsync(ct),
        await ProbationReminderAsync(ct),
        await RetentionAsync(ct),
    ];
}
