using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using c2c_backend_onboarding.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/v1/new-hire")]
public class NewHireController(OnboardingDbContext db) : ControllerBase
{
    [HttpGet("invite/{inviteToken}")]
    public async Task<IActionResult> GetInvite(string inviteToken)
    {
        var c = await db.OnboardingCases.FirstOrDefaultAsync(x => x.InviteToken == inviteToken);
        if (c is null) return NotFound(new { message = "Invite link not found or expired" });

        return Ok(new
        {
            caseId = c.Id,
            c.InviteToken,
            fullNameTh = $"{c.TitleTh}{c.FirstNameTh} {c.LastNameTh}",
            c.Nickname,
            c.PositionTitle,
            c.DepartmentName,
            c.StartDate,
            c.SupervisorName,
            c.BuddyName
        });
    }

    [HttpGet("cases/{caseId:guid}/boarding-pass")]
    public async Task<IActionResult> GetBoardingPass(Guid caseId)
    {
        var c = await db.OnboardingCases
            .Include(x => x.Documents)
            .Include(x => x.ReadinessTasks)
            .Include(x => x.OrientationProgresses)
            .Include(x => x.PulseChecks)
            .Include(x => x.ProbationEvaluation)
            .FirstOrDefaultAsync(x => x.Id == caseId);

        if (c is null) return NotFound(new { message = "Onboarding case not found" });

        var docsTotal = c.Documents.Count;
        var docsSubmittedOrApproved = c.Documents.Count(d => d.Status is "SUBMITTED" or "APPROVED");
        var docsApproved = c.Documents.Count(d => d.Status == "APPROVED");

        var tasksTotal = c.ReadinessTasks.Count;
        var tasksDone = c.ReadinessTasks.Count(t => t.Status == "DONE");

        var modulesTotal = c.OrientationProgresses.Count;
        var modulesDone = c.OrientationProgresses.Count(m => m.Status == "COMPLETED");

        var progressPercent = c.OverallStatus == "PASSED_PROBATION"
            ? 100
            : (int)Math.Round(
                (docsTotal > 0 ? (double)docsSubmittedOrApproved / docsTotal * 35 : 0) +
                (tasksTotal > 0 ? (double)tasksDone / tasksTotal * 25 : 0) +
                (modulesTotal > 0 ? (double)modulesDone / modulesTotal * 25 : 0) +
                (c.ProbationEvaluation is not null ? 15 : 0));

        return Ok(new
        {
            caseId = c.Id,
            c.ManpowerRequestNo,
            c.InviteToken,
            profile = new
            {
                c.TitleTh,
                c.FirstNameTh,
                c.LastNameTh,
                c.FirstNameEn,
                c.LastNameEn,
                c.Nickname,
                c.PersonalEmail,
                c.CompanyEmail,
                c.Phone,
                c.CurrentAddress,
                c.EmploymentType,
                c.DepartmentName,
                c.PositionTitle,
                c.SupervisorName,
                c.BuddyName
            },
            journey = new
            {
                c.HireDate,
                c.StartDate,
                c.ProbationEndDate,
                durationDays = 119,
                c.SimulatedDayOffset,
                c.CurrentStage,
                c.OverallStatus,
                progressPercent
            },
            summary = new
            {
                documents = new { total = docsTotal, submitted = docsSubmittedOrApproved, approved = docsApproved },
                readiness = new { total = tasksTotal, done = tasksDone },
                orientation = new { total = modulesTotal, done = modulesDone }
            },
            documents = c.Documents.OrderBy(d => d.DocType).Select(d => new
            {
                d.Id,
                d.DocType,
                d.DocLabelTh,
                d.IsRequired,
                d.FileName,
                d.FileSizeKb,
                d.MimeType,
                d.Status,
                d.ReviewNote,
                d.UploadedAt,
                d.ReviewedAt
            }),
            readinessTasks = c.ReadinessTasks.OrderBy(t => t.DueDayOffset).Select(t => new
            {
                t.Id,
                t.OwnerTeam,
                t.Title,
                t.Description,
                t.DueDayOffset,
                t.Status,
                t.CompletedAt
            }),
            pulseChecks = c.PulseChecks.OrderBy(p => p.DayOffset).ThenBy(p => p.CreatedAt).Select(p => new
            {
                p.Id,
                p.Stage,
                p.DayOffset,
                p.MoodScore,
                p.MoodLabel,
                p.Comment,
                p.IsAlertFlagged,
                p.AlertAcknowledged,
                p.CreatedAt
            }),
            probationEvaluation = c.ProbationEvaluation is null ? null : new
            {
                c.ProbationEvaluation.EvaluatorName,
                c.ProbationEvaluation.WorkTargetScore,
                c.ProbationEvaluation.SystemLearningScore,
                c.ProbationEvaluation.TeamworkScore,
                c.ProbationEvaluation.DisciplineScore,
                c.ProbationEvaluation.Feedback,
                c.ProbationEvaluation.Decision,
                c.ProbationEvaluation.EvaluatedAt
            }
        });
    }

    [HttpPatch("cases/{caseId:guid}/profile")]
    public async Task<IActionResult> UpdateProfile(Guid caseId, [FromBody] UpdateProfileRequest req)
    {
        var c = await db.OnboardingCases.FindAsync(caseId);
        if (c is null) return NotFound();

        if (!string.IsNullOrWhiteSpace(req.Nickname)) c.Nickname = req.Nickname;
        if (req.CurrentAddress is not null) c.CurrentAddress = req.CurrentAddress;
        c.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync();
        return Ok(new { c.Id, c.Nickname, c.CurrentAddress });
    }

