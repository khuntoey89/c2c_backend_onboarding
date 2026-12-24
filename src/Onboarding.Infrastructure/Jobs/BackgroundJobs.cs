using System.Net.Http.Json;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Services;
using Onboarding.Domain.Enums;
using Onboarding.Infrastructure.Persistence;

namespace Onboarding.Infrastructure.Jobs;

/// <summary>Every minute (and right after something is queued): send pending emails, up to 3 attempts each.</summary>
public class OutboxSender(IServiceScopeFactory scopes, OutboxSignal signal, ILogger<OutboxSender> logger) : BackgroundService
{
    public const int MaxAttempts = 3;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await SendBatchAsync(stoppingToken); }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogWarning(ex, "Outbox batch failed"); }

            try { await signal.WaitAsync(TimeSpan.FromMinutes(1), stoppingToken); }
            catch (OperationCanceledException) { break; }
        }
    }

    public async Task<int> SendBatchAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
        var sender = scope.ServiceProvider.GetRequiredService<IEmailSender>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();

        var now = clock.Now;
        var batch = await db.Notifications
            .Where(n => n.Status == NotificationStatus.PENDING && n.Attempts < MaxAttempts && (n.NextAttemptAt == null || n.NextAttemptAt <= now))
            .OrderBy(n => n.CreatedAt).Take(50).ToListAsync(ct);

        foreach (var n in batch)
        {
            try
            {
                await sender.SendAsync(n.RecipientEmail, n.RecipientName, n.Subject, n.BodyHtml, ct);
                n.Status = NotificationStatus.SENT;
                n.SentAt = clock.Now;
                n.Error = null;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                n.Attempts++;
                n.Error = ex.Message.Length > 500 ? ex.Message[..500] : ex.Message;
                n.NextAttemptAt = clock.Now.AddMinutes(n.Attempts * 2);
                if (n.Attempts >= MaxAttempts) n.Status = NotificationStatus.FAILED;
                logger.LogWarning("Email {Type} to {Email} failed (attempt {Attempt}): {Error}", n.Type, n.RecipientEmail, n.Attempts, n.Error);
            }
            await db.SaveChangesAsync(ct);
        }
        return batch.Count;
    }
}

/// <summary>
/// Runs the daily jobs on Bangkok time: 00:05 status transitions (+ retention), 08:00 reminders and digests.
/// It also catches up on start-up. Jobs are idempotent, so a re-run never duplicates work or emails.
/// </summary>
public class DailyScheduler(IServiceScopeFactory scopes, IClock clock, ILogger<DailyScheduler> logger) : BackgroundService
{
    private DateOnly? _lastMidnightRun;
    private DateOnly? _lastMorningRun;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        await RunAsync("startup catch-up", (jobs, ct) => jobs.AdvanceCasesAsync(ct), stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            var now = clock.Now;
            var today = DateOnly.FromDateTime(now.DateTime);
            var time = TimeOnly.FromDateTime(now.DateTime);

            if (time >= new TimeOnly(0, 5) && _lastMidnightRun != today)
            {
                _lastMidnightRun = today;
                await RunAsync("00:05 advance cases", (jobs, ct) => jobs.AdvanceCasesAsync(ct), stoppingToken);
                await RunAsync("00:05 retention", (jobs, ct) => jobs.RetentionAsync(ct), stoppingToken);
            }

            if (time >= new TimeOnly(8, 0) && _lastMorningRun != today)
            {
                _lastMorningRun = today;
                await RunAsync("08:00 countdown", (jobs, ct) => jobs.CountdownAsync(ct), stoppingToken);
                await RunAsync("08:00 day-1 at risk", (jobs, ct) => jobs.Day1AtRiskAsync(ct), stoppingToken);
                await RunAsync("08:00 digest", (jobs, ct) => jobs.DailyDigestAsync(ct), stoppingToken);
                await RunAsync("08:00 hr overdue", (jobs, ct) => jobs.HrOverdueAsync(ct), stoppingToken);
                await RunAsync("08:00 probation reminder", (jobs, ct) => jobs.ProbationReminderAsync(ct), stoppingToken);
            }
        }
    }

    private async Task RunAsync(string name, Func<JobsService, CancellationToken, Task<JobRunResult>> job, CancellationToken ct)
    {
        try
        {
            using var scope = scopes.CreateScope();
            var result = await job(scope.ServiceProvider.GetRequiredService<JobsService>(), ct);
            logger.LogInformation("Job {Name}: {Affected} affected", name, result.Affected);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Job {Name} failed", name);
        }
    }
}

/// <summary>
/// Delivers outbound events (hire.probation_passed) to Manpower with backoff 1, 5, 30 minutes.
/// Without a configured endpoint they stay visible in the simulator as NO_ENDPOINT.
/// </summary>
public class OutboundEventDispatcher(IServiceScopeFactory scopes, IHttpClientFactory http, IConfiguration config, ILogger<OutboundEventDispatcher> logger) : BackgroundService
{
    private static readonly int[] BackoffMinutes = [1, 5, 30];

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(20));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try { await DispatchAsync(stoppingToken); }
            catch (Exception ex) when (ex is not OperationCanceledException) { logger.LogWarning(ex, "Outbound dispatch failed"); }
        }
    }

    private async Task DispatchAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IClock>();
        var url = config["Integration:ManpowerCallbackUrl"];
        var now = clock.Now;

        var pending = await db.IntegrationEvents
            .Where(e => e.Direction == EventDirection.OUTBOUND && e.Result == "PENDING" && (e.NextAttemptAt == null || e.NextAttemptAt <= now))
            .Take(20).ToListAsync(ct);

        foreach (var evt in pending)
        {
            if (string.IsNullOrWhiteSpace(url))
            {
                evt.Result = "NO_ENDPOINT";
                evt.ProcessedAt = now;
                continue;
            }
            try
            {
                var client = http.CreateClient("manpower");
                using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = new StringContent(evt.PayloadJson, Encoding.UTF8, "application/json") };
                request.Headers.Add("X-Api-Key", config["Integration:ManpowerOutboundApiKey"] ?? string.Empty);
                var response = await client.SendAsync(request, ct);
                response.EnsureSuccessStatusCode();
                evt.Result = "DELIVERED";
                evt.ProcessedAt = clock.Now;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                evt.Attempts++;
                evt.Error = ex.Message;
                if (evt.Attempts > BackoffMinutes.Length) evt.Result = "FAILED";
                else evt.NextAttemptAt = clock.Now.AddMinutes(BackoffMinutes[evt.Attempts - 1]);
            }
        }
        await db.SaveChangesAsync(ct);
    }
}
