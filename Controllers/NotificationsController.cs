using c2c_backend_onboarding.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Controllers;

[ApiController]
[Route("api/v1/notifications")]
public class NotificationsController(OnboardingDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetNotifications([FromQuery] string? role, [FromQuery] Guid? caseId)
    {
        var query = db.OnboardingNotifications.AsQueryable();

        if (!string.IsNullOrWhiteSpace(role))
        {
            var normalized = role.ToUpperInvariant();
            query = query.Where(n => n.TargetRole == normalized);
        }

        if (caseId.HasValue)
        {
            query = query.Where(n => n.CaseId == caseId.Value);
        }

        var items = await query
            .OrderByDescending(n => n.CreatedAt)
            .Take(50)
            .ToListAsync();

        return Ok(items);
    }

    [HttpPatch("{id:guid}/read")]
    public async Task<IActionResult> MarkAsRead(Guid id)
    {
        var item = await db.OnboardingNotifications.FindAsync(id);
        if (item is null) return NotFound();

        item.IsRead = true;
        await db.SaveChangesAsync();
        return Ok(new { item.Id, item.IsRead });
    }
}
