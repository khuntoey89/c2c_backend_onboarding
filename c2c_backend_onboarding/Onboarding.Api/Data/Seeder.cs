using System.Text.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Domain;
using Onboarding.Api.Services;

namespace Onboarding.Api.Data;

public class Seeder(OnboardingDb db, Cipher cipher, IOptions<DemoOptions> demo, IOptions<AppOptions> app, FileStorage files)
{
    public static readonly Lazy<SeedFile> File = new(() =>
        JsonSerializer.Deserialize<SeedFile>(System.IO.File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "seed.json")), JsonDefaults.Lenient)!);
    public static readonly PasswordHasher<User> Hasher = new();

    /// <summary>ฐานข้อมูลว่าง: ใส่แม่แบบ บทเรียน และนโยบายเริ่มต้นเสมอ ส่วนพนักงานและบัญชีสมมติใส่เฉพาะโหมดสาธิต</summary>
    public async Task Run()
    {
        if (await db.Settings.AnyAsync()) return;
        var seed = File.Value;
        db.Templates.AddRange(seed.Templates.Select((t, i) => { var x = CaseFactory.From(t); x.CreatedAt = DateTime.UtcNow.AddMilliseconds(i); return x; }));
        db.Courses.AddRange(seed.Courses.Select((c, i) => new Course { Id = c.Id, Title = c.Title, Category = c.Category, Minutes = c.Minutes, VideoUrl = c.VideoUrl, OrgUnits = c.OrgUnits, Content = c.Content, Quiz = c.Quiz, Position = i }));
        db.Policies.AddRange(seed.Policies.Select(p => new Policy { Id = p.Id, Version = p.Version, Title = p.Title, Body = p.Body, PublishedOn = p.PublishedOn }));
        db.Settings.Add(new Setting { Key = "contact", Value = JsonSerializer.Serialize(seed.Settings, JsonDefaults.Options) });
        db.Settings.Add(new Setting { Key = Directory.Key, Value = JsonSerializer.Serialize(seed.Directory, JsonDefaults.Options) });

        if (demo.Value.Enabled)
        {
            db.Settings.Add(new Setting { Key = Clock.DemoKey, Value = JsonSerializer.Serialize(seed.Today) });
            foreach (var s in seed.Staff)
                AddUser(new User { Email = s.Email, Name = s.Name, Role = s.Role.Kind, Department = s.Role.Department, OrgUnits = s.Role.OrgUnits ?? [] }, demo.Value.Password);
            await db.SaveChangesAsync();
            foreach (var c in seed.Cases.Select(d => CaseFactory.From(d, cipher)))
            {
                db.Cases.Add(c);
                if (c.ReviewedOn is null) continue;
                db.Users.Add(new User { Email = c.Employee.Email, Name = c.Employee.Name, Role = RoleKind.Hire, CaseId = c.Id });
                if (c.Invite is { AcceptedOn: null } invite) Outbox.Invite(db, c, invite, app.Value.WebUrl);
            }
        }
        else if (app.Value.BootstrapHrEmail.Length > 0)
        {
            AddUser(new User { Email = app.Value.BootstrapHrEmail.Trim().ToLowerInvariant(), Name = "HR", Role = RoleKind.Hr }, app.Value.BootstrapHrPassword);
        }
        await db.SaveChangesAsync();
    }

    /// <summary>ล้างทุกอย่างแล้วใส่ข้อมูลเดโมใหม่ เรียกได้จากโหมดสาธิตเท่านั้น</summary>
    public async Task Reset()
    {
        if (!demo.Value.Enabled) throw new RuleException("ใช้ได้เฉพาะโหมดสาธิต", 404);
        var tables = string.Join(", ", db.Model.GetEntityTypes().Select(t => $"\"{t.GetTableName()}\"").Distinct());
        db.ChangeTracker.Clear();
        await using var tx = await db.Database.BeginTransactionAsync();
#pragma warning disable EF1002 // ชื่อตารางมาจาก model ไม่ใช่ข้อมูลผู้ใช้
        await db.Database.ExecuteSqlRawAsync($"truncate {tables} restart identity cascade");
#pragma warning restore EF1002
        await Run();
        await tx.CommitAsync();
        files.Clear();
    }

    void AddUser(User user, string password)
    {
        if (password.Length < 12) throw new InvalidOperationException("รหัสผ่านเริ่มต้นใน .env ต้องยาวอย่างน้อย 12 ตัว");
        user.PasswordHash = Hasher.HashPassword(user, password);
        db.Users.Add(user);
    }
}