    [HttpPost("cases/{caseId:guid}/documents/{docId:guid}/mock-upload")]
    public async Task<IActionResult> MockUploadDocument(Guid caseId, Guid docId, [FromBody] MockUploadDocumentRequest req)
    {
        var doc = await db.OnboardingDocuments.FirstOrDefaultAsync(d => d.CaseId == caseId && d.Id == docId);
        if (doc is null) return NotFound();

        doc.FileName = req.FileName;
        doc.FileSizeKb = req.FileSizeKb;
        doc.MimeType = req.MimeType;
        doc.Status = "SUBMITTED";
        doc.ReviewNote = null;
        doc.UploadedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync();
        return Ok(doc);
    }

    [HttpPost("cases/{caseId:guid}/documents/mock-upload-all")]
    public async Task<IActionResult> MockUploadAllDocuments(Guid caseId)
    {
        var docs = await db.OnboardingDocuments.Where(d => d.CaseId == caseId).ToListAsync();
        if (docs.Count == 0) return NotFound();

        var now = DateTimeOffset.UtcNow;
        foreach (var doc in docs.Where(d => d.Status is "PENDING" or "REJECTED"))
        {
            doc.FileName = $"{doc.DocType.ToLowerInvariant()}_sample.pdf";
            doc.FileSizeKb = 320;
            doc.MimeType = "application/pdf";
            doc.Status = "SUBMITTED";
            doc.ReviewNote = null;
            doc.UploadedAt = now;
        }

        await db.SaveChangesAsync();
        return Ok(new { uploadedCount = docs.Count, status = "SUBMITTED" });
    }

    [HttpGet("cases/{caseId:guid}/orientation")]
    public async Task<IActionResult> GetOrientation(Guid caseId)
    {
        var items = await db.OrientationProgresses
            .Include(p => p.Module)
            .Where(p => p.CaseId == caseId)
            .OrderBy(p => p.Module.SortOrder)
            .Select(p => new
            {
                p.ModuleId,
                p.Module.Code,
                p.Module.Title,
                p.Module.Summary,
                p.Module.ContentMarkdown,
                p.Module.DurationMinutes,
                p.Status,
                p.CompletedAt
            })
            .ToListAsync();

        return Ok(items);
    }

    [HttpPost("cases/{caseId:guid}/orientation/{moduleId:guid}/complete")]
    public async Task<IActionResult> CompleteOrientationModule(Guid caseId, Guid moduleId)
    {
        var progress = await db.OrientationProgresses
            .FirstOrDefaultAsync(p => p.CaseId == caseId && p.ModuleId == moduleId);
        if (progress is null) return NotFound();

        progress.Status = "COMPLETED";
        progress.CompletedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();

        return Ok(new { progress.ModuleId, progress.Status, progress.CompletedAt });
    }

    [HttpGet("cases/{caseId:guid}/benefits")]
    public async Task<IActionResult> GetBenefits(Guid caseId)
    {
        var c = await db.OnboardingCases.FindAsync(caseId);
        if (c is null) return NotFound();

        var simulatedDate = c.StartDate.AddDays(c.SimulatedDayOffset >= 1 ? c.SimulatedDayOffset - 1 : c.SimulatedDayOffset);
        var benefits = await db.EmployeeBenefits
            .Where(b => b.CaseId == caseId)
            .OrderBy(b => b.EffectiveDate)
            .Select(b => new
            {
                b.Id,
                b.BenefitCode,
                b.TitleTh,
                b.Description,
                b.EffectiveDate,
                Status = simulatedDate >= b.EffectiveDate ? "ACTIVE" : "UPCOMING"
            })
            .ToListAsync();

        return Ok(benefits);
    }

    [HttpPost("cases/{caseId:guid}/pulse-checks")]
    public async Task<IActionResult> SubmitPulseCheck(Guid caseId, [FromBody] SubmitPulseCheckRequest req)
    {
        var c = await db.OnboardingCases.FindAsync(caseId);
        if (c is null) return NotFound();

        var isAlert = req.MoodScore <= 2;
        var pulse = new PulseCheck
        {
            Id = Guid.NewGuid(),
            CaseId = caseId,
            Stage = string.IsNullOrWhiteSpace(req.Stage) ? c.CurrentStage : req.Stage,
            DayOffset = c.SimulatedDayOffset,
            MoodScore = Math.Clamp(req.MoodScore, 1, 5),
            MoodLabel = req.MoodLabel,
            Comment = req.Comment,
            IsAlertFlagged = isAlert,
            AlertAcknowledged = false,
            CreatedAt = DateTimeOffset.UtcNow
        };

        db.PulseChecks.Add(pulse);

        if (isAlert)
        {
            foreach (var role in new[] { "HR", "SUPERVISOR" })
            {
                db.OnboardingNotifications.Add(new OnboardingNotification
                {
                    Id = Guid.NewGuid(),
                    CaseId = caseId,
                    TargetRole = role,
                    Type = "PULSE_ALERT",
                    Title = $"Pulse Check ต่ำ ({pulse.MoodScore}/5): {c.FirstNameTh} {c.LastNameTh}",
                    Message = string.IsNullOrWhiteSpace(req.Comment)
                        ? $"พนักงานใหม่ระบุความรู้สึก '{req.MoodLabel}' ในช่วง {pulse.Stage}"
                        : $"\"{req.Comment}\" ({pulse.Stage})",
                    CreatedAt = DateTimeOffset.UtcNow
                });
            }
        }

        await db.SaveChangesAsync();
        return Created($"/api/v1/new-hire/cases/{caseId}/boarding-pass", pulse);
    }
}
