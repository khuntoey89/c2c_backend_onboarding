using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using c2c_backend_onboarding.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/v1/demo")]
public class DemoController(OnboardingDbContext db, OnboardingCaseService caseService) : ControllerBase
{
    [HttpPost("simulate-manpower-handoff")]
    public async Task<ActionResult<ManpowerNewHireResponse>> SimulateManpowerHandoff()
    {
        var today = DateOnly.FromDateTime(DateTime.Today);
        var palmRequest = new ManpowerNewHireRequest(
            ManpowerRequestNo: "MP-2026-IT-001",
            TitleTh: "นาย",
            FirstNameTh: "ปาล์ม",
            LastNameTh: "ศุภาลัย",
            FirstNameEn: "Palm",
            LastNameEn: "Supalai",
            Gender: "MALE",
            NationalId: "1100800123456",
            Phone: "0891234567",
            BirthDate: new DateOnly(2001, 5, 15),
            ProfileImageUrl: null,
            Email: "palm.dev@gmail.com",
            EmploymentType: "PERMANENT",
            HireStatus: "HIRED",
            HireDate: today,
            StartDate: today.AddDays(14),
            DepartmentName: "ฝ่ายเทคโนโลยีสารสนเทศ",
            PositionTitle: "Frontend Developer",
            SupervisorName: "พี่ต้น (IT Manager)",
            SupervisorEmail: "ton.mgr@supalai.com"
        );

        var result = await caseService.CreateFromManpowerAsync(palmRequest);
        return Created($"/api/v1/hr/cases/{result.CaseId}", result);
    }

    [HttpPatch("cases/{caseId:guid}/time-travel")]
    public async Task<IActionResult> TimeTravel(Guid caseId, [FromBody] TimeTravelRequest req)
    {
        var updated = await caseService.TimeTravelAsync(caseId, req.DayOffset);
        if (updated is null) return NotFound(new { message = "Onboarding case not found" });

        return Ok(new
        {
            updated.Id,
            updated.SimulatedDayOffset,
            updated.CurrentStage,
            updated.OverallStatus
        });
    }

    [HttpPost("reset")]
    public async Task<IActionResult> ResetDemo()
    {
        var allCases = await db.OnboardingCases.ToListAsync();
        db.OnboardingCases.RemoveRange(allCases);

        var headcounts = await db.MockManpowerHeadcounts.ToListAsync();
        foreach (var h in headcounts)
        {
            h.HeadcountFilled = Math.Max(0, h.QuotaTotal - 1);
            h.Status = "VACANT";
            h.UpdatedAt = DateTimeOffset.UtcNow;
        }

        await db.SaveChangesAsync();
        await SeedData.EnsureSeededAsync(db);

        return Ok(new { message = "Demo state reset successfully" });
    }
}
