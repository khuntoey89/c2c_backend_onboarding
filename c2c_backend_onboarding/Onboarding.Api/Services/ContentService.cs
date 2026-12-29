using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

public static class SettingExtensions
{
    public static async Task<T> Setting<T>(this OnboardingDb db, string key) =>
        JsonSerializer.Deserialize<T>(await db.Settings.Where(s => s.Key == key).Select(s => s.Value).FirstAsync(), JsonDefaults.Options)!;
    public static async Task<List<Policy>> LatestPolicies(this OnboardingDb db) =>
        (await db.Policies.AsNoTracking().ToListAsync()).GroupBy(p => p.Id).Select(g => g.MaxBy(p => p.Version)!).OrderBy(p => p.Id).ToList();
}

public record OrgUnitView(string Name, int Quota, int Filled, List<string> Buddies);
public record RoleView(RoleKind Kind, string Name, string? CaseId = null, Department? Department = null, IReadOnlyList<string>? OrgUnits = null);
public record Workspace(DateOnly Today, RoleView Role, List<CaseDto> Cases, List<TemplateDto> Templates, List<CourseDto> Courses, List<PolicyDto> Policies, SettingsDto Settings, List<OrgUnitView> OrgUnits);

/// <summary>เนื้อหากลางที่ HR ดูแล และข้อมูลทั้งหมดที่บทบาทปัจจุบันเห็นได้</summary>
public class ContentService(OnboardingDb db, Actor me, Clock clock)
{
    /// <summary>หน้าเว็บโหลดครั้งเดียว ทุกส่วนจึงเป็นข้อมูล ณ เวลาเดียวกัน</summary>
    public async Task<Workspace> Load()
    {
        var query = db.FullCases.AsNoTracking();
        if (me.Role == RoleKind.Hr) query = query.Include(c => c.Logs);
        if (me.Role == RoleKind.Hire) query = query.Where(c => c.Id == me.CaseId);
        var cases = (await query.ToListAsync()).Select(c => Visibility.View(me, c)).OfType<CaseDto>().OrderBy(c => c.ManpowerId).ToList();
        var courses = await db.Courses.AsNoTracking().OrderBy(c => c.Position).ToListAsync();
        var templates = me.Role == RoleKind.Hr ? await db.Templates.AsNoTracking().Include(t => t.Items).OrderBy(t => t.CreatedAt).ToListAsync() : [];
        var directory = await db.Setting<Data.Directory>(Data.Directory.Key);
        var passed = await db.Cases.Where(c => c.Result == ProbationResult.Passed).GroupBy(c => c.Employee.OrgUnit).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(g => g.Key, g => g.Count);
        return new Workspace(await clock.Today(), new RoleView(me.Role, me.Name, me.CaseId, me.Department, me.Role == RoleKind.Manager ? me.OrgUnits : null), cases,
            templates.Select(TemplateDto.From).ToList(),
            // เฉลยส่งให้เฉพาะ HR ซึ่งเป็นคนแก้แบบทดสอบ
            courses.Select(c => new CourseDto(c.Id, c.Title, c.Category, c.Minutes, c.OrgUnits, c.Content, me.Role == RoleKind.Hr ? c.Quiz : c.Quiz.Select(q => q with { Answer = null }).ToList(), c.VideoUrl, c.Revision, c.ArchivedOn is not null)).ToList(),
            (await db.LatestPolicies()).Select(p => new PolicyDto(p.Id, p.Title, p.Body, p.Version, p.PublishedOn)).ToList(),
            await db.Setting<SettingsDto>("contact"),
            // อัตรากำลังและรายชื่อ Buddy ใช้เฉพาะ HR กับหัวหน้า
            me.Role is not (RoleKind.Hr or RoleKind.Manager) ? [] : directory.OrgUnits.Select(u => new OrgUnitView(u.Name, u.Quota, u.Existing + passed.GetValueOrDefault(u.Name), u.Buddies)).ToList());
    }

