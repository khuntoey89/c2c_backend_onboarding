using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

public class DemoOptions { public bool Enabled { get; set; } public string Password { get; set; } = ""; public string MailUrl { get; set; } = ""; }
public class AppOptions { public string WebUrl { get; set; } = "http://localhost:3001"; public string FilesPath { get; set; } = "/data/files"; public string ManpowerApiKey { get; set; } = ""; public string BootstrapHrEmail { get; set; } = ""; public string BootstrapHrPassword { get; set; } = ""; }

/// <summary>วันทำงานตามเวลาไทย ในโหมดสาธิตใช้วันที่จำลองที่เก็บใน settings</summary>
public class Clock(OnboardingDb db, Microsoft.Extensions.Options.IOptions<DemoOptions> demo)
{
    public const string DemoKey = "demo-today";
    DateOnly? today;

    public static DateTime NowInThailand => DateTime.UtcNow.AddHours(7);
    public async Task<DateOnly> Today()
    {
        if (today is { } known) return known;
        var stored = demo.Value.Enabled ? await db.Settings.Where(s => s.Key == DemoKey).Select(s => s.Value).FirstOrDefaultAsync() : null;
        today = stored is null ? DateOnly.FromDateTime(NowInThailand) : JsonSerializer.Deserialize<DateOnly>(stored);
        return today.Value;
    }
    public async Task SetDemoDate(DateOnly date)
    {
        if (!demo.Value.Enabled) throw new RuleException("ใช้ได้เฉพาะโหมดสาธิต", 404);
        var row = await db.Settings.FindAsync(DemoKey);
        if (row is null) db.Settings.Add(row = new Setting { Key = DemoKey });
        row.Value = JsonSerializer.Serialize(date);
        await db.SaveChangesAsync();
        today = date;
    }
}
