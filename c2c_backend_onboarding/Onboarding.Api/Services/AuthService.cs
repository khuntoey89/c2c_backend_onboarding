using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

public static class UserExtensions
{
    public static Actor ToActor(this User u) => new(u.Id, u.Name, u.Role, u.Department, u.OrgUnits, u.CaseId);
}

public class AuthService(OnboardingDb db, Cipher cipher, Clock clock, IOptions<DemoOptions> demo, IHttpContextAccessor http)
{
    public const string Cookie = "onboarding_session";
    const int MaxFailures = 5, CodeMinutes = 10, CodesPerHour = 5, CodeAttempts = 5;
    static readonly TimeSpan SessionLength = TimeSpan.FromHours(8);
    static readonly string DummyHash = Seeder.Hasher.HashPassword(new User(), Cipher.NewToken());

    public async Task Login(string email, string password)
    {
        var fail = new RuleException("อีเมลหรือรหัสผ่านไม่ถูกต้อง ถ้าผิดครบ 5 ครั้งต้องรอ 15 นาที", 401);
        email = email.Trim().ToLowerInvariant();
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Email == email);
        // ตรวจ hash เสมอเพื่อให้ใช้เวลาเท่ากัน ไม่ว่าอีเมลนี้มีบัญชีหรือไม่
        var ok = Seeder.Hasher.VerifyHashedPassword(user ?? new User(), user?.PasswordHash ?? DummyHash, password) != PasswordVerificationResult.Failed;
        if (user?.PasswordHash is null || user.LockedUntil > DateTime.UtcNow) throw fail;
        if (!ok)
        {
            await db.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(s => s
                .SetProperty(u => u.LockedUntil, u => u.FailedLogins + 1 >= MaxFailures ? DateTime.UtcNow.AddMinutes(15) : null)
                .SetProperty(u => u.FailedLogins, u => u.FailedLogins + 1 >= MaxFailures ? 0 : u.FailedLogins + 1));
            throw fail;
        }
        await db.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.FailedLogins, 0).SetProperty(u => u.LockedUntil, (DateTime?)null));
        await StartSession(user);
    }

    /// <summary>ไม่บอกผู้เรียกว่ามีบัญชีหรือไม่ เพื่อไม่ให้เดาได้ว่าใครกำลังจะเริ่มงาน</summary>
    public async Task RequestCode(string email)
    {
        email = email.Trim().ToLowerInvariant();
        if (await Hires().FirstOrDefaultAsync(u => u.Email == email) is { } user) await SendCode(user);
    }

    public async Task VerifyCode(string email, string code)
    {
        email = email.Trim().ToLowerInvariant();
        var user = await Hires().FirstOrDefaultAsync(u => u.Email == email);
        if (user is null || !await UseCode(user, code)) throw BadCode();
        await Accept(user.CaseId!);
        await StartSession(user);
    }

    public async Task<OnboardingCase> FindInvite(string token)
    {
        var hash = cipher.Hash(token);
        var invite = await db.Invitations.AsNoTracking().FirstOrDefaultAsync(i => i.TokenHash == hash && i.RevokedAt == null);
        var c = invite is null ? null : await db.Cases.Include(x => x.Employee).AsNoTracking().FirstOrDefaultAsync(x => x.Id == invite.CaseId);
        return c is null || !c.IsActive() ? throw new RuleException("ลิงก์นี้ใช้ไม่ได้ กรุณาติดต่อ HR", 404) : c;
    }
    public async Task RequestInviteCode(string token) => await SendCode(await InvitedUser(token));
    public async Task VerifyInviteCode(string token, string code)
    {
        var user = await InvitedUser(token);
        if (!await UseCode(user, code)) throw BadCode();
        await Accept(user.CaseId!);
        await StartSession(user);
    }

    public async Task Logout()
    {
        if (Current.Request.Cookies[Cookie] is { } token) { var hash = cipher.Hash(token); await db.Sessions.Where(s => s.TokenHash == hash).ExecuteDeleteAsync(); }
        Current.Response.Cookies.Delete(Cookie, Options(null));
    }

    public async Task StartSession(User user)
    {
        await Logout();
        await db.Sessions.Where(s => s.ExpiresAt < DateTime.UtcNow).ExecuteDeleteAsync();
        var token = Cipher.NewToken();
        db.Sessions.Add(new Session { TokenHash = cipher.Hash(token), UserId = user.Id, CreatedAt = DateTime.UtcNow, ExpiresAt = DateTime.UtcNow + SessionLength });
        await db.SaveChangesAsync();
        Current.Response.Cookies.Append(Cookie, token, Options(SessionLength));
    }

    HttpContext Current => http.HttpContext!;
    /// <summary>โหมดสาธิตเปิดผ่าน http://localhost จึงไม่บังคับ https</summary>
    CookieOptions Options(TimeSpan? age) => new() { HttpOnly = true, SameSite = SameSiteMode.Lax, Secure = !demo.Value.Enabled, Path = "/", MaxAge = age };
    static RuleException BadCode() => new("รหัสไม่ถูกต้องหรือหมดอายุ ตรวจอีเมลฉบับล่าสุด หรือขอรหัสใหม่", 401);

    IQueryable<User> Hires() => db.Users.AsNoTracking().Where(u => u.Role == RoleKind.Hire && db.Cases.Any(c => c.Id == u.CaseId && c.CancelledOn == null));

    async Task<User> InvitedUser(string token)
    {
        var c = await FindInvite(token);
        return await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.CaseId == c.Id) ?? throw new RuleException("HR ยังตรวจข้อมูลไม่เสร็จ ลิงก์จะใช้ได้หลังจากนั้น");
    }

    async Task SendCode(User user)
    {
        var hourAgo = DateTime.UtcNow.AddHours(-1);
        if (await db.LoginCodes.CountAsync(c => c.UserId == user.Id && c.CreatedAt > hourAgo) >= CodesPerHour) return;
        var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");
        var row = new LoginCode { UserId = user.Id, CreatedAt = DateTime.UtcNow, ExpiresAt = DateTime.UtcNow.AddMinutes(CodeMinutes) };
        row.CodeHash = cipher.Hash($"{row.Id}:{code}");
        db.LoginCodes.Add(row);
        Outbox.Add(db, $"otp:{row.Id}", user.Email, "รหัสเข้าระบบดูแลพนักงานใหม่", $"รหัสของคุณคือ {code}\n\nใช้ได้ภายใน {CodeMinutes} นาที ถ้าคุณไม่ได้ขอรหัสนี้ ไม่ต้องทำอะไร");
        await db.SaveChangesAsync();
    }

    /// <summary>ใช้ได้เฉพาะรหัสล่าสุด นับจำนวนครั้งในฐานข้อมูลก่อนเทียบ จึงยิงพร้อมกันหลายครั้งไม่ได้</summary>
    async Task<bool> UseCode(User user, string code)
    {
        var row = await db.LoginCodes.AsNoTracking().Where(c => c.UserId == user.Id).OrderByDescending(c => c.CreatedAt).FirstOrDefaultAsync();
        if (row is null || row.ExpiresAt < DateTime.UtcNow) return false;
        var open = db.LoginCodes.Where(c => c.Id == row.Id && c.UsedAt == null);
        if (await open.Where(c => c.Attempts < CodeAttempts).ExecuteUpdateAsync(s => s.SetProperty(c => c.Attempts, c => c.Attempts + 1)) == 0) return false;
        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(cipher.Hash($"{row.Id}:{code}")), Encoding.ASCII.GetBytes(row.CodeHash))) return false;
        return await open.ExecuteUpdateAsync(s => s.SetProperty(c => c.UsedAt, DateTime.UtcNow)) == 1;
    }

    async Task Accept(string caseId)
    {
        var today = await clock.Today();
        if (await db.Invitations.Where(i => i.CaseId == caseId && i.RevokedAt == null && i.AcceptedOn == null).ExecuteUpdateAsync(s => s.SetProperty(i => i.AcceptedOn, today)) == 0) return;
        db.Logs.Add(new AuditLog { CaseId = caseId, On = today, At = DateTime.UtcNow, By = "พนักงานใหม่", Text = "ยืนยันตัวตนผ่านลิงก์เชิญ" });
        await db.SaveChangesAsync();
    }
}