    async Task Save(string text)
    {
        db.Logs.Add(new AuditLog { On = await clock.Today(), At = DateTime.UtcNow, UserId = me.UserId, By = me.Label, Text = text });
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateConcurrencyException) { throw Stale(); }
    }
    static RuleException Stale() => new("มีคนแก้รายการนี้ไปก่อนแล้ว โหลดหน้าใหม่แล้วลองอีกครั้ง", 409);

    public async Task SaveTemplate(string id, TemplateDto d)
    {
        me.Require(RoleKind.Hr);
        if (id != d.Id) throw new RuleException("รหัสแม่แบบไม่ตรงกัน");
        if (string.IsNullOrWhiteSpace(d.Name)) throw new RuleException("กรุณาตั้งชื่อแม่แบบ");
        if (d.Items.Any(i => string.IsNullOrWhiteSpace(i.Title))) throw new RuleException("กรุณาตั้งชื่องานให้ครบ");
        if (d.Items.Count > 200 || d.Items.DistinctBy(i => i.Id).Count() != d.Items.Count) throw new RuleException("รายการงานซ้ำกันหรือมากเกินไป");
        var known = await db.Courses.Where(c => c.ArchivedOn == null).Select(c => c.Id).ToListAsync();
        if (d.Items.Any(i => i.CourseId is not null && !known.Contains(i.CourseId))) throw new RuleException("ไม่พบบทเรียนที่เลือก");
        var row = await db.Templates.Include(t => t.Items).FirstOrDefaultAsync(t => t.Id == id);
        if (row is null) db.Templates.Add(CaseFactory.From(d));
        else
        {
            if (d.Revision != row.Revision) throw Stale();
            (row.Name, row.Revision) = (d.Name.Trim(), row.Revision + 1);
            if (id != "general") (row.OrgUnit, row.Position) = (d.OrgUnit, d.Position.Trim());
            foreach (var old in row.Items.Where(i => d.Items.All(x => x.Id != i.Key)).ToList()) row.Items.Remove(old);
            foreach (var item in CaseFactory.Items(d))
                if (row.Items.FirstOrDefault(i => i.Key == item.Key) is { } same) db.Entry(same).CurrentValues.SetValues(item); else row.Items.Add(item);
        }
        await Save($"บันทึกแม่แบบงาน \"{d.Name.Trim()}\"");
    }

    public async Task DeleteTemplate(string id)
    {
        me.Require(RoleKind.Hr);
        if (id == "general") throw new RuleException("ลบแบบทั่วไปไม่ได้ เพราะใช้เมื่อไม่มีแม่แบบอื่นตรง");
        var row = await db.Templates.Include(t => t.Items).FirstOrDefaultAsync(t => t.Id == id) ?? throw new RuleException("ไม่พบแม่แบบนี้", 404);
        db.Remove(row);
        await Save($"ลบแม่แบบงาน \"{row.Name}\"");
    }

    public async Task SaveCourse(string id, CourseDto d)
    {
        me.Require(RoleKind.Hr);
        if (Rules.CourseProblem(d.Title, d.Content, d.Quiz, d.VideoUrl?.Trim()) is { } problem) throw new RuleException(problem);
        var directory = await db.Setting<Data.Directory>(Data.Directory.Key);
        if (d.OrgUnits.Any(u => directory.Unit(u) is null)) throw new RuleException("ไม่พบหน่วยงานนี้");
        var row = await db.Courses.FirstOrDefaultAsync(c => c.Id == id);
        if (row is null && d.Revision is null) { await AddCourse(id, d); return; }
        if (row is null || row.ArchivedOn is not null) throw new RuleException("ไม่พบหลักสูตรนี้", 404);
        if (d.Revision != row.Revision) throw Stale();
        (row.Title, row.Minutes, row.Content, row.Quiz, row.Revision) = (d.Title.Trim(), Math.Clamp(d.Minutes, 1, 600), d.Content, d.Quiz, row.Revision + 1);
        (row.Category, row.VideoUrl, row.OrgUnits) = (d.Category, string.IsNullOrWhiteSpace(d.VideoUrl) ? null : d.VideoUrl.Trim(), d.OrgUnits.Distinct().ToList());
        await Save($"แก้หลักสูตร \"{row.Title}\"");
    }

    /// <summary>งานอบรมสร้างจากแม่แบบเท่านั้น จึงใส่หลักสูตรใหม่ในทุกแม่แบบ หน่วยงานที่ไม่ต้องเรียนถูกข้ามตอนสร้างงาน</summary>
    async Task AddCourse(string id, CourseDto d)
    {
        if (id != d.Id || !System.Text.RegularExpressions.Regex.IsMatch(id, @"^[a-z0-9-]{1,60}\z")) throw new RuleException("รหัสหลักสูตรไม่ถูกต้อง");
        var title = d.Title.Trim();
        db.Courses.Add(new Course
        {
            Id = id, Title = title, Category = d.Category, Minutes = Math.Clamp(d.Minutes, 1, 600), Content = d.Content, Quiz = d.Quiz,
            VideoUrl = string.IsNullOrWhiteSpace(d.VideoUrl) ? null : d.VideoUrl.Trim(), OrgUnits = d.OrgUnits.Distinct().ToList(),
            Revision = 2, // 1 หมายถึงเนื้อหาตัวอย่างที่มากับระบบ
            Position = (await db.Courses.MaxAsync(c => (int?)c.Position) ?? -1) + 1,
        });
        foreach (var t in await db.Templates.Include(t => t.Items).ToListAsync())
        {
            t.Items.Add(new ChecklistItem
            {
                TemplateId = t.Id, Key = $"tr-{id}", Position = t.Items.Select(i => i.Position).DefaultIfEmpty(-1).Max() + 1, Department = Department.Training,
                Title = title, Offset = 7, Stage = Stage.Month, Training = true, CourseId = id, Active = true,
            });
            t.Revision++;
        }
        await Save($"เพิ่มหลักสูตร \"{title}\"");
    }

    /// <summary>คนที่ผ่านแล้วยังมีผลสอบและเปิดอ่านได้ คนที่ยังไม่ผ่านไม่ต้องเรียนบทนี้อีก</summary>
    public async Task DeleteCourse(string id)
    {
        me.Require(RoleKind.Hr);
        var today = await clock.Today();
        await using var tx = await db.Database.BeginTransactionAsync();
        // ล็อกแถวของคนที่มีบทนี้ก่อน คนที่กำลังส่งแบบทดสอบจึงทำเสร็จก่อนหรือหลังการลบเสมอ
        await db.Database.ExecuteSqlAsync($"select 1 from onboarding_records where id in (select case_id from onboarding_tasks where course_id = {id}) order by id for update");
        var row = await db.Courses.FirstOrDefaultAsync(c => c.Id == id && c.ArchivedOn == null) ?? throw new RuleException("ไม่พบหลักสูตรนี้", 404);
        (row.ArchivedOn, row.Revision) = (today, row.Revision + 1);
        foreach (var t in await db.Templates.Include(t => t.Items).Where(t => t.Items.Any(i => i.CourseId == id)).ToListAsync())
        {
            t.Items.RemoveAll(i => i.CourseId == id);
            t.Revision++;
        }
        var active = db.Cases.Where(c => c.CancelledOn == null && c.Result == null).Select(c => c.Id);
        var open = await db.Set<TaskItem>().Where(t => t.CourseId == id && t.Status != TaskState.Done && t.Status != TaskState.Cancelled && active.Contains(t.CaseId)).ToListAsync();
        db.RemoveRange(open);
        db.Logs.AddRange(open.Select(t => new AuditLog { CaseId = t.CaseId, On = today, At = DateTime.UtcNow, UserId = me.UserId, By = me.Label, Text = $"ไม่ต้องเรียน \"{row.Title}\" แล้ว เพราะ HR ลบหลักสูตร" }));
        await Save($"ลบหลักสูตร \"{row.Title}\"");
        await tx.CommitAsync();
    }

    /// <summary>คนที่ยังดูแลอยู่ต้องยอมรับเวอร์ชันใหม่ ประวัติการยอมรับเวอร์ชันเดิมยังอยู่</summary>
    public async Task PublishPolicy(string id, List<string> body)
    {
        me.Require(RoleKind.Hr);
        var text = body.Select(p => p.Trim()).Where(p => p.Length > 0).ToList();
        if (text.Count == 0) throw new RuleException("กรุณาใส่เนื้อหานโยบาย");
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlAsync($"select 1 from policies where id = {id} for update");
        var last = (await db.LatestPolicies()).FirstOrDefault(p => p.Id == id) ?? throw new RuleException("ไม่พบนโยบายนี้", 404);
        var next = new Policy { Id = id, Version = last.Version + 1, Title = last.Title, Body = text, PublishedOn = await clock.Today() };
        db.Policies.Add(next);
        var people = await db.Cases.Where(c => c.ReviewedOn != null && c.CancelledOn == null && c.Result == null).Select(c => c.Id).ToListAsync();
        db.Acceptances.AddRange(people.Select(c => new PolicyAcceptance { CaseId = c, PolicyId = id, Version = next.Version }));
        await Save($"ออกนโยบาย \"{last.Title}\" เวอร์ชัน {next.Version}");
        await tx.CommitAsync();
    }

    public async Task SaveSettings(SettingsDto d)
    {
        me.Require(RoleKind.Hr);
        var h = d.HrContact;
        if (new[] { h.Name, h.Phone, h.Email, h.Hours }.Any(string.IsNullOrWhiteSpace)) throw new RuleException("กรุณากรอกช่องทางติดต่อให้ครบ");
        (await db.Settings.FindAsync("contact"))!.Value = JsonSerializer.Serialize(d, JsonDefaults.Options);
        await Save("แก้ช่องทางติดต่อ HR");
    }
}

