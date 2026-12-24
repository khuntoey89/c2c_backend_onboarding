using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using Onboarding.Application.Abstractions;

namespace Onboarding.Api.Auth;

public class AuthOptions
{
    public const string Section = "Auth";
    /// <summary>HS256 key for session tokens (from env / secret store, at least 32 chars).</summary>
    public string JwtSigningKey { get; set; } = string.Empty;
    public string Issuer { get; set; } = "c2c-onboarding";
    public int StaffSessionHours { get; set; } = 12;
    /// <summary>Demo login picker for seeded staff. Must be false in production (use Authentik SSO).</summary>
    public bool DevLoginEnabled { get; set; }
    public bool SecureCookies { get; set; }
    public AuthentikOptions Authentik { get; set; } = new();
}

public class AuthentikOptions
{
    public string? Authority { get; set; }
    public string? ClientId { get; set; }
    public string? ClientSecret { get; set; }
    public bool Enabled => !string.IsNullOrWhiteSpace(Authority) && !string.IsNullOrWhiteSpace(ClientId);
}

public static class Claims
{
    public const string Kind = "kind";
    public const string CaseId = "case_id";
    public const string EmployeeId = "employee_id";
    public const string CookieName = "onb_session";
}

public class TokenService(Microsoft.Extensions.Options.IOptions<AuthOptions> options, IClock clock)
{
    private readonly AuthOptions _opt = options.Value;

    public static SymmetricSecurityKey Key(string secret) => new(Encoding.UTF8.GetBytes(secret));

    public (string Token, DateTimeOffset Expires) IssueStaff(string employeeId, string name, string email) =>
        Issue([new(Claims.Kind, "staff"), new(Claims.EmployeeId, employeeId), new(ClaimTypes.Name, name), new(ClaimTypes.Email, email)],
            clock.Now.AddHours(_opt.StaffSessionHours));

    public (string Token, DateTimeOffset Expires) IssueNewHire(Guid caseId, string employeeId, string name, string? email, int days) =>
        Issue([new(Claims.Kind, "newhire"), new(Claims.CaseId, caseId.ToString()), new(Claims.EmployeeId, employeeId), new(ClaimTypes.Name, name), new(ClaimTypes.Email, email ?? string.Empty)],
            clock.Now.AddDays(days));

    private (string, DateTimeOffset) Issue(List<Claim> claims, DateTimeOffset expires)
    {
        claims.Add(new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()));
        var token = new JwtSecurityToken(_opt.Issuer, _opt.Issuer, claims, DateTime.UtcNow, expires.UtcDateTime,
            new SigningCredentials(Key(_opt.JwtSigningKey), SecurityAlgorithms.HmacSha256));
        return (new JwtSecurityTokenHandler().WriteToken(token), expires);
    }
}

/// <summary>Who is calling, read from the validated session token. No token → anonymous; background work → system.</summary>
public class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public const string IntegrationItemKey = "integration-caller";
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public UserKind Kind
    {
        get
        {
            var ctx = accessor.HttpContext;
            if (ctx is null) return UserKind.System;
            if (ctx.Items.ContainsKey(IntegrationItemKey)) return UserKind.Integration;
            return Principal?.FindFirstValue(Claims.Kind) switch
            {
                "staff" => UserKind.Staff,
                "newhire" => UserKind.NewHire,
                _ => UserKind.Anonymous,
            };
        }
    }

    public string? EmployeeId => Principal?.FindFirstValue(Claims.EmployeeId);
    public string? Email => Principal?.FindFirstValue(ClaimTypes.Email);
    public string? Name => Principal?.FindFirstValue(ClaimTypes.Name);
    public Guid? CaseId => Guid.TryParse(Principal?.FindFirstValue(Claims.CaseId), out var id) ? id : null;

    public string Actor => Kind switch
    {
        UserKind.System => "ระบบ",
        UserKind.Integration => "Manpower",
        UserKind.NewHire => $"{Name} (พนักงานใหม่)",
        UserKind.Staff => Name ?? EmployeeId ?? "staff",
        _ => "anonymous",
    };
}
