using System.Net;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;
using Onboarding.Api.Services;

namespace Onboarding.Tests;

public class ApiTests(ApiFixture api) : IClassFixture<ApiFixture>, IAsyncLifetime
{
    const string Palm = "mp-1001", Min = "mp-1002", Fon = "mp-1004", Jay = "mp-1005";
    static readonly HttpMethod Post = HttpMethod.Post, Put = HttpMethod.Put, Patch = HttpMethod.Patch, Get = HttpMethod.Get;
    static readonly object Profile = new { nickname = "ป", address = "ที่อยู่ลับ", emergencyName = "ผู้ติดต่อลับ", emergencyPhone = "0999999999", bankAccount = "9876543210", shirtSize = "M", shoeSize = "", carPlate = "" };
    static readonly object Pass = new { scores = new { goals = true, learning = true, teamwork = true, discipline = true }, comment = "", recommendPass = true };
    static string On(string id) => $"/api/onboarding/{id}";

    public Task InitializeAsync() => api.Anonymous().Post("/api/demo/reset");
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task เส้นทางเต็มตั้งแต่Manpowerส่งมาจนเสร็จสิ้น()
    {
        var hr = await api.As("hr");
        await hr.Post("/api/demo/manpower");
        const string id = "mp-1013", mail = "demo1013@example.com";
        async Task Status(CaseStatus expected) => Assert.Equal(expected, await api.Db(async db => (await db.FullCases.SingleAsync(c => c.Id == id)).Status()));
        await Status(CaseStatus.Received);
        var c = await hr.Case(id);
        var hire = api.Anonymous();
        var invite = $"/api/invitations/{c.InviteToken}";
        Assert.Contains("\"ready\":false", await (await hire.Raw(Get, invite)).Content.ReadAsStringAsync());
        await hire.Fails(Post, $"{invite}/otp", null, 400, "HR ยังตรวจข้อมูลไม่เสร็จ");

        await hr.Post($"{On(id)}/open");
        await Status(CaseStatus.PendingReview);
        await hr.Post($"{On(id)}/confirm", new { templateId = "tech" });
        await hr.Fails(Post, $"{On(id)}/confirm", new { templateId = "tech" }, 400, "ไปแล้ว");
        c = await hr.Case(id);
        Assert.Contains(c.Tasks, t => t.Id == "it-code");
        Assert.Contains(c.InviteToken, await api.LastMail(mail));
        await hr.Post($"{On(id)}/contract", Client.Pdf("contract.pdf"));

        await hire.Post($"{invite}/otp");
        var code = await api.LastCode(mail);
        await hire.Fails(Post, $"{invite}/verify", new { code = code == "000000" ? "111111" : "000000" }, 401, "รหัสไม่ถูกต้อง");
        await hire.Post($"{invite}/verify", new { code });
        await hire.Put($"/api/employees/{id}/additional-info", Profile);
        foreach (var d in Enum.GetValues<DocType>()) await hire.Post($"{On(id)}/documents/{d}", Client.Pdf());
        await Status(CaseStatus.InfoRequired);
        foreach (var p in c.Policies) await hire.Post($"{On(id)}/policies/{p.PolicyId}/accept", new { version = p.Version });
        await Status(CaseStatus.Preparing);

        await hr.Fails(Patch, $"{On(id)}/documents/idCard/review", new { approve = false, reason = " " }, 400, "เหตุผล");
        await hr.Patch($"{On(id)}/documents/idCard/review", new { approve = false, reason = "เบลอ" });
        await Status(CaseStatus.InfoRequired);
        await hire.Post($"{On(id)}/documents/idCard", Client.Pdf("b.pdf"));
        foreach (var d in Enum.GetValues<DocType>()) await hr.Patch($"{On(id)}/documents/{d}/review", new { approve = true });
        Assert.Equal(3, await api.Db(db => db.Set<Document>().CountAsync(d => d.CaseId == id && d.Type == DocType.IdCard))); // ว่าง, เบลอ, ส่งใหม่

        var manager = await api.As("manager");
        async Task Finish(Stage stage)
        {
            foreach (var t in (await hr.Case(id)).Tasks.Where(t => t.Stage == stage && t.Status != TaskState.Done && t.CourseId is null && t.Id != "mgr-buddy"))
            {
                var owner = t.Department switch { Department.Manager => manager, Department.Hr => hr, _ => await api.As($"team:{t.Department}") };
                await owner.Patch($"{On(id)}/tasks/{t.Id}", new { status = "done" });
            }
        }
        await Finish(Stage.Prep);
        await manager.Put($"{On(id)}/buddy", new { buddy = "ณัฐวุฒิ อินทร์แก้ว · Backend Developer" });
        await Status(CaseStatus.Ready);
        await manager.Post($"{On(id)}/goals", new { day = 30, title = "ทำรายงานชิ้นแรก", due = c.StartDate.AddDays(20) });
        await manager.Post($"{On(id)}/teaching-sessions", new { date = c.StartDate.AddDays(1), topic = "ระบบข้อมูล", trainer = "ณัฐวุฒิ" });

        await hr.Fails(Post, "/api/onboarding/check-in", new { code = c.CheckInCode }, 400, "เริ่มงานวันที่");
        await api.Today(c.StartDate);
        await hr.Post("/api/onboarding/check-in", new { code = c.CheckInCode.ToLowerInvariant() });
        await hr.Fails(Post, "/api/onboarding/check-in", new { code = c.CheckInCode }, 400, "ไปแล้ว");
        await Status(CaseStatus.InProgress);
        await Finish(Stage.Day1);

        var courses = Seeder.File.Value.Courses;
        var wrong = courses[0].Quiz.Select(q => (q.Answer + 1) % 3);
        Assert.False((bool)(await hire.Post($"{On(id)}/courses/{courses[0].Id}/attempts", new { answers = wrong }))!["passed"]!);
        foreach (var k in courses.Where(k => k.OrgUnits.Count == 0 || k.OrgUnits.Contains("ฝ่ายเทคโนโลยีสารสนเทศ"))) Assert.True((bool)(await hire.Post($"{On(id)}/courses/{k.Id}/attempts", new { answers = k.Quiz.Select(q => q.Answer) }))!["passed"]!);
        Assert.True((bool)(await hire.Post($"{On(id)}/courses/{courses[0].Id}/attempts", new { answers = wrong }))!["passed"]!); // ผ่านแล้วไม่ตกกลับ
        Assert.All((await hire.Case(id)).Tasks.Where(t => t.CourseId is not null), t => Assert.Equal(TaskState.Done, t.Status));
        await Finish(Stage.Month);

        var goal = (await hire.Case(id)).Goals.Single();
        await manager.Fails(Post, $"{On(id)}/goals/{goal.Id}/decision", new { accept = true }, 400, "เขียนข้อความก่อนปิดงาน");
        await manager.Fails(Post, $"{On(id)}/goals/{goal.Id}/decision", new { accept = false, text = "x" }, 400, "รอพนักงาน");
        await hire.Post($"{On(id)}/goals/{goal.Id}/updates", new { progress = 100, text = "เสร็จแล้ว" });
        await hire.Fails(Post, $"{On(id)}/goals/{goal.Id}/decision", new { accept = true }, 403);
        await manager.Post($"{On(id)}/goals/{goal.Id}/decision", new { accept = true });
        await hire.Fails(Post, $"{On(id)}/goals/{goal.Id}/updates", new { progress = 50, text = "x" }, 400, "ยืนยันงานนี้แล้ว");

        AnswersDto Answers(int day) => new(4, 4, 5, day == 7 ? 4 : null, day == 60 ? 4 : null, day == 90 ? 4 : null);
        await hire.Fails(Put, $"{On(id)}/follow-ups/7/answers", new { answers = Answers(7) }, 400, "ไม่ได้เปิด");
        foreach (var day in Rules.FollowUpDays)
        {
            await api.Today(c.StartDate.AddDays(day - 1));
            await hire.Put($"{On(id)}/follow-ups/{day}/answers", new { answers = Answers(day), issue = day == 7 ? "ขอเก้าอี้ใหม่" : "" });
            await manager.Put($"{On(id)}/follow-ups/{day}/review", new { scores = new { results = 4, quality = 4, independence = 3 }, note = "คุยแล้ว" });
        }
        await hr.Post($"{On(id)}/follow-ups/7/resolve");
        await manager.Fails(Post, $"{On(id)}/evaluation", Pass, 400, "ยังไม่ถึงช่วงประเมิน");
        await api.Today(c.StartDate.AddDays(111));
        await manager.Post($"{On(id)}/evaluation", Pass);
        Assert.Null((await hire.Case(id)).Evaluation!.Scores);
        await hr.Fails(Post, $"{On(id)}/evaluation/confirm", new { passed = true }, 400, "119");
        await api.Today(c.StartDate.AddDays(118));
        await hr.Post($"{On(id)}/evaluation/confirm", new { passed = true });
        await Status(CaseStatus.Completed);
        Assert.NotNull((await hire.Case(id)).Evaluation!.Scores);
        Assert.True(await api.Db(db => db.Events.AnyAsync(e => e.Direction == "out" && e.Status == "pending" && e.Reference == "MP-1013")));
        await manager.Fails(Post, $"{On(id)}/goals", new { day = 90, title = "x", due = c.StartDate.AddDays(118) }, 400, "ปิดแล้ว");
    }

