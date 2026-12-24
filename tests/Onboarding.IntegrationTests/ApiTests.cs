using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Onboarding.Infrastructure.Persistence;

namespace Onboarding.IntegrationTests;

public partial class ApiTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

    private HttpClient NewClient() => factory.CreateClient(new WebApplicationFactoryClientOptions { HandleCookies = true, AllowAutoRedirect = false });

    private static string Event(string type, string employeeId, Guid? eventId = null, DateOnly? start = null, DateTimeOffset? occurredAt = null, string email = "newhire@example.com", string location = "OFFICE") =>
        JsonSerializer.Serialize(new
        {
            eventId = eventId ?? Guid.NewGuid(),
            eventType = type,
            occurredAt = occurredAt ?? DateTimeOffset.UtcNow,
            employee = new { employeeId, titleTh = "นางสาว", firstNameTh = "ทดสอบ", lastNameTh = employeeId, email, phone = "0800000000" },
            job = new
            {
                employmentType = "PERMANENT", departmentCode = "IT-DEV", departmentName = "พัฒนาระบบ", positionCode = "DEV", positionName = "Developer",
                supervisorEmployeeId = "EMP-2019-0033", supervisorEmail = "it.lead@example.com", startDate = (start ?? Today.AddDays(21)).ToString("yyyy-MM-dd"),
                hiredAt = Today.ToString("yyyy-MM-dd"), manpowerRequestId = "MPR-T", workLocationType = location,
            },
        });

    private async Task<HttpResponseMessage> PostEvent(string json, string key = ApiFactory.ApiKey)
    {
        using var client = NewClient();
        var req = new HttpRequestMessage(HttpMethod.Post, "/api/integrations/manpower/events") { Content = new StringContent(json, Encoding.UTF8, "application/json") };
        req.Headers.Add("X-Api-Key", key);
        return await client.SendAsync(req);
    }

    private async Task<Guid> CreateCase(string employeeId, string email, string location = "OFFICE")
    {
        var res = await PostEvent(Event("hire.confirmed", employeeId, email: email, location: location));
        Assert.Equal(HttpStatusCode.Accepted, res.StatusCode);
        var body = await res.Content.ReadFromJsonAsync<JsonObject>();
        return Guid.Parse(body!["caseId"]!.GetValue<string>());
    }

    private async Task<HttpClient> StaffClient(string employeeId)
    {
        var client = NewClient();
        var res = await client.PostAsJsonAsync("/api/auth/dev-login", new { employeeId });
        res.EnsureSuccessStatusCode();
        return client;
    }

    /// <summary>Signs in as the new hire exactly like a real one: take the link from the queued welcome email.</summary>
    private async Task<HttpClient> NewHireClient(Guid caseId)
    {
        string html;
        using (var scope = factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
            html = (await db.Notifications.FirstAsync(n => n.CaseId == caseId && n.Type == "WELCOME")).BodyHtml;
        }
        var token = Uri.UnescapeDataString(TokenRegex().Match(html).Groups[1].Value);
        var client = NewClient();
        var res = await client.PostAsJsonAsync("/api/auth/magic-link/verify", new { token });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        // single use
        using var other = NewClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await other.PostAsJsonAsync("/api/auth/magic-link/verify", new { token })).StatusCode);
        return client;
    }

    [GeneratedRegex("token=([A-Za-z0-9_%\\-]+)")]
    private static partial Regex TokenRegex();

    [Fact]
    public async Task Rejects_wrong_api_key_with_401()
    {
        var res = await PostEvent(Event("hire.confirmed", "EMP-T-401"), key: "wrong");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Rejects_invalid_payload_with_400()
    {
        var res = await PostEvent("""{"eventId":"7f3c2a1e-9b4d-4e8a-a1c2-5d6e7f8a9b0c","eventType":"hire.unknown","occurredAt":"2026-12-22T09:15:00+07:00","employee":{"employeeId":"X"}}""");
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task Duplicate_event_is_accepted_once_and_conflicting_create_is_409()
    {
        var eventId = Guid.NewGuid();
        var json = Event("hire.confirmed", "EMP-T-DUP", eventId);
        Assert.Equal(HttpStatusCode.Accepted, (await PostEvent(json)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await PostEvent(json)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await PostEvent(Event("hire.confirmed", "EMP-T-DUP"))).StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
        Assert.Equal(1, await db.Cases.CountAsync(c => c.EmployeeId == "EMP-T-DUP"));
        Assert.True(await db.Tasks.CountAsync(t => t.Case!.EmployeeId == "EMP-T-DUP") >= 10);
    }

    [Fact]
    public async Task Start_date_change_moves_only_unfinished_tasks_and_stale_events_are_ignored()
    {
        var caseId = await CreateCase("EMP-T-MOVE", "move@example.com");
        using var hr = await StaffClient("EMP-2010-0001");
        var detail = await hr.GetFromJsonAsync<JsonObject>($"/api/cases/{caseId}");
        var tasks = detail!["tasks"]!.AsArray();
        var hrTask = tasks.First(t => t!["assigneeRole"]!.GetValue<string>() == "HR")!;
        var hrTaskId = hrTask["id"]!.GetValue<string>();
        var doneDue = hrTask["dueDate"]!.GetValue<string>();
        (await hr.PatchAsJsonAsync($"/api/tasks/{hrTaskId}", new { status = "DONE" })).EnsureSuccessStatusCode();

        var newStart = Today.AddDays(35);
        Assert.Equal(HttpStatusCode.Accepted, (await PostEvent(Event("hire.start_date_changed", "EMP-T-MOVE", start: newStart))).StatusCode);

        var after = await hr.GetFromJsonAsync<JsonObject>($"/api/cases/{caseId}");
        Assert.Equal(newStart.ToString("yyyy-MM-dd"), after!["startDate"]!.GetValue<string>());
        var afterTasks = after["tasks"]!.AsArray();
        Assert.Equal(doneDue, afterTasks.First(t => t!["id"]!.GetValue<string>() == hrTaskId)!["dueDate"]!.GetValue<string>());
        var it = afterTasks.First(t => t!["title"]!.GetValue<string>() == "เตรียม Notebook")!;
        Assert.True(DateOnly.Parse(it["dueDate"]!.GetValue<string>()) > Today.AddDays(25));

        // Older event arrives late → logged, not applied
        var stale = Event("hire.start_date_changed", "EMP-T-MOVE", start: Today.AddDays(5), occurredAt: DateTimeOffset.UtcNow.AddHours(-3));
        Assert.Equal(HttpStatusCode.Accepted, (await PostEvent(stale)).StatusCode);
        var final = await hr.GetFromJsonAsync<JsonObject>($"/api/cases/{caseId}");
        Assert.Equal(newStart.ToString("yyyy-MM-dd"), final!["startDate"]!.GetValue<string>());
    }

    [Fact]
    public async Task New_hire_cannot_open_another_new_hires_case()
    {
        var a = await CreateCase("EMP-T-A", "a@example.com");
        var b = await CreateCase("EMP-T-B", "b@example.com");
        using var clientA = await NewHireClient(a);

        Assert.Equal(HttpStatusCode.OK, (await clientA.GetAsync($"/api/cases/{a}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await clientA.GetAsync($"/api/cases/{b}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await clientA.GetAsync($"/api/cases/{b}/timeline")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await clientA.GetAsync("/api/cases")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await clientA.GetAsync("/api/dashboard/summary")).StatusCode);

        var me = await clientA.GetFromJsonAsync<JsonObject>("/api/newhire/me");
        Assert.Equal(a.ToString(), me!["caseId"]!.GetValue<string>());

        // Cannot touch B's tasks either
        using var hr = await StaffClient("EMP-2010-0001");
        var bTask = (await hr.GetFromJsonAsync<JsonObject>($"/api/cases/{b}"))!["tasks"]!.AsArray().First(t => t!["assigneeRole"]!.GetValue<string>() == "NEW_HIRE")!["id"]!.GetValue<string>();
        Assert.Equal(HttpStatusCode.NotFound, (await clientA.PatchAsJsonAsync($"/api/tasks/{bTask}", new { status = "DONE" })).StatusCode);
    }

    [Fact]
    public async Task Team_member_sees_team_tasks_but_not_the_case()
    {
        var caseId = await CreateCase("EMP-T-IT", "it@example.com");
        using var it = await StaffClient("EMP-2017-0010");
        Assert.Equal(HttpStatusCode.NotFound, (await it.GetAsync($"/api/cases/{caseId}")).StatusCode);

        var mine = await it.GetFromJsonAsync<JsonArray>("/api/tasks/mine");
        var notebook = mine!.First(t => t!["task"]!["caseId"]!.GetValue<string>() == caseId.ToString() && t["task"]!["title"]!.GetValue<string>() == "เตรียม Notebook")!;
        var res = await it.PatchAsJsonAsync($"/api/tasks/{notebook["task"]!["id"]!.GetValue<string>()}", new { status = "DONE" });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);

        // IT cannot change the due date (HR only)
        var due = await it.PatchAsJsonAsync($"/api/tasks/{notebook["task"]!["id"]!.GetValue<string>()}", new { dueDate = Today.AddDays(3).ToString("yyyy-MM-dd") });
        Assert.Equal(HttpStatusCode.Forbidden, due.StatusCode);
    }

    [Fact]
    public async Task Profile_task_needs_attachment_and_unlocks_dependent_tasks()
    {
        var caseId = await CreateCase("EMP-T-DOC", "doc@example.com", location: "SITE");
        using var nh = await NewHireClient(caseId);
        var home = await nh.GetFromJsonAsync<JsonObject>("/api/newhire/me");
        var profileTask = home!["myTasks"]!.AsArray().First(t => t!["actionType"]!.GetValue<string>() == "PROFILE_FORM")!["id"]!.GetValue<string>();

        // Renamed executable is rejected by content sniffing
        var bad = new MultipartFormDataContent { { new ByteArrayContent("MZ-not-a-pdf"u8.ToArray()), "file", "photo.pdf" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await nh.PostAsync($"/api/tasks/{profileTask}/attachments", bad)).StatusCode);

        var profile = new { nickname = "เทส", address = "กรุงเทพฯ", emergencyContactName = "แม่", emergencyContactPhone = "0811111111", shirtSize = "M", shoeSize = "40", needsParking = false, acceptPrivacy = true, submit = true };
        var noFile = await nh.PutAsJsonAsync("/api/newhire/me/profile", profile);
        Assert.Equal(HttpStatusCode.Conflict, noFile.StatusCode);

        var png = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 };
        var file = new ByteArrayContent(png);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        var form = new MultipartFormDataContent { { file, "file", "photo.png" }, { new StringContent("PHOTO"), "category" } };
        Assert.Equal(HttpStatusCode.Created, (await nh.PostAsync($"/api/tasks/{profileTask}/attachments", form)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await nh.PutAsJsonAsync("/api/newhire/me/profile", profile)).StatusCode);

        using var hr = await StaffClient("EMP-2010-0001");
        var tasks = (await hr.GetFromJsonAsync<JsonObject>($"/api/cases/{caseId}"))!["tasks"]!.AsArray();
        Assert.Equal("DONE", tasks.First(t => t!["id"]!.GetValue<string>() == profileTask)!["status"]!.GetValue<string>());
        var card = tasks.First(t => t!["title"]!.GetValue<string>() == "ทำบัตรพนักงานจากรูปที่อัปโหลด")!;
        Assert.False(card["isBlocked"]!.GetValue<bool>());
        Assert.Equal("SKIPPED", tasks.First(t => t!["actionType"]!.GetValue<string>() == "PARKING_REQUEST")!["status"]!.GetValue<string>());
        Assert.Contains(tasks, t => t!["isSiteSafetyGate"]!.GetValue<bool>());
    }

    [Fact]
    public async Task Hr_can_cancel_case_and_open_tasks_are_closed()
    {
        var caseId = await CreateCase("EMP-T-CXL", "cxl@example.com");
        using var hr = await StaffClient("EMP-2010-0001");
        var res = await hr.PostAsJsonAsync($"/api/cases/{caseId}/cancel", new { reason = "ผู้สมัครปฏิเสธ" });
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var detail = await res.Content.ReadFromJsonAsync<JsonObject>();
        Assert.Equal("CANCELLED", detail!["status"]!.GetValue<string>());
        Assert.DoesNotContain(detail["tasks"]!.AsArray(), t => t!["status"]!.GetValue<string>() is "TODO" or "IN_PROGRESS");

        using var it = await StaffClient("EMP-2017-0010");
        Assert.Equal(HttpStatusCode.Forbidden, (await it.PostAsJsonAsync($"/api/cases/{caseId}/cancel", new { reason = "x" })).StatusCode);
    }

    [Fact]
    public async Task Magic_link_request_answers_the_same_for_unknown_email()
    {
        using var client = NewClient();
        var known = await client.PostAsJsonAsync("/api/auth/magic-link", new { email = "a@example.com" });
        var unknown = await client.PostAsJsonAsync("/api/auth/magic-link", new { email = "nobody@example.com" });
        Assert.Equal(known.StatusCode, unknown.StatusCode);
        Assert.Equal(await known.Content.ReadAsStringAsync(), await unknown.Content.ReadAsStringAsync());
    }
}
