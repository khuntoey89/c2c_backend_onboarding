using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/v1/hr")]
public class HrController(OnboardingDbContext db) : ControllerBase
{
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview()
    {
        var cases = await db.OnboardingCases
            .Include(c => c.Documents)
            .Include(c => c.ReadinessTasks)
            .Include(c => c.PulseChecks)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();

        var headcounts = await db.MockManpowerHeadcounts
            .Select(h => new
            {
                h.Id,
                h.DepartmentName,
                h.PositionTitle,
                h.ManpowerRequestNo,
                h.QuotaTotal,
                h.HeadcountFilled,
                VacantCount = Math.Max(0, h.QuotaTotal - h.HeadcountFilled),
                h.Status
            })
            .ToListAsync();

        var activePulseAlerts = cases
            .SelectMany(c => c.PulseChecks
                .Where(p => p.IsAlertFlagged && !p.AlertAcknowledged)
                .Select(p => new
                {
                    p.Id,
                    CaseId = c.Id,
                    EmployeeName = $"{c.FirstNameTh} {c.LastNameTh}",
                    c.PositionTitle,
                    p.Stage,
                    p.MoodScore,
                    p.MoodLabel,
                    p.Comment,
                    p.CreatedAt
                }))
            .OrderByDescending(x => x.CreatedAt)
            .ToList();

        return Ok(new
        {
            kpis = new
            {
                inOnboardingCount = cases.Count(c => c.OverallStatus == "IN_PROGRESS"),
                passedProbationCount = cases.Count(c => c.OverallStatus == "PASSED_PROBATION"),
                pendingDocReviewsCount = cases.Sum(c => c.Documents.Count(d => d.Status == "SUBMITTED")),
                incompleteReadinessTasksCount = cases.Sum(c => c.ReadinessTasks.Count(t => t.Status != "DONE")),
                unacknowledgedPulseAlertsCount = activePulseAlerts.Count
            },
            pulseAlerts = activePulseAlerts,
            headcounts,
            cases = cases.Select(c => new
            {
                c.Id,
                c.ManpowerRequestNo,
                fullNameTh = $"{c.TitleTh}{c.FirstNameTh} {c.LastNameTh}",
                c.Nickname,
                c.PositionTitle,
                c.DepartmentName,
                c.StartDate,
                c.SimulatedDayOffset,
                c.CurrentStage,
                c.OverallStatus,
                docsSubmitted = c.Documents.Count(d => d.Status is "SUBMITTED" or "APPROVED"),
                docsApproved = c.Documents.Count(d => d.Status == "APPROVED"),
                docsTotal = c.Documents.Count,
                tasksDone = c.ReadinessTasks.Count(t => t.Status == "DONE"),
                tasksTotal = c.ReadinessTasks.Count,
                latestMoodScore = c.PulseChecks.OrderByDescending(p => p.CreatedAt).FirstOrDefault()?.MoodScore
            })
        });
    }

    [HttpGet("cases/{caseId:guid}")]
    public async Task<IActionResult> GetCaseDetail(Guid caseId)
    {
        var c = await db.OnboardingCases
            .Include(x => x.Documents)
            .Include(x => x.ReadinessTasks)
            .Include(x => x.PulseChecks)
            .Include(x => x.ProbationEvaluation)
            .FirstOrDefaultAsync(x => x.Id == caseId);

        if (c is null) return NotFound();

        return Ok(new
        {
            c.Id,
            c.ManpowerRequestNo,
            c.InviteToken,
            fullNameTh = $"{c.TitleTh}{c.FirstNameTh} {c.LastNameTh}",
            c.Nickname,
            c.PersonalEmail,
            c.CompanyEmail,
            c.Phone,
            c.CurrentAddress,
            c.DepartmentName,
            c.PositionTitle,
            c.SupervisorName,
            c.BuddyName,
            c.StartDate,
            c.ProbationEndDate,
            c.SimulatedDayOffset,
            c.CurrentStage,
            c.OverallStatus,
            documents = c.Documents.OrderBy(d => d.DocType),
            readinessTasks = c.ReadinessTasks.OrderBy(t => t.OwnerTeam).ThenBy(t => t.DueDayOffset),
            pulseChecks = c.PulseChecks.OrderBy(p => p.DayOffset).ThenBy(p => p.CreatedAt),
            probationEvaluation = c.ProbationEvaluation
        });
    }

    [HttpPatch("cases/{caseId:guid}/documents/{docId:guid}/review")]
    public async Task<IActionResult> ReviewDocument(Guid caseId, Guid docId, [FromBody] ReviewDocumentRequest req)
    {
        var doc = await db.OnboardingDocuments.FirstOrDefaultAsync(d => d.CaseId == caseId && d.Id == docId);
        if (doc is null) return NotFound();

        doc.Status = req.Status.ToUpperInvariant();
        doc.ReviewNote = req.ReviewNote;
        doc.ReviewedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPatch("cases/{caseId:guid}/readiness-tasks/{taskId:guid}")]
    public async Task<IActionResult> UpdateReadinessTask(Guid caseId, Guid taskId, [FromBody] UpdateReadinessTaskRequest req)
    {
        var task = await db.ReadinessTasks.FirstOrDefaultAsync(t => t.CaseId == caseId && t.Id == taskId);
        if (task is null) return NotFound();

        task.Status = req.Status.ToUpperInvariant();
        task.UpdatedBy = req.UpdatedBy ?? "HR Admin";
        task.CompletedAt = task.Status == "DONE" ? DateTimeOffset.UtcNow : null;

        if (!string.IsNullOrWhiteSpace(req.CompanyEmail))
        {
            var c = await db.OnboardingCases.FindAsync(caseId);
            if (c is not null)
            {
                c.CompanyEmail = req.CompanyEmail;
                c.UpdatedAt = DateTimeOffset.UtcNow;
            }
        }

        await db.SaveChangesAsync();
        return Ok(task);
    }

    [HttpPatch("pulse-checks/{pulseId:guid}/acknowledge")]
    public async Task<IActionResult> AcknowledgePulseAlert(Guid pulseId)
    {
        var pulse = await db.PulseChecks.FindAsync(pulseId);
        if (pulse is null) return NotFound();

        pulse.AlertAcknowledged = true;
        await db.SaveChangesAsync();
        return Ok(new { pulse.Id, pulse.AlertAcknowledged });
    }
}