    [Fact]
    public async Task ไม่เข้าระบบใช้อะไรไม่ได้()
    {
        var a = api.Anonymous();
        await a.Fails(Get, "/api/workspace", null, 401);
        await a.Fails(Post, $"{On(Palm)}/cancel", new { reason = "x" }, 401);
        await a.Fails(Get, $"{On(Min)}/documents/idCard", null, 401);
    }

    [Fact]
    public async Task แต่ละบทบาทได้เฉพาะข้อมูลที่ควรเห็น()
    {
        var fon = await (await api.As($"hire:{Fon}")).Workspace();
        Assert.Equal(Fon, (string)Assert.Single(fon["cases"]!.AsArray())!["id"]!);
        Assert.DoesNotContain("\"answer\"", fon["courses"]!.Readable());
        Assert.Empty(fon["templates"]!.AsArray());
        var it = (await (await api.As("team:it")).Workspace()).Readable();
        foreach (var hidden in new[] { "0000001234", "demo1002@example.com", "SPL-1002", "จอเสริม", "\"answer\"" }) Assert.DoesNotContain(hidden, it);
        Assert.Contains("0000001234", (await (await api.As("team:payroll")).Workspace()).Readable());
        Assert.DoesNotContain("จอเสริม", (await (await api.As("manager")).Workspace()).Readable());
        Assert.Contains("\"answer\"", (await (await api.As("hr")).Workspace())["courses"]!.Readable());
    }

    [Fact]
    public async Task ข้ามสิทธิ์ไม่ได้()
    {
        var (fon, it, manager, hr) = (await api.As($"hire:{Fon}"), await api.As("team:it"), await api.As("manager"), await api.As("hr"));
        await fon.Fails(Put, $"/api/employees/{Min}/additional-info", Profile, 404);
        await fon.Fails(Get, $"{On(Min)}/documents/idCard", null, 404);
        await fon.Fails(Post, $"{On(Fon)}/cancel", new { reason = "x" }, 403);
        await fon.Fails(Post, $"{On(Fon)}/evaluation", Pass, 403);
        await it.Fails(Patch, $"{On(Palm)}/tasks/ga-card", new { status = "done" }, 403, "ฝ่ายอื่น");
        await it.Fails(Patch, $"{On(Palm)}/tasks/it-laptop", new { status = "blocked" }, 400, "ติดปัญหา");
        await it.Fails(Patch, $"{On(Palm)}/tasks/it-handover", new { status = "done" }, 400, "เช็กอิน");
        await it.Fails(Put, "/api/settings", new { hrContact = new { name = "x", phone = "x", email = "x", hours = "x" } }, 403);
        await it.Fails(Post, "/api/demo/manpower", null, 403);
        await (await api.As("team:training")).Fails(Patch, $"{On(Fon)}/tasks/tr-systems", new { status = "done" }, 400, "แบบทดสอบ");
        await manager.Fails(Get, $"{On(Min)}/documents/idCard", null, 404);
        await hr.Fails(Put, $"{On(Palm)}/buddy", new { buddy = "x" }, 403);
        await manager.Fails(Put, $"{On(Palm)}/buddy", new { buddy = "คนนอก" }, 400, "หน่วยงานเดียวกัน");
        Assert.Equal(HttpStatusCode.NoContent, (await (await api.As("team:payroll")).Raw(Get, $"{On(Min)}/documents/bankBook")).StatusCode);
    }

