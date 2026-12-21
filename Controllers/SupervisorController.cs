using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using c2c_backend_onboarding.Entities;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/v1/supervisor")]
public class SupervisorController(OnboardingDbContext db) : ControllerBase
{
    [HttpGet("team-onboarding")]
    public async Task<IActionResult> GetTeamOnboarding()
    {
        var cases = await db.OnboardingCases
            .Include(c => c.ReadinessTasks)
            .Include(c => c.PulseChecks)
            .Include(c => c.ProbationEvaluation)
            .OrderByDescending(c => c.CreatedAt)
            .ToListAsync();

        var result = cases.Select(c =>
        {
            var daysUntilProbationEnd = Math.Max(0, 119 - c.SimulatedDayOffset);
            var isEvaluationDueSoon = c.OverallStatus == "IN_PROGRESS" && c.SimulatedDayOffset >= 112;
            var latestPulse = c.PulseChecks.OrderByDescending(p => p.CreatedAt).FirstOrDefault();

            return new
            {
                c.Id,
                fullNameTh = $"{c.TitleTh}{c.FirstNameTh} {c.LastNameTh}",
                c.Nickname,
                c.PositionTitle,
                c.DepartmentName,
                c.StartDate,
                c.ProbationEndDate,
                c.SimulatedDayOffset,
                c.CurrentStage,
                c.OverallStatus,
                daysUntilProbationEnd,
                isEvaluationDueSoon,
                readinessDone = c.ReadinessTasks.Count(t => t.Status == "DONE"),
                readinessTotal = c.ReadinessTasks.Count,
                latestPulse = latestPulse is null ? null : new
                {
                    latestPulse.MoodScore,
                    latestPulse.MoodLabel,
                    latestPulse.Comment,
                    latestPulse.IsAlertFlagged
                },
                probationEvaluation = c.ProbationEvaluation
            };
        });

        return Ok(result);
    }

    [HttpPost("cases/{caseId:guid}/probation-evaluation")]
    public async Task<IActionResult> SubmitProbationEvaluation(Guid caseId, [FromBody] SubmitProbationEvaluationRequest req)
    {
        var c = await db.OnboardingCases
            .Include(x => x.ProbationEvaluation)
            .Include(x => x.Benefits)
            .FirstOrDefaultAsync(x => x.Id == caseId);

        if (c is null) return NotFound(new { message = "Onboarding case not found" });

        var decision = req.Decision.ToUpperInvariant();
        if (c.ProbationEvaluation is null)
        {
            c.ProbationEvaluation = new ProbationEvaluation
            {
                Id = Guid.NewGuid(),
                CaseId = caseId
            };
            db.ProbationEvaluations.Add(c.ProbationEvaluation);
        }

        c.ProbationEvaluation.EvaluatorName = req.EvaluatorName;
        c.ProbationEvaluation.WorkTargetScore = Math.Clamp(req.WorkTargetScore, 1, 5);
        c.ProbationEvaluation.SystemLearningScore = Math.Clamp(req.SystemLearningScore, 1, 5);
        c.ProbationEvaluation.TeamworkScore = Math.Clamp(req.TeamworkScore, 1, 5);
        c.ProbationEvaluation.DisciplineScore = Math.Clamp(req.DisciplineScore, 1, 5);
        c.ProbationEvaluation.Feedback = req.Feedback;
        c.ProbationEvaluation.Decision = decision;
        c.ProbationEvaluation.EvaluatedAt = DateTimeOffset.UtcNow;

        if (decision == "PASS")
        {
            c.OverallStatus = "PASSED_PROBATION";
            c.CurrentStage = "COMPLETED";
            c.SimulatedDayOffset = 119;

            foreach (var b in c.Benefits)
            {
                b.Status = "ACTIVE";
            }

            // Close the loop with Mock Manpower Headcount (e.g. 5/6 -> 6/6, Vacant 1 -> 0)
            var headcount = await db.MockManpowerHeadcounts
                .FirstOrDefaultAsync(h => h.ManpowerRequestNo == c.ManpowerRequestNo);
            if (headcount is not null && headcount.Status != "FILLED")
            {
                headcount.HeadcountFilled = Math.Min(headcount.QuotaTotal, headcount.HeadcountFilled + 1);
                headcount.Status = "FILLED";
                headcount.UpdatedAt = DateTimeOffset.UtcNow;
            }

            db.OnboardingNotifications.AddRange(
                new OnboardingNotification
                {
                    Id = Guid.NewGuid(),
                    CaseId = caseId,
                    TargetRole = "NEW_HIRE",
                    Type = "PROBATION_RESULT",
                    Title = "ยินดีด้วย! คุณผ่านการทดลองงานแล้ว",
                    Message = "หัวหน้างานอนุมัติผลประเมินทดลองงานเรียบร้อย สวัสดิการพนักงานประจำเปิดใช้งานครบแล้ว",
                    CreatedAt = DateTimeOffset.UtcNow
                },
                new OnboardingNotification
                {
                    Id = Guid.NewGuid(),
                    CaseId = caseId,
                    TargetRole = "HR",
                    Type = "PROBATION_RESULT",
                    Title = $"ผ่านทดลองงาน: {c.FirstNameTh} {c.LastNameTh}",
                    Message = $"อัปเดตสถานะอัตรากำลัง {c.ManpowerRequestNo} กลับไปที่ Manpower เป็นเต็มอัตราเรียบร้อยแล้ว",
                    CreatedAt = DateTimeOffset.UtcNow
                }
            );
        }
        else if (decision == "FAIL")
        {
            c.OverallStatus = "FAILED_PROBATION";
            c.CurrentStage = "COMPLETED";
        }

        c.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();

        return Ok(new
        {
            caseId = c.Id,
            c.OverallStatus,
            c.CurrentStage,
            evaluation = c.ProbationEvaluation
        });
    }
}
