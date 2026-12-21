using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using c2c_backend_onboarding.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/integrations/manpower")]
public class IntegrationsManpowerController(OnboardingDbContext db, OnboardingCaseService caseService) : ControllerBase
{
    [HttpPost("new-hires")]
    public async Task<ActionResult<ManpowerNewHireResponse>> ReceiveNewHire([FromBody] ManpowerNewHireRequest req)
    {
        var result = await caseService.CreateFromManpowerAsync(req);
        return Created($"/api/v1/hr/cases/{result.CaseId}", result);
    }

    [HttpGet("headcounts")]
    public async Task<IActionResult> GetHeadcounts()
    {
        var headcounts = await db.MockManpowerHeadcounts
            .OrderBy(h => h.DepartmentName)
            .Select(h => new
            {
                h.Id,
                h.DepartmentName,
                h.PositionTitle,
                h.ManpowerRequestNo,
                h.QuotaTotal,
                h.HeadcountFilled,
                VacantCount = Math.Max(0, h.QuotaTotal - h.HeadcountFilled),
                h.Status,
                h.UpdatedAt
            })
            .ToListAsync();

        return Ok(headcounts);
    }
}