    [Fact]
    public async Task รหัสผ่านและการล็อกบัญชี()
    {
        var a = api.Anonymous();
        await a.Post("/api/auth/login", new { email = "HR@example.com ", password = ApiFixture.Password });
        await a.Workspace();
        await a.Post("/api/auth/logout");
        await a.Fails(Get, "/api/workspace", null, 401);
        await a.Fails(Post, "/api/auth/login", new { email = "nobody@example.com", password = "x" }, 401, "ไม่ถูกต้อง");
        await a.Fails(Post, "/api/auth/login", new { email = "demo1002@example.com", password = "" }, 401, "ไม่ถูกต้อง");
        for (var i = 0; i < 5; i++) await a.Fails(Post, "/api/auth/login", new { email = "hr@example.com", password = "wrong" }, 401);
        await a.Fails(Post, "/api/auth/login", new { email = "hr@example.com", password = ApiFixture.Password }, 401);
    }

    [Fact]
    public async Task ออกจากระบบแล้วcookieเดิมใช้ไม่ได้()
    {
        var a = api.Anonymous();
        var login = await a.Raw(Post, "/api/demo/login", new { key = "hr" });
        var cookie = login.Headers.GetValues("Set-Cookie").Last();
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
        await a.Post("/api/auth/logout");
        var stolen = new HttpRequestMessage(Get, "/api/workspace");
        stolen.Headers.Add("Cookie", cookie.Split(';')[0]);
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.Server.CreateClient().SendAsync(stolen)).StatusCode);
    }

    [Fact]
    public async Task OTPจำกัดจำนวนครั้งหมดอายุและใช้ซ้ำไม่ได้()
    {
        const string mail = "demo1002@example.com";
        var a = api.Anonymous();
        await a.Post("/api/auth/otp", new { email = "nobody@example.com" });
        Assert.False(await api.Db(db => db.Notifications.AnyAsync(n => n.Recipient == "nobody@example.com")));

        await a.Post("/api/auth/otp", new { email = mail });
        var code = await api.LastCode(mail);
        var bad = code == "000000" ? "111111" : "000000";
        for (var i = 0; i < 5; i++) await a.Fails(Post, "/api/auth/otp/verify", new { email = mail, code = bad }, 401);
        await a.Fails(Post, "/api/auth/otp/verify", new { email = mail, code }, 401);

        await a.Post("/api/auth/otp", new { email = mail });
        code = await api.LastCode(mail);
        await a.Post("/api/auth/otp/verify", new { email = mail, code });
        Assert.Equal(Min, (string)(await a.Workspace())["role"]!["caseId"]!);
        await api.Anonymous().Fails(Post, "/api/auth/otp/verify", new { email = mail, code }, 401);

        await a.Post("/api/auth/otp", new { email = mail });
        code = await api.LastCode(mail);
        await api.Db(db => db.LoginCodes.ExecuteUpdateAsync(s => s.SetProperty(c => c.ExpiresAt, DateTime.UtcNow.AddMinutes(-1))));
        await a.Fails(Post, "/api/auth/otp/verify", new { email = mail, code }, 401);
        for (var i = 0; i < 5; i++) await a.Post("/api/auth/otp", new { email = mail });
        Assert.Equal(5, await api.Db(db => db.LoginCodes.CountAsync()));
    }

    [Fact]
    public async Task ส่งลิงก์เชิญใหม่แล้วลิงก์เดิมใช้ไม่ได้()
    {
        var hr = await api.As("hr");
        var old = (await hr.Case(Palm)).InviteToken;
        await hr.Post($"{On(Palm)}/invitation");
        var fresh = (await hr.Case(Palm)).InviteToken;
        Assert.NotEqual(old, fresh);
        await api.Anonymous().Fails(Get, $"/api/invitations/{old}", null, 404);
        Assert.Contains(fresh, await api.LastMail("demo1001@example.com"));
        await hr.Fails(Post, $"{On(Min)}/invitation", null, 400, "ยืนยันตัวตนแล้ว");
    }

    [Fact]
    public async Task เว็บอื่นสั่งงานแทนไม่ได้()
    {
        var hr = await api.As("hr");
        foreach (var origin in new[] { "https://evil.example", null })
            Assert.Equal(HttpStatusCode.Forbidden, (await hr.Raw(Post, $"{On(Palm)}/cancel", new { reason = "x" }, origin)).StatusCode);
    }

    [Fact]
    public async Task ไฟล์ตรวจจากเนื้อหาและเปิดกลับมาได้()
    {
        var fon = await api.As($"hire:{Fon}");
        await fon.Fails(Post, $"{On(Fon)}/documents/photo", Client.Pdf(), 400, "ผ่านแล้ว");
        var min = await api.As($"hire:{Min}");
        await min.Fails(Post, $"{On(Min)}/documents/medical", Client.Pdf("x.pdf", "MZ ไม่ใช่ pdf"), 400, "PDF");
        await min.Fails(Post, $"{On(Min)}/documents/medical", Client.Pdf("big.pdf", "%PDF-" + new string('x', 10 * 1024 * 1024)), 400, "10 MB");
        Assert.Empty(System.IO.Directory.Exists(api.Files) ? System.IO.Directory.GetFiles(api.Files) : []);
        await min.Post($"{On(Min)}/documents/medical", Client.Pdf("../../ใบรับรอง.pdf"));
        var hr = await api.As("hr");
        var file = await hr.Raw(Get, $"{On(Min)}/documents/medical");
        Assert.Equal("%PDF-1.4 test", await file.Content.ReadAsStringAsync());
        Assert.Equal("application/pdf", file.Content.Headers.ContentType!.MediaType);
        var c = await hr.Case(Min);
        Assert.Equal("ใบรับรอง.pdf", c.Documents.Single(d => d.Type == DocType.Medical).File!.Name);
        Assert.Contains("เปิดดู", c.Log[0].Text);
        await (await api.As("team:it")).Fails(Get, $"{On(Min)}/documents/medical", null, 404);
    }

    [Fact]
    public async Task ข้อมูลส่วนตัวถูกเข้ารหัสในฐานข้อมูลและแก้ประวัติไม่ได้()
    {
        await (await api.As($"hire:{Min}")).Put($"/api/employees/{Min}/additional-info", Profile);
        var raw = await api.Db(db => db.Database.SqlQuery<string>($"select i::text as \"Value\" from employee_additional_info i where case_id = {Min}").SingleAsync());
        foreach (var secret in new[] { "9876543210", "ที่อยู่ลับ", "ผู้ติดต่อลับ", "0999999999" }) Assert.DoesNotContain(secret, raw);
        var e = await Assert.ThrowsAnyAsync<Exception>(() => api.Db(db => db.Logs.ExecuteDeleteAsync()));
        Assert.Contains("append-only", e.Message);
    }

    [Fact]
    public async Task Manpowerส่งซ้ำไม่เกิดคนซ้ำ()
    {
        var body = new { manpowerId = "MP-2001", name = "ทดสอบ รับเข้า", position = "Tester", orgUnit = "ฝ่ายขาย", workplace = "office", employment = "พนักงานประจำ", email = "demo2001@example.com", phone = "0000000000", startDate = "2027-02-01" };
        async Task<HttpResponseMessage> Send(object b, string key)
        {
            var r = new HttpRequestMessage(Post, "/api/integration/employees") { Content = System.Net.Http.Json.JsonContent.Create(b) };
            r.Headers.Add("X-Api-Key", key);
            return await api.Server.CreateClient().SendAsync(r);
        }
        Assert.Equal(HttpStatusCode.Unauthorized, (await Send(body, "wrong")).StatusCode);
        var both = await Task.WhenAll(Send(body, ApiFixture.ApiKey), Send(body, ApiFixture.ApiKey));
        Assert.Equal([200, 201], both.Select(r => (int)r.StatusCode).Order());
        Assert.Equal(HttpStatusCode.OK, (await Send(body, ApiFixture.ApiKey)).StatusCode);
        Assert.Equal(1, await api.Db(db => db.Employees.CountAsync(e => e.ManpowerId == "MP-2001")));
        var bad = await Send(new { manpowerId = "MP-2002", name = "x", position = "x", orgUnit = "ไม่มีจริง", workplace = "office", employment = "x", email = "ผิด", phone = "", startDate = "31/12/2027" }, ApiFixture.ApiKey);
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);
        Assert.Contains("orgUnit, email, startDate", (string)JsonNode.Parse(await bad.Content.ReadAsStringAsync())!["message"]!);
    }

    [Fact]
    public async Task แก้พร้อมกันไม่ทับกัน()
    {
        var (it, ga, hr1, hr2) = (await api.As("team:it"), await api.As("team:ga"), await api.As("hr"), await api.As("hr"));
        await Task.WhenAll(it.Patch($"{On(Palm)}/tasks/it-laptop", new { status = "done" }), ga.Patch($"{On(Palm)}/tasks/ga-card", new { status = "done" }));
        var c = await hr1.Case(Palm);
        Assert.All(c.Tasks.Where(t => t.Id is "it-laptop" or "ga-card"), t => Assert.Equal(TaskState.Done, t.Status));
        Assert.Equal("ฝ่าย IT", c.Tasks.Single(t => t.Id == "it-laptop").HandledBy);

        var both = await Task.WhenAll(hr1.Raw(Patch, $"{On(Min)}/documents/medical/review", new { approve = true }), hr2.Raw(Patch, $"{On(Min)}/documents/medical/review", new { approve = false, reason = "x" }));
        Assert.Equal([200, 400], both.Select(r => (int)r.StatusCode).Order());

        var template = (await hr1.Workspace())["templates"]![0]!;
        await hr1.Put("/api/checklist-templates/general", template);
        await hr2.Fails(Put, "/api/checklist-templates/general", template, 409, "ไปก่อนแล้ว");
    }

    [Fact]
    public async Task แม่แบบและนโยบายใหม่กระทบเฉพาะคนที่ควรกระทบ()
    {
        var hr = await api.As("hr");
        var general = (await hr.Workspace())["templates"]!.AsArray().Single(t => (string)t!["id"]! == "general")!;
        var items = general["items"]!.AsArray();
        items.Remove(items.Single(i => (string)i!["id"]! == "it-email"));
        await hr.Put("/api/checklist-templates/general", general);
        await hr.Post("/api/demo/manpower");
        await hr.Post($"{On("mp-1013")}/confirm", new { templateId = "general" });
        Assert.DoesNotContain((await hr.Case("mp-1013")).Tasks, t => t.Id == "it-email");
        Assert.Contains((await hr.Case(Palm)).Tasks, t => t.Id == "it-email");
        await hr.Fails(HttpMethod.Delete, "/api/checklist-templates/general", null, 400);
        await hr.Delete("/api/checklist-templates/sales");

        await hr.Post("/api/policies/conduct/versions", new { body = new[] { "ข้อความใหม่", " " } });
        var ack = (await hr.Case(Fon)).Policies.Single(p => p.PolicyId == "conduct");
        Assert.Equal((2, null), (ack.Version, ack.AcceptedOn));
        await (await api.As($"hire:{Fon}")).Fails(Post, $"{On(Fon)}/policies/conduct/accept", new { version = 1 }, 409);
        await (await api.As($"hire:{Fon}")).Post($"{On(Fon)}/policies/conduct/accept", new { version = 2 });
        Assert.True(await api.Db(db => db.Acceptances.AnyAsync(a => a.CaseId == Fon && a.PolicyId == "conduct" && a.Version == 1 && a.AcceptedOn != null)));

        var course = (await hr.Workspace())["courses"]![0]!;
        course["title"] = "ชื่อใหม่";
        await hr.Put($"/api/courses/{course["id"]}", course);
        await hr.Fails(Put, $"/api/courses/{course["id"]}", course, 409);
    }

    [Fact]
    public async Task เลื่อนวันยกเลิกและแก้ข้อมูล()
    {
        var hr = await api.As("hr");
        await hr.Fails(Put, $"{On(Palm)}/start-date", new { startDate = "2027-01-01" }, 400, "วันนี้หรือหลังจากนี้");
        await hr.Put($"{On(Palm)}/start-date", new { startDate = "2027-01-26" });
        Assert.Equal(new DateOnly(2027, 1, 23), (await hr.Case(Palm)).Tasks.Single(t => t.Id == "it-laptop").Due);
        await hr.Post($"{On(Palm)}/tasks", new { title = "เตรียมจอเสริม", department = "it", due = "2027-01-22" });
        var added = (await hr.Case(Palm)).Tasks[^1];
        Assert.Equal((-4, Stage.Prep), (added.Offset, added.Stage));
        await hr.Fails(Patch, $"/api/employees/{Palm}", new { orgUnit = "ฝ่ายขาย" }, 400, "ถูกสร้างไปแล้ว");
        await hr.Fails(Patch, $"/api/employees/{Palm}", new { email = "demo1002@example.com" }, 400, "บัญชีอื่น");
        await hr.Patch($"/api/employees/{Palm}", new { phone = "0111111111", email = "new@example.com" });
        Assert.True(await api.Db(db => db.Users.AnyAsync(u => u.CaseId == Palm && u.Email == "new@example.com")));
        await hr.Post($"{On(Palm)}/cancel", new { reason = "ผู้สมัครขอยกเลิก" });
        Assert.All((await hr.Case(Palm)).Tasks, t => Assert.Equal(TaskState.Cancelled, t.Status));
        await hr.Fails(Put, $"{On(Palm)}/start-date", new { startDate = "2027-02-01" }, 400, "ปิดแล้ว");
    }

    [Fact]
    public async Task เป้าหมายไม่เกินสามข้อต่อช่วง()
    {
        var manager = await api.As("manager");
        for (var i = 0; i < 3; i++) await manager.Post($"{On(Palm)}/goals", new { day = 60, title = $"ข้อ {i}", due = "2027-03-10" });
        await manager.Fails(Post, $"{On(Palm)}/goals", new { day = 60, title = "ข้อ 4", due = "2027-03-10" }, 400, "ไม่เกิน 3");
        await manager.Fails(Post, $"{On(Palm)}/goals", new { day = 45, title = "x", due = "2027-03-10" }, 400);
        await manager.Fails(Post, $"{On(Palm)}/goals", new { day = 90, title = "x", due = "2027-05-18" }, 400, "ช่วงทดลองงาน");
        var first = (await manager.Case(Palm)).Goals[0].Id;
        await manager.Put($"{On(Palm)}/goals/{first}", new { day = 60, title = "ชื่อใหม่", due = "2027-03-12", detail = "รายละเอียด" });
        await (await api.As("hr")).Put($"{On(Palm)}/start-date", new { startDate = "2027-01-26" });
        var moved = (await manager.Case(Palm)).Goals.Single(g => g.Id == first);
        Assert.Equal(("ชื่อใหม่", new DateOnly(2027, 3, 19)), (moved.Title, moved.Due));
        await manager.Delete($"{On(Palm)}/goals/{(await manager.Case(Palm)).Goals[0].Id}");
        Assert.Equal(2, (await manager.Case(Palm)).Goals.Count);
        Assert.Empty((await (await api.As("team:it")).Case(Palm)).Goals);
    }

    [Fact]
    public async Task รายงานงานและให้ทำต่อ()
    {
        var (fon, jay, manager, hr) = (await api.As($"hire:{Fon}"), await api.As($"hire:{Jay}"), await api.As("manager"), await api.As("hr"));
        var goal = (await fon.Case(Fon)).Goals[1];
        var path = $"{On(Fon)}/goals/{goal.Id}";
        await jay.Fails(Post, $"{path}/updates", new { progress = 50, text = "x" }, 404);
        await hr.Fails(Post, $"{path}/updates", new { progress = 50, text = "x" }, 403);
        await fon.Fails(Put, path, new { day = 30, title = "x", due = "2027-01-20" }, 403);
        await fon.Fails(Post, $"{path}/updates", new { progress = 60, text = "x" }, 400, "ความคืบหน้า");
        await fon.Fails(Post, $"{path}/updates", new { progress = 100, text = "x", blocked = "ติด" }, 400, "75%");
        await fon.Post($"{path}/updates", new { progress = 50, text = "ร่างแล้ว", blocked = "รอข้อมูล", next = "ตามต่อ" });
        await manager.Post($"{path}/updates", new { text = "เดี๋ยวช่วยตาม", progress = 0 });
        var seen = (await fon.Case(Fon)).Goals.Single(g => g.Id == goal.Id);
        Assert.Equal((50, GoalState.Doing, 3), (seen.Progress, seen.Status, seen.Updates.Count));
        Assert.Equal((RoleKind.Manager, "เดี๋ยวช่วยตาม"), (seen.Updates[^1].By, seen.Updates[^1].Text));
        await fon.Post($"{path}/updates", new { progress = 100, text = "เสร็จ" });
        await manager.Fails(Post, $"{path}/decision", new { accept = false }, 400, "ทำอะไรต่อ");
        await manager.Post($"{path}/decision", new { accept = false, text = "เพิ่มอีกหน้า" });
        seen = (await fon.Case(Fon)).Goals.Single(g => g.Id == goal.Id);
        Assert.Equal((75, GoalState.Doing), (seen.Progress, seen.Status));
    }

    [Fact]
    public async Task เรื่องขอความช่วยเหลือเห็นเฉพาะผู้รับ()
    {
        var (fon, manager, hr) = (await api.As($"hire:{Fon}"), await api.As("manager"), await api.As("hr"));
        var goal = (await fon.Case(Fon)).Goals[0].Id;
        await fon.Fails(Post, $"{On(Fon)}/requests", new { kind = "need", to = "team", text = "x" }, 400, "ส่งถึงใคร");
        await fon.Fails(Post, $"{On(Fon)}/requests", new { kind = "need", to = "hr", text = "x", goalId = (await (await api.As($"hire:{Jay}")).Case(Jay)).Goals[0].Id }, 404);
        await manager.Fails(Post, $"{On(Fon)}/requests", new { kind = "need", to = "hr", text = "x" }, 403);
        await fon.Post($"{On(Fon)}/requests", new { kind = "advice", to = "hr", text = "ความลับถึงฝ่ายบุคคล", goalId = goal });
        await fon.Post($"{On(Fon)}/requests", new { kind = "advice", to = "manager", text = "ความลับถึงหัวหน้า" });

        var (asManager, asHr) = ((await manager.Workspace()).Readable(), (await hr.Workspace()).Readable());
        Assert.Contains("ความลับถึงหัวหน้า", asManager);
        Assert.DoesNotContain("ความลับถึงฝ่ายบุคคล", asManager);
        Assert.Contains("ความลับถึงฝ่ายบุคคล", asHr);
        Assert.DoesNotContain("ความลับถึงหัวหน้า", asHr);
        Assert.Equal(2, (await hr.Case(Fon)).ManagerRequestsOpen);
        Assert.Null((await manager.Case(Fon)).ManagerRequestsOpen);
        foreach (var other in new[] { "team:it", "team:training", $"hire:{Jay}" }) Assert.DoesNotContain("ความลับถึง", (await (await api.As(other)).Workspace()).Readable());

        var mine = (await fon.Case(Fon)).Requests;
        var (toHr, toManager) = (mine.Last(r => r.To == RoleKind.Hr).Id, mine.Last(r => r.To == RoleKind.Manager).Id);
        await manager.Fails(Post, $"{On(Fon)}/requests/{toHr}/messages", new { text = "x" }, 404);
        await manager.Fails(Post, $"{On(Fon)}/requests/{toHr}/close", null, 404);
        await hr.Fails(Post, $"{On(Fon)}/requests/{toManager}/messages", new { text = "x" }, 404);
        await hr.Post($"{On(Fon)}/requests/{toHr}/messages", new { text = "ได้ค่ะ" });
        await manager.Post($"{On(Fon)}/requests/{toManager}/close");
        await fon.Fails(Post, $"{On(Fon)}/requests/{toManager}/messages", new { text = "x" }, 400, "ปิดแล้ว");

        // หัวหน้าลบงานได้ตามปกติแม้มีเรื่องถึง HR ผูกอยู่ และเรื่องนั้นไม่หาย
        await manager.Delete($"{On(Fon)}/goals/{goal}");
        var kept = (await hr.Case(Fon)).Requests.Single(r => r.Id == toHr);
        Assert.Equal((null, 2), (kept.GoalId, kept.Messages.Count));

        var raw = await api.Db(db => db.Database.SqlQuery<string>($"select string_agg(m::text, '') as \"Value\" from request_messages m").SingleAsync());
        var logs = string.Join('|', await api.Db(db => db.Logs.Select(l => l.Text).ToListAsync()));
        Assert.DoesNotContain("ความลับ", raw + logs);
        await api.Today(new DateOnly(2027, 1, 6));
        await using var scope = api.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DigestService>().Queue();
        Assert.All(await api.Db(db => db.Notifications.ToListAsync()), n => Assert.DoesNotContain("ความลับ", n.Body));
    }

    [Fact]
    public async Task แบบประเมินแต่ละรอบถามไม่เหมือนกันและเห็นเฉพาะที่ควรเห็น()
    {
        await api.Today(new DateOnly(2027, 1, 6));
        var (fon, manager, hr) = (await api.As($"hire:{Fon}"), await api.As("manager"), await api.As("hr"));
        var path = $"{On(Fon)}/follow-ups/7";
        await fon.Fails(Put, $"{path}/answers", new { answers = new { clarity = 4, support = 4, belonging = 4 } }, 400, "ครบทุกข้อ");
        await fon.Fails(Put, $"{path}/answers", new { answers = new { clarity = 4, support = 4, belonging = 4, adapt = 4, satisfaction = 5 } }, 400);
        await fon.Put($"{path}/answers", new { answers = new { clarity = 4, support = 2, belonging = 4, adapt = 4 }, areas = new[] { "people" }, suggestion = "ข้อเสนอลับ" });
        await manager.Fails(Put, $"{path}/review", new { scores = new { results = 0, quality = 4, independence = 4 } }, 400, "ครบทุกด้าน");
        await manager.Put($"{path}/review", new { scores = new { results = 3, quality = 4, independence = 4 }, note = "บันทึกภายใน", next = "ลองทำเองหนึ่งชิ้น" });

        Assert.DoesNotContain("ข้อเสนอลับ", (await manager.Workspace()).Readable());
        var mine = (await fon.Workspace()).Readable();
        Assert.Contains("ลองทำเองหนึ่งชิ้น", mine);
        Assert.DoesNotContain("บันทึกภายใน", mine);
        Assert.Null((await fon.Case(Fon)).FollowUps.Single().Review!.Scores);
        await hr.Post($"{path}/resolve"); // ให้ 2 ดาวหรือเลือกด้านที่ติดก็ต้องติดตามได้ แม้ไม่เขียนข้อความ
        Assert.NotNull((await hr.Case(Fon)).FollowUps.Single().IssueResolvedOn);
    }

    [Fact]
    public async Task บทเรียนตามหน่วยงานและลิงก์วิดีโอ()
    {
        var hr = await api.As("hr");
        var course = (await hr.Workspace())["courses"]!.AsArray().Single(c => (string)c!["id"]! == "culture")!;
        foreach (var url in new[] { "https://vimeo.com/123", "http://youtu.be/abcdefghijk", "https://youtube.com.evil.example/watch?v=abcdefghijk", "javascript:alert(1)" })
        {
            course["videoUrl"] = url;
            await hr.Fails(Put, "/api/courses/culture", course, 400, "YouTube");
        }
        course["videoUrl"] = "https://www.youtube.com/watch?v=abcdefghijk";
        course["orgUnits"] = new JsonArray("ไม่มีจริง");
        await hr.Fails(Put, "/api/courses/culture", course, 400, "หน่วยงาน");
        course["orgUnits"] = new JsonArray("ฝ่ายขาย");
        await hr.Put("/api/courses/culture", course);

        await hr.Post("/api/demo/manpower");
        await hr.Post($"{On("mp-1013")}/confirm", new { templateId = "tech" });
        Assert.Equal(["org", "rules", "safety", "systems", "benefit", "job-it"], (await hr.Case("mp-1013")).Tasks.Where(t => t.CourseId is not null).OrderBy(t => t.Due).Select(t => t.CourseId!));
        await (await api.As($"hire:{Fon}")).Fails(Post, $"{On(Fon)}/courses/job-it/attempts", new { answers = new[] { 1, 2, 0 } }, 404);
        Assert.Empty((await (await api.As("manager")).Case(Jay)).Quizzes.SelectMany(q => q.History));
        Assert.Equal(2, (await hr.Case(Jay)).Quizzes.Single(q => q.CourseId == "rules").History.Count);
    }

    [Fact]
    public async Task หัวหน้าตอบกลับแล้วปิดงานได้()
    {
        var (manager, fon) = (await api.As("manager"), await api.As($"hire:{Fon}"));
        var goal = (await fon.Case(Fon)).Goals.First(g => g.Status != GoalState.Confirmed).Id;
        var path = $"{On(Fon)}/goals/{goal}";
        await fon.Post($"{path}/updates", new { progress = 75, text = "เกือบเสร็จ", blocked = "เข้าเครื่องไม่ได้" });
        await manager.Post($"{path}/updates", new { text = "รับทราบ" });
        Assert.Equal(GoalState.Doing, (await fon.Case(Fon)).Goals.Single(g => g.Id == goal).Status); // ตอบอย่างเดียวไม่ปิด
        await fon.Fails(Post, $"{path}/decision", new { accept = true, text = "ปิดเอง" }, 403);
        await manager.Post($"{path}/decision", new { accept = true, text = "ใช้เท่านี้ได้" });
        var closed = (await fon.Case(Fon)).Goals.Single(g => g.Id == goal);
        Assert.Equal((GoalState.Confirmed, 100, "ใช้เท่านี้ได้"), (closed.Status, closed.Progress, closed.Updates[^1].Text));
        await manager.Fails(Post, $"{path}/decision", new { accept = true, text = "ซ้ำ" }, 400, "ยืนยันงานนี้แล้ว");
        await manager.Post($"{On(Palm)}/goals", new { day = 30, title = "งานก่อนเริ่ม", due = "2027-02-10" });
        var early = (await manager.Case(Palm)).Goals[0].Id;
        await manager.Fails(Post, $"{On(Palm)}/goals/{early}/decision", new { accept = true, text = "x" }, 400, "เช็กอิน");
    }

    [Fact]
    public async Task เพิ่มและลบหลักสูตร()
    {
        var hr = await api.As("hr");
        var quiz = new[] { new { text = "ถาม", choices = new[] { "ก", "ข" }, answer = 1 } };
        object New(string id, string[] units, string title = "ความรู้ใหม่") => new { id, title, category = "tools", minutes = 5, orgUnits = units, content = new[] { "เนื้อหา" }, quiz };
        await (await api.As("manager")).Fails(Put, "/api/courses/course-new", New("course-new", []), 403);
        await hr.Fails(Put, "/api/courses/course-new", New("course-new", [], " "), 400, "ตั้งชื่อ");
        await hr.Fails(Put, "/api/courses/course-new", New("course-new", ["ไม่มีจริง"]), 400, "หน่วยงาน");
        await hr.Put("/api/courses/course-new", New("course-new", []));
        await hr.Fails(Put, "/api/courses/course-new", New("course-new", []), 409);
        await hr.Put("/api/courses/course-sales", New("course-sales", ["ฝ่ายขาย"]));
        Assert.All((await hr.Workspace())["templates"]!.AsArray(), t => Assert.Contains(t!["items"]!.AsArray(), i => (string?)i!["courseId"] == "course-new"));

        await hr.Post("/api/demo/manpower");
        await hr.Post($"{On("mp-1013")}/confirm", new { templateId = "tech" });
        var tasks = (await hr.Case("mp-1013")).Tasks;
        Assert.Contains(tasks, t => t.CourseId == "course-new");
        Assert.DoesNotContain(tasks, t => t.CourseId == "course-sales");
        Assert.DoesNotContain((await hr.Case(Jay)).Tasks, t => t.CourseId == "course-new");

        var stale = (await hr.Workspace())["templates"]![0]!;
        await (await api.As("manager")).Fails(HttpMethod.Delete, "/api/courses/course-new", null, 403);
        await hr.Delete("/api/courses/course-new");
        await hr.Fails(HttpMethod.Delete, "/api/courses/course-new", null, 404);
        await hr.Fails(Put, "/api/courses/course-new", New("course-new", []), 404);
        await hr.Fails(Put, $"/api/checklist-templates/{stale["id"]}", stale, 400, "ไม่พบบทเรียน");
        Assert.DoesNotContain((await hr.Case("mp-1013")).Tasks, t => t.CourseId == "course-new");

        // คนที่ผ่านแล้วไม่เสียผลสอบ
        var before = await hr.Case(Jay);
        Assert.Equal(TaskState.Done, before.Tasks.Single(t => t.CourseId == "rules").Status);
        await hr.Delete("/api/courses/rules");
        var after = await hr.Case(Jay);
        Assert.Equal(TaskState.Done, after.Tasks.Single(t => t.CourseId == "rules").Status);
        Assert.Equal(before.Quizzes.Single(q => q.CourseId == "rules").History.Count, after.Quizzes.Single(q => q.CourseId == "rules").History.Count);
        var w = await hr.Workspace();
        Assert.True((bool)w["courses"]!.AsArray().Single(c => (string)c!["id"]! == "rules")!["archived"]!);
        Assert.DoesNotContain(w["templates"]!.AsArray().SelectMany(t => t!["items"]!.AsArray()), i => (string?)i!["courseId"] == "rules");
    }

    [Fact]
    public async Task อีเมลสรุปวันละฉบับต่อคน()
    {
        async Task<int> Queue()
        {
            await using var scope = api.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<DigestService>().Queue();
            return await api.Db(db => db.Notifications.CountAsync(n => n.DedupeKey.StartsWith("digest:")));
        }
        var first = await Queue();
        Assert.True(first > 3);
        Assert.Equal(first, await Queue());
        Assert.Contains("เจตนิพัทธ์ บุญมา", await api.LastMail("manager@example.com"));
        await api.Today(new DateOnly(2027, 1, 6));
        Assert.True(await Queue() > first);
    }
}