/// <summary>รับพนักงานใหม่จากระบบ Manpower ส่งซ้ำได้โดยไม่เกิดคนซ้ำ</summary>
public class ManpowerService(OnboardingDb db, Cipher cipher, Clock clock)
{
    public async Task<(string Id, bool Created)> Receive(ManpowerDto d)
    {
        var payload = JsonSerializer.Serialize(d with { Phone = "", Email = "" }, JsonDefaults.Options);
        void Record(string status, string? error = null) => db.Events.Add(new IntegrationEvent { Type = "employee.hired", Reference = d.ManpowerId, Payload = payload, Status = status, Error = error, CreatedAt = DateTime.UtcNow });

        var directory = await db.Setting<Data.Directory>(Data.Directory.Key);
        var problems = new List<string>();
        if (!System.Text.RegularExpressions.Regex.IsMatch(d.ManpowerId, "^[A-Za-z0-9-]{3,40}$")) problems.Add("manpowerId");
        if (string.IsNullOrWhiteSpace(d.Name) || d.Name.Length > 200) problems.Add("name");
        if (string.IsNullOrWhiteSpace(d.Position) || d.Position.Length > 200) problems.Add("position");
        if (directory.Unit(d.OrgUnit) is null) problems.Add("orgUnit");
        if (!System.Net.Mail.MailAddress.TryCreate(d.Email, out _)) problems.Add("email");
        if (!DateOnly.TryParseExact(d.StartDate, "yyyy-MM-dd", out var start)) problems.Add("startDate");
        if (problems.Count > 0)
        {
            Record("rejected", string.Join(", ", problems));
            await db.SaveChangesAsync();
            throw new RuleException($"ข้อมูลไม่ถูกต้อง: {string.Join(", ", problems)}");
        }

        var id = d.ManpowerId.ToLowerInvariant();
        if (await db.Cases.AnyAsync(c => c.Id == id)) { Record("duplicate"); await db.SaveChangesAsync(); return (id, false); }
        var today = await clock.Today();
        var c = new OnboardingCase
        {
            Id = id, ReceivedOn = today, CheckInCode = await NewCheckInCode(),
            Employee = new Employee
            {
                Id = id, ManpowerId = d.ManpowerId, Name = d.Name.Trim(), Email = d.Email.Trim().ToLowerInvariant(), Phone = d.Phone, Position = d.Position.Trim(), OrgUnit = d.OrgUnit, Workplace = d.Workplace,
                Location = d.Location ?? directory.Locations[d.Workplace], Employment = d.Employment, ManagerName = directory.Manager, StartDate = start,
            },
            Documents = Enum.GetValues<DocType>().Select(t => new Document { CaseId = id, Type = t }).ToList(),
            Logs = [new AuditLog { CaseId = id, On = today, At = DateTime.UtcNow, By = "Manpower", Text = "ส่งข้อมูลพนักงานใหม่เข้าระบบ" }],
        };
        c.Invitations.Add(CaseFactory.NewInvitation(id, Cipher.NewToken(), cipher));
        db.Cases.Add(c);
        Record("accepted");
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException e) when (e.InnerException is Npgsql.PostgresException { SqlState: "23505" })
        {
            // คำขอเดียวกันมาพร้อมกันสองครั้ง
            db.ChangeTracker.Clear();
            if (await db.Cases.AnyAsync(x => x.Id == id)) return (id, false);
            throw;
        }
        return (id, true);
    }

    /// <summary>ตัดตัวที่อ่านสับสน เช่น 0 กับ O ออก เพราะ HR พิมพ์เองได้</summary>
    async Task<string> NewCheckInCode()
    {
        while (true)
        {
            var code = "SPL-" + System.Security.Cryptography.RandomNumberGenerator.GetString("ABCDEFGHJKMNPQRSTUVWXYZ23456789", 6);
            if (!await db.Cases.AnyAsync(c => c.CheckInCode == code)) return code;
        }
    }
}
