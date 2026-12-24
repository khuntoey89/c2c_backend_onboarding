using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Auth;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Application.Services;
using Onboarding.Infrastructure.Persistence;

namespace Onboarding.Api.Controllers;

public record MagicLinkRequest(string Email);
public record VerifyRequest(string Token);
public record DevLoginRequest(string EmployeeId);

[ApiController]
[Route("api")]
public class AuthController(
    AccessPolicy access,
    ICurrentUser user,
    MagicLinkService magicLinks,
    TokenService tokens,
    IAppDbContext db,
    IOptions<AuthOptions> authOptions,
    IOptions<OnboardingOptions> onboarding) : ControllerBase
{
    private AuthOptions Opt => authOptions.Value;

    /// <summary>Who am I and which roles do I have (computed from team membership and case links).</summary>
    [HttpGet("me")]
    public async Task<ActionResult<MeDto>> Me(CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        if (ctx.Kind == UserKind.Anonymous) return Unauthorized();

        var roles = new List<string>();
        if (ctx.IsNewHire) roles.Add("NEW_HIRE");
        if (ctx.IsHr) roles.Add("HR");
        if (ctx.IsStaff && ctx.EmployeeId is { } emp)
        {
            if (await db.Cases.AnyAsync(c => c.SupervisorEmployeeId == emp, ct)) roles.Add("SUPERVISOR");
            if (await db.Cases.AnyAsync(c => c.BuddyEmployeeId == emp, ct)) roles.Add("BUDDY");
            if (ctx.Teams.Any(t => t != Domain.Enums.Team.HR)) roles.Add("TEAM_MEMBER");
            if (roles.Count == 0) roles.Add("STAFF");
        }
        return new MeDto(ctx.IsNewHire ? "newhire" : "staff", ctx.EmployeeId, user.Name, user.Email, roles, ctx.Teams.ToList(), ctx.CaseId);
    }

    /// <summary>Ask for a sign-in link by email. Always answers the same way (no account enumeration). 5 per hour per email.</summary>
    [HttpPost("auth/magic-link")]
    [EnableRateLimiting("magic-link")]
    public async Task<IActionResult> RequestMagicLink(MagicLinkRequest req, CancellationToken ct)
    {
        if (!string.IsNullOrWhiteSpace(req.Email) && req.Email.Length <= 200) await magicLinks.RequestAsync(req.Email, ct);
        return Accepted(new { message = "ถ้าอีเมลนี้อยู่ในระบบ เราได้ส่งลิงก์เข้าสู่ระบบไปแล้ว ลิงก์ใช้ได้ 15 นาที" });
    }

    /// <summary>Exchange a one-time token for a 7-day session (httpOnly cookie).</summary>
    [HttpPost("auth/magic-link/verify")]
    [EnableRateLimiting("magic-link")]
    public async Task<IActionResult> Verify(VerifyRequest req, CancellationToken ct)
    {
        var c = await magicLinks.VerifyAsync(req.Token, ct);
        if (c is null) return Problem(statusCode: 401, title: "ลิงก์ไม่ถูกต้อง ใช้ไปแล้ว หรือหมดอายุ กรุณาขอลิงก์ใหม่");
        var (token, expires) = tokens.IssueNewHire(c.Id, c.EmployeeId, c.FullNameTh, c.Email, magicLinks.SessionDays);
        SetCookie(token, expires);
        return Ok(new { kind = "newhire", caseId = c.Id, expiresAt = expires });
    }

    [HttpPost("auth/logout")]
    public IActionResult Logout()
    {
        Response.Cookies.Delete(Claims.CookieName, new CookieOptions { Path = "/" });
        return NoContent();
    }

    [HttpGet("auth/config")]
    public IActionResult Config() => Ok(new { devLogin = Opt.DevLoginEnabled, sso = Opt.Authentik.Enabled });

    /// <summary>Demo-only persona list (disabled in production).</summary>
    [HttpGet("auth/dev-personas")]
    public IActionResult DevPersonas()
    {
        if (!Opt.DevLoginEnabled) return NotFound();
        return Ok(SeedData.Personas.Select(p => new { p.EmployeeId, p.Name, p.Nickname, p.Position, teams = p.Teams.Select(t => t.ToString()) }));
    }

    [HttpPost("auth/dev-login")]
    public async Task<IActionResult> DevLogin(DevLoginRequest req, CancellationToken ct)
    {
        if (!Opt.DevLoginEnabled) return NotFound();
        var person = await db.StaffDirectory.FirstOrDefaultAsync(d => d.EmployeeId == req.EmployeeId, ct);
        if (person is null) return Problem(statusCode: 400, title: "ไม่พบพนักงาน");
        var (token, expires) = tokens.IssueStaff(person.EmployeeId, person.DisplayName, person.Email);
        SetCookie(token, expires);
        return Ok(new { kind = "staff", person.EmployeeId, expiresAt = expires });
    }

    /// <summary>Staff sign-in through Authentik (OIDC). Configure Auth__Authentik__Authority / ClientId / ClientSecret.</summary>
    [HttpGet("auth/sso/login")]
    public IActionResult SsoLogin()
    {
        if (!Opt.Authentik.Enabled) return NotFound();
        return Challenge(new AuthenticationProperties { RedirectUri = "/api/auth/sso/complete" }, "authentik");
    }

    [HttpGet("auth/sso/complete")]
    public async Task<IActionResult> SsoComplete(CancellationToken ct)
    {
        if (!Opt.Authentik.Enabled) return NotFound();
        var result = await HttpContext.AuthenticateAsync("external");
        var email = result.Principal?.FindFirstValue(ClaimTypes.Email) ?? result.Principal?.FindFirstValue("email");
        var web = onboarding.Value.WebBaseUrl.TrimEnd('/');
        if (email is null) return Redirect($"{web}/login?error=sso");

        var person = await db.StaffDirectory.FirstOrDefaultAsync(d => d.Email.ToLower() == email.ToLower(), ct);
        await HttpContext.SignOutAsync("external");
        if (person is null) return Redirect($"{web}/login?error=unknown_user");

        var (token, expires) = tokens.IssueStaff(person.EmployeeId, person.DisplayName, person.Email);
        SetCookie(token, expires);
        return Redirect($"{web}/");
    }

    private void SetCookie(string token, DateTimeOffset expires) =>
        Response.Cookies.Append(Claims.CookieName, token, new CookieOptions
        {
            HttpOnly = true,
            Secure = Opt.SecureCookies,
            SameSite = SameSiteMode.Lax,
            Expires = expires,
            Path = "/",
        });
}