public class WithoutDemo : ApiFixture { public override bool Demo => false; }

public class ProductionLikeTests(WithoutDemo api) : IClassFixture<WithoutDemo>
{
    [Fact]
    public async Task ปิดโหมดสาธิตแล้วไม่มีทางลัดและไม่มีคนสมมติ()
    {
        var a = api.Anonymous();
        await a.Fails(HttpMethod.Post, "/api/demo/login", new { key = "hr" }, 404);
        await a.Fails(HttpMethod.Post, "/api/demo/date", new { date = "2027-01-01" }, 404);
        await a.Fails(HttpMethod.Post, "/api/demo/reset", null, 404);
        Assert.Contains("\"enabled\":false", await (await a.Raw(HttpMethod.Get, "/api/demo")).Content.ReadAsStringAsync());
        var login = await a.Raw(HttpMethod.Post, "/api/auth/login", new { email = "first@example.com", password = ApiFixture.Password });
        Assert.Contains("secure", login.Headers.GetValues("Set-Cookie").Last(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal((0, 1), await api.Db(async db => (await db.Cases.CountAsync(), await db.Users.CountAsync())));
    }

    [Fact]
    public void เปิดโหมดสาธิตในProductionแล้วไม่ยอมเริ่ม()
    {
        using var broken = new ApiFixture().WithWebHostBuilder(b => b.UseSetting("environment", "Production"));
        Assert.ThrowsAny<InvalidOperationException>(() => broken.Server);
    }
}

/// <summary>ฐานข้อมูลที่ใช้งานอยู่ก่อนรอบนี้ต้องอัปเดตได้โดยข้อมูลเดิมไม่หาย</summary>
public class MigrationTests
{
    [Fact]
    public async Task ฐานข้อมูลเดิมอัปเดตได้()
    {
        var cipher = new Cipher(new Microsoft.Extensions.Configuration.ConfigurationBuilder().AddInMemoryCollection([new("App:EncryptionKey", Convert.ToBase64String(new byte[32]))]).Build());
        var options = new DbContextOptionsBuilder<OnboardingDb>().UseNpgsql($"{Environment.GetEnvironmentVariable("TEST_DB")};Database=m_{Guid.NewGuid():N}").Options;
        await using var db = new OnboardingDb(options, cipher);
        await db.GetService<Microsoft.EntityFrameworkCore.Migrations.IMigrator>().MigrateAsync("Initial");
        await db.Database.ExecuteSqlRawAsync("""
            insert into employees (id, manpower_id, name, email, phone, position, org_unit, workplace, location, employment, manager_name, start_date) values ('a','A','เดิม','a@example.com','','x','ฝ่ายขาย','Office','x','x','x','2027-01-01');
            insert into onboarding_records (id, check_in_code, received_on, checked_in_on) values ('a','A','2027-01-01','2027-01-01');
            insert into goals (id, case_id, day, title, status) values ('00000000-0000-4000-8000-000000000001','a',30,'เป้าเดิม','Doing');
            insert into follow_ups (case_id, day, adapt, clarity, satisfaction, issue, answered_on, manager_note, noted_on) values ('a',7,4,3,5,'ปัญหาเดิม','2027-01-07','บันทึกเดิม','2027-01-08');
            insert into training_courses (id, title, minutes, content, quiz, revision, position) values ('systems','x',1,array['x'],'[]',3,0);
            """);
        await db.Database.MigrateAsync();
        var c = await db.FullCases.AsNoTracking().SingleAsync();
        var goal = c.Goals.Single();
        Assert.Equal((50, new DateOnly(2027, 1, 30), new DateOnly(2027, 1, 1)), (goal.Progress, goal.Due, goal.SetOn));
        var round = Visibility.View(new Actor(Guid.Empty, "HR", RoleKind.Hr, null, [], null), c)!.FollowUps.Single();
        Assert.Equal((3, 4, 5, null), (round.Answers!.Clarity, round.Answers.Adapt, round.Answers.Satisfaction, round.Answers.Support));
        Assert.Equal(("ปัญหาเดิม", "บันทึกเดิม", null), (round.Issue, round.Review!.Note, round.Review.Scores));
        Assert.Equal(CourseCategory.Tools, (await db.Courses.SingleAsync()).Category);
    }
}
