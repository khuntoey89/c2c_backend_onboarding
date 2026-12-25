using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Data;
using Onboarding.Api.Services;

namespace Onboarding.Api.Auth;

/// <summary>อ่าน session จาก cookie แล้วค้นบัญชีทุกครั้ง การออกจากระบบและการเปลี่ยนสิทธิ์จึงมีผลทันที</summary>
public class SessionHandler(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder, OnboardingDb db, Cipher cipher)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    public const string SchemeName = "Session";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if (Request.Cookies[AuthService.Cookie] is not { Length: > 0 } token) return AuthenticateResult.NoResult();
        var hash = cipher.Hash(token);
        var user = await db.Sessions.AsNoTracking().Where(s => s.TokenHash == hash && s.ExpiresAt > DateTime.UtcNow).Select(s => s.User).FirstOrDefaultAsync();
        if (user is null) return AuthenticateResult.Fail("session หมดอายุ");
        Context.Items[typeof(Domain.Actor)] = user.ToActor();
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, user.Id.ToString())], SchemeName);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = 401;
        return Response.WriteAsJsonAsync(new { message = "กรุณาเข้าสู่ระบบอีกครั้ง" });
    }
}
