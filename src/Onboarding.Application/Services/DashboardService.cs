using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Services;

/// <summary>HR's "one screen": status counts, who starts in 14 days, overdue work by team, readiness and mood.</summary>
public class DashboardService(IAppDbContext db, IClock clock, AccessPolicy access)
{
    public async Task<DashboardSummary> SummaryAsync(CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var today = clock.Today;

        var counts = await db.Cases.GroupBy(c => c.Status).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var countsByStatus = Enum.GetValues<CaseStatus>().ToDictionary(s => s.ToString(), s => counts.FirstOrDefault(c => c.Key == s)?.Count ?? 0);

        var active = await db.Cases.AsNoTracking().Include(c => c.Tasks)
            .Where(c => c.Status == CaseStatus.PREBOARDING || c.Status == CaseStatus.IN_PROGRESS)
            .ToListAsync(ct);

        var startingSoon = active.Where(c => c.StartDate >= today && c.StartDate <= today.AddDays(14))
            .OrderBy(c => c.StartDate).Select(c => Mapper.ToListItem(c, today)).ToList();

        var openTasks = active.SelectMany(c => c.Tasks.Where(t => t.IsOpen).Select(t => (Task: t, Case: c))).ToList();
        var overdue = openTasks.Where(x => x.Task.IsOverdue(today)).ToList();

        var overdueByTeam = openTasks
            .GroupBy(x => x.Task.RoutedToHr ? AssigneeRole.HR : x.Task.AssigneeRole)
            .Select(g => new TeamOverdue(g.Key,
                g.Count(x => x.Task.IsOverdue(today)),
                g.Count(),
                g.Where(x => x.Task.IsOverdue(today)).OrderBy(x => x.Task.DueDate).Take(10)
                    .Select(x => new OverdueTaskItem(x.Task.Id, x.Case.Id, x.Task.Title, x.Case.FullNameTh, x.Task.DueDate, today.DayNumber - x.Task.DueDate.DayNumber, x.Task.AssigneeName)).ToList()))
            .OrderByDescending(t => t.Overdue).ThenByDescending(t => t.Open)
            .ToList();

        var alerts = new List<DashboardAlert>();
        foreach (var c in active)
        {
            if (c.SupervisorMissing) alerts.Add(new("SUPERVISOR_MISSING", c.Id, c.FullNameTh, "หาหัวหน้างานไม่เจอ งานหัวหน้าอยู่ที่ HR ชั่วคราว"));
            if (c.UsedFallbackTemplate) alerts.Add(new("FALLBACK_TEMPLATE", c.Id, c.FullNameTh, "ไม่มีแม่แบบที่ตรง ใช้แม่แบบกลาง ควรตรวจงาน"));
            var daysToStart = c.StartDate.DayNumber - today.DayNumber;
            if (daysToStart is >= 0 and <= 2 && !c.Day1Ready) alerts.Add(new("DAY1_AT_RISK", c.Id, c.FullNameTh, $"อีก {daysToStart} วันเริ่มงาน แต่งานสำคัญวันแรกยังไม่ครบ"));
            if (c.WorkLocationType == WorkLocationType.SITE && c.SiteReadyAt is null && daysToStart <= 0)
                alerts.Add(new("SITE_NOT_READY", c.Id, c.FullNameTh, "ยังไม่ผ่านด่านความปลอดภัย ห้ามลงไซต์จนกว่า จป. และ GA ยืนยัน"));
            if (c.BuddyEmployeeId is null && daysToStart <= 3) alerts.Add(new("NO_BUDDY", c.Id, c.FullNameTh, "ยังไม่มีบัดดี้"));
        }

        var surveys = await db.Surveys.AsNoTracking().ToListAsync(ct);
        var moodByStop = Enum.GetValues<JourneyStop>().Select(stop =>
        {
            var scores = surveys.Where(s => s.Stop == stop).Select(s => s.MoodScore).ToList();
            return new MoodPoint(stop, scores.Count == 0 ? null : Math.Round(scores.Average(), 2), scores.Count);
        }).ToList();

        var caseNames = await db.Cases.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.FullNameTh, ct);
        var surveyAlerts = surveys.Where(s => s.IsAlert && s.AcknowledgedAt is null).OrderByDescending(s => s.CreatedAt)
            .Select(s => new SurveyAlertDto(s.Id, s.CaseId, caseNames.GetValueOrDefault(s.CaseId, "-"), s.Kind, s.Stop, s.MoodScore, s.Comment, s.CreatedAt)).ToList();

        // Average days each team takes to close a task (created → completed) — a hint at bottlenecks.
        var closed = await db.Tasks.AsNoTracking().Where(t => t.Status == TaskStatus.DONE && t.CompletedAt != null)
            .Select(t => new { t.AssigneeRole, t.CreatedAt, t.CompletedAt }).ToListAsync(ct);
        var speed = closed.GroupBy(t => t.AssigneeRole)
            .Select(g => new TeamSpeed(g.Key, Math.Round(g.Average(t => (t.CompletedAt!.Value - t.CreatedAt).TotalDays), 1), g.Count()))
            .OrderByDescending(s => s.AverageDaysToClose).ToList();

        return new DashboardSummary(countsByStatus, overdue.Count, active.Count(c => !c.Day1Ready && c.StartDate >= today), startingSoon,
            overdueByTeam, alerts, moodByStop, speed, surveyAlerts);
    }
}
