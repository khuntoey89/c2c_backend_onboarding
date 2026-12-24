using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Application.Services;

/// <summary>
/// Passwordless sign-in for new hires (they have no company account before day 1):
/// single use, expires in 15 minutes, only the SHA-256 hash is stored, max 5 requests per hour per email.
/// </summary>
public class MagicLinkService(IAppDbContext db, IClock clock, IOptions<MagicLinkOptions> options, IOptions<OnboardingOptions> onboarding, NotificationService notifications)
{
    private readonly MagicLinkOptions _opt = options.Value;
    public int TokenMinutes => _opt.TokenMinutes;
    public int SessionDays => _opt.SessionDays;

    public static string Hash(string token) =>
        Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static string NewToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    /// <summary>Creates a token row (hash only) and returns the raw token to put in the email link.</summary>
    public Task<string> IssueAsync(OnboardingCase c, CancellationToken ct = default)
    {
        var token = NewToken();
        db.MagicLinkTokens.Add(new MagicLinkToken
        {
            CaseId = c.Id,
            Email = (c.Email ?? string.Empty).ToLowerInvariant(),
            TokenHash = Hash(token),
            ExpiresAt = clock.Now.AddMinutes(_opt.TokenMinutes),
        });
        return Task.FromResult(token);
    }

    /// <summary>Always completes the same way whether or not the email exists (no account enumeration).</summary>
    public async Task RequestAsync(string email, CancellationToken ct = default)
    {
        var normalized = email.Trim().ToLowerInvariant();
        if (normalized.Length == 0) return;

        var oneHourAgo = clock.Now.AddHours(-1);
        var recent = await db.MagicLinkTokens.CountAsync(t => t.Email == normalized && t.CreatedAt >= oneHourAgo, ct);
        if (recent >= _opt.MaxRequestsPerHour) return;

        var c = await db.Cases
            .Where(x => x.Email != null && x.Email.ToLower() == normalized && x.Status != CaseStatus.CANCELLED && x.PersonalDataPurgedAt == null)
            .OrderByDescending(x => x.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (c is null) return;

        var token = await IssueAsync(c, ct);
        var url = $"{onboarding.Value.WebBaseUrl.TrimEnd('/')}/portal/verify?token={Uri.EscapeDataString(token)}";
        await notifications.QueueAsync(c.Email, c.FullNameTh, "MAGIC_LINK", EmailTemplates.MagicLink(c.FirstNameTh, url, _opt.TokenMinutes),
            $"magic:{Hash(token)}", c.Id, ct: ct);
        await db.SaveChangesAsync(ct);
        notifications.Flush();
    }

    /// <summary>Exchanges a token for the case it belongs to. Returns null when unknown, used or expired.</summary>
    public async Task<OnboardingCase?> VerifyAsync(string token, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(token)) return null;
        var hash = Hash(token.Trim());
        var row = await db.MagicLinkTokens.FirstOrDefaultAsync(t => t.TokenHash == hash, ct);
        if (row is null || row.UsedAt is not null || row.ExpiresAt < clock.Now) return null;

        var c = await db.Cases.FirstOrDefaultAsync(x => x.Id == row.CaseId, ct);
        if (c is null || c.Status == CaseStatus.CANCELLED) return null;

        // Single use, safe under concurrent clicks: only one request can flip used_at from null.
        var now = clock.Now;
        var updated = await db.MagicLinkTokens
            .Where(t => t.Id == row.Id && t.UsedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.UsedAt, now), ct);
        return updated == 1 ? c : null;
    }
}
