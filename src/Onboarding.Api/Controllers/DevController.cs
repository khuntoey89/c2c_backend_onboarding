using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Services;
using Onboarding.Domain.Enums;
using Onboarding.Infrastructure;
using Onboarding.Infrastructure.Jobs;

namespace Onboarding.Api.Controllers;

public record ClockRequest(int OffsetDays);

/// <summary>
/// Development tools for testing and recording the demo: simulate Manpower, run scheduled jobs now, move the clock.
/// Disabled in production (Features__DevTools=false → 404).
/// </summary>
[ApiController]
[Authorize]
[Route("api/dev")]
public class DevController(IConfiguration config, AccessPolicy access, ManpowerSimulator simulator, JobsService jobs, OutboxSender outbox, IAppDbContext db, IClock clock) : ControllerBase
{
    private bool Enabled => config.GetValue<bool>("Features:DevTools");

    [HttpGet("simulate-manpower/scenarios")]
    public IActionResult Scenarios() => Enabled ? Ok(ManpowerSimulator.Scenarios) : NotFound();

    /// <summary>Send a sample Manpower event (HR, dev only).</summary>
    [HttpPost("simulate-manpower")]
    public async Task<IActionResult> Simulate(SimulateRequest req, CancellationToken ct)
    {
        if (!Enabled) return NotFound();
        var result = await simulator.SendAsync(req, ct);
        return result.Result.Outcome == Application.Dtos.EventOutcome.Conflict
            ? Problem(statusCode: 409, title: result.Result.Message)
            : Ok(result);
    }

    [HttpGet("integration-events")]
    public async Task<IActionResult> Events(CancellationToken ct)
    {
        if (!Enabled) return NotFound();
        await access.RequireHrAsync(ct);
        var rows = await db.IntegrationEvents.AsNoTracking().OrderByDescending(e => e.ReceivedAt).Take(50)
            .Select(e => new { e.EventId, e.Direction, e.EventType, e.OccurredAt, e.ReceivedAt, e.Result, e.CaseId, e.PayloadJson }).ToListAsync(ct);
        return Ok(rows);
    }

    [HttpPost("run-jobs")]
    public async Task<IActionResult> RunJobs(CancellationToken ct)
    {
        if (!Enabled) return NotFound();
        await access.RequireHrAsync(ct);
        var results = await jobs.RunDailyAsync(ct);
        await outbox.SendBatchAsync(ct);
        return Ok(results);
    }

    [HttpGet("clock")]
    public IActionResult GetClock() => Enabled ? Ok(new { now = clock.Now, today = clock.Today, offsetDays = BangkokClock.OffsetDays }) : NotFound();

    /// <summary>Move business time forward/back for the demo (e.g. to the start date), then run jobs.</summary>
    [HttpPost("clock")]
    public async Task<IActionResult> SetClock(ClockRequest req, CancellationToken ct)
    {
        if (!Enabled) return NotFound();
        await access.RequireHrAsync(ct);
        BangkokClock.OffsetDays = Math.Clamp(req.OffsetDays, -30, 200);
        return Ok(new { now = clock.Now, today = clock.Today, offsetDays = BangkokClock.OffsetDays });
    }

    [HttpGet("notifications")]
    public async Task<IActionResult> Notifications(CancellationToken ct)
    {
        if (!Enabled) return NotFound();
        await access.RequireHrAsync(ct);
        return Ok(await db.Notifications.AsNoTracking().OrderByDescending(n => n.CreatedAt).Take(50)
            .Select(n => new { n.Id, n.Type, n.RecipientEmail, n.Subject, n.Status, n.Attempts, n.SentAt, n.Error }).ToListAsync(ct));
    }
}
