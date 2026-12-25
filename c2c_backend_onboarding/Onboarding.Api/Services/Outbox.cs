using System.Net.Mail;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

/// <summary>เขียนอีเมลลงคิวพร้อมกับข้อมูลที่เปลี่ยน ถ้าบันทึกไม่สำเร็จจะไม่มีอีเมลหลุดออกไป</summary>
public static class Outbox
{
    public static void Add(OnboardingDb db, string dedupeKey, string to, string subject, string body) =>
        db.Notifications.Add(new Notification { DedupeKey = dedupeKey, Recipient = to, Subject = subject, Body = body, CreatedAt = DateTime.UtcNow });

    public static void Invite(OnboardingDb db, OnboardingCase c, Invitation invite, string webUrl) => Add(db, $"invite:{invite.Id}", c.Employee.Email, "ยินดีต้อนรับสู่ศุภาลัย เริ่มเตรียมตัวได้ที่นี่",
        $"สวัสดีคุณ{c.Employee.Name}\n\nคุณจะเริ่มงานวันที่ {Dates.FormatLong(c.Employee.StartDate)} ในตำแหน่ง {c.Employee.Position}\nเปิดลิงก์นี้เพื่อยืนยันตัวตน กรอกข้อมูล และส่งเอกสาร\n\n{webUrl}/invite/{invite.Token}\n\nลิงก์นี้เป็นของคุณคนเดียว กรุณาอย่าส่งต่อ");
}

/// <summary>อีเมลสรุปวันละฉบับต่อคน ถ้าไม่มีเรื่องค้างจะไม่ส่ง</summary>
public class DigestService(OnboardingDb db, Clock clock, IOptions<AppOptions> app)
{
    public async Task Queue()
    {
        var today = await clock.Today();
        var prefix = $"digest:{today:yyyy-MM-dd}:";
        var marker = $"last-digest";
        var last = await db.Settings.FindAsync(marker);
        var value = $"\"{today:yyyy-MM-dd}\"";
        if (last?.Value == value) return;
        var sent = await db.Notifications.Where(n => n.DedupeKey.StartsWith(prefix)).Select(n => n.DedupeKey).ToListAsync();
        var cases = await db.FullCases.AsNoTracking().ToListAsync();
        foreach (var u in await db.Users.AsNoTracking().ToListAsync())
        {
            var lines = Notices.For(u.ToActor(), cases, today);
            if (lines.Count == 0 || sent.Contains(prefix + u.Email)) continue;
            Outbox.Add(db, prefix + u.Email, u.Email, $"วันนี้มี {lines.Count} เรื่องที่ต้องดู",
                $"สวัสดี {u.Name}\n\n{string.Join("\n", lines.Select(l => $"- {l.Text}\n  {app.Value.WebUrl}{l.Href}"))}");
        }
        if (last is null) db.Settings.Add(new Setting { Key = marker, Value = value }); else last.Value = value;
        await db.SaveChangesAsync();
    }
}

/// <summary>ส่งอีเมลจากคิว และสร้างอีเมลสรุปหลัง 08:00 ของแต่ละวัน</summary>
public class MailWorker(IServiceScopeFactory scopes, IConfiguration config, IOptions<DemoOptions> demo, ILogger<MailWorker> log) : BackgroundService
{
    const int MaxAttempts = 5;

    protected override async Task ExecuteAsync(CancellationToken stop)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(2));
        while (await timer.WaitForNextTickAsync(stop))
        {
            try { await Tick(stop); }
            catch (Exception e) when (e is not OperationCanceledException) { log.LogError(e, "งานเบื้องหลังรอบนี้ไม่สำเร็จ จะลองใหม่"); }
        }
    }

    async Task Tick(CancellationToken stop)
    {
        await using var scope = scopes.CreateAsyncScope();
        if (demo.Value.Enabled || Clock.NowInThailand.Hour >= 8) await scope.ServiceProvider.GetRequiredService<DigestService>().Queue();
        var db = scope.ServiceProvider.GetRequiredService<OnboardingDb>();
        db.ChangeTracker.Clear();
        var retryBefore = DateTime.UtcNow.AddMinutes(-1);
        var due = await db.Notifications.Where(n => n.SentAt == null && n.Attempts < MaxAttempts && (n.Attempts == 0 || n.CreatedAt < retryBefore)).OrderBy(n => n.CreatedAt).Take(50).ToListAsync(stop);
        if (due.Count == 0) return;
        using var smtp = new SmtpClient(config["Smtp:Host"], config.GetValue("Smtp:Port", 25)) { EnableSsl = config.GetValue("Smtp:Tls", false) };
        if (config["Smtp:User"] is { Length: > 0 } user) smtp.Credentials = new System.Net.NetworkCredential(user, config["Smtp:Password"]);
        foreach (var n in due)
        {
            n.Attempts++;
            try
            {
                using var mail = new MailMessage(config["Smtp:From"] ?? "onboarding@example.com", n.Recipient, n.Subject, n.Body);
                await smtp.SendMailAsync(mail, stop);
                n.SentAt = DateTime.UtcNow;
                n.Body = "";
                n.Error = null;
            }
            catch (Exception e) when (e is SmtpException or FormatException) { n.Error = e.Message; log.LogWarning("ส่งอีเมล {Id} ไม่สำเร็จ: {Error}", n.Id, e.Message); }
            await db.SaveChangesAsync(stop);
        }
    }
}
