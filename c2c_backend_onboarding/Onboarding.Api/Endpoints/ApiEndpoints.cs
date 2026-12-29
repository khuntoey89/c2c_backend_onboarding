using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;
using Onboarding.Api.Services;

namespace Onboarding.Api.Endpoints;

public static class ApiEndpoints
{
    record LoginInput(string Email, string Password);
    record EmailInput(string Email);
    record EmailCodeInput(string Email, string Code);
    record CodeInput(string Code);
    record TemplateInput(string TemplateId);
    record StartDateInput(DateOnly StartDate);
    record ReasonInput(string Reason);
    record TaskInput(string Title, Department Department, DateOnly Due);
    record TaskPatch(TaskState Status, string? Reason = null);
    record BuddyInput(string Buddy);
    record TeachingInput(DateOnly Date, string Topic, string Trainer);
    record AnswersInput(AnswersDto Answers, List<ProblemArea>? Areas = null, string? Issue = null, string? Suggestion = null);
    record RoundReviewInput(ReviewScoresDto Scores, string? Note = null, string? Next = null);
    record EvaluationInput(ScoresDto Scores, string Comment, bool RecommendPass);
    record ConfirmInput(bool Passed);
    record ReviewInput(bool Approve, string? Reason = null);
    record QuizInput(List<int?> Answers);
    record PolicyInput(int Version);
    record PolicyBody(List<string> Body);
    record GoalInput(int Day, string Title, DateOnly Due, string? Detail = null);
    record GoalReport(string Text, int? Progress = null, string? Blocked = null, string? Next = null);
    record GoalDecision(bool Accept, string? Text = null);
    record HelpInput(RequestKind Kind, RoleKind To, string Text, Guid? GoalId = null);
    record MessageInput(string Text);
    record DateInput(DateOnly Date);
    record DemoLogin(string Key);

    public static void MapApi(this WebApplication app)
    {
        app.MapGet("/api/health", async (OnboardingDb db) => await db.Database.CanConnectAsync() ? Results.Ok(new { status = "ok" }) : Results.StatusCode(503));
        MapAuth(app.MapGroup("/api").RequireRateLimiting("auth"));
        MapIntegration(app);
        MapDemo(app);

        var api = app.MapGroup("/api").RequireAuthorization();
        api.MapGet("/workspace", (ContentService s) => s.Load());

        api.MapPatch("/employees/{id}", (string id, EmployeePatch d, CaseCommands s) => s.UpdateEmployee(id, d));
        api.MapPut("/employees/{id}/additional-info", (string id, ProfileDto d, CaseCommands s) => s.SaveProfile(id, d));

        var one = api.MapGroup("/onboarding/{id}");
        one.MapPost("/open", (string id, CaseCommands s) => s.Open(id));
        one.MapPost("/confirm", (string id, TemplateInput d, CaseCommands s) => s.ConfirmReview(id, d.TemplateId));
        one.MapPost("/invitation", (string id, CaseCommands s) => s.ResendInvitation(id));
        one.MapPut("/start-date", (string id, StartDateInput d, CaseCommands s) => s.ChangeStartDate(id, d.StartDate));
        one.MapPost("/cancel", (string id, ReasonInput d, CaseCommands s) => s.Cancel(id, d.Reason));
        one.MapPut("/buddy", (string id, BuddyInput d, CaseCommands s) => s.AssignBuddy(id, d.Buddy));
        one.MapPost("/tasks", (string id, TaskInput d, CaseCommands s) => s.AddTask(id, d.Title, d.Department, d.Due));
        one.MapPatch("/tasks/{task}", (string id, string task, TaskPatch d, CaseCommands s) => s.UpdateTask(id, task, d.Status, d.Reason));
        one.MapPost("/teaching-sessions", (string id, TeachingInput d, CaseCommands s) => s.AddTeaching(id, d.Date, d.Topic, d.Trainer));
        one.MapDelete("/teaching-sessions/{session:guid}", (string id, Guid session, CaseCommands s) => s.RemoveTeaching(id, session));
        one.MapPost("/goals", (string id, GoalInput d, CaseCommands s) => s.SaveGoal(id, null, d.Day, d.Title, d.Detail, d.Due));
        one.MapPut("/goals/{goal:guid}", (string id, Guid goal, GoalInput d, CaseCommands s) => s.SaveGoal(id, goal, d.Day, d.Title, d.Detail, d.Due));
        one.MapPost("/goals/{goal:guid}/updates", (string id, Guid goal, GoalReport d, CaseCommands s) => s.ReportGoal(id, goal, d.Progress, d.Text, d.Blocked, d.Next));
        one.MapPost("/goals/{goal:guid}/decision", (string id, Guid goal, GoalDecision d, CaseCommands s) => s.DecideGoal(id, goal, d.Accept, d.Text));
        one.MapPost("/requests", (string id, HelpInput d, CaseCommands s) => s.AskForHelp(id, d.Kind, d.To, d.Text, d.GoalId));
        one.MapPost("/requests/{request:guid}/messages", (string id, Guid request, MessageInput d, CaseCommands s) => s.ReplyRequest(id, request, d.Text));
        one.MapPost("/requests/{request:guid}/close", (string id, Guid request, CaseCommands s) => s.CloseRequest(id, request));
        one.MapDelete("/goals/{goal:guid}", (string id, Guid goal, CaseCommands s) => s.RemoveGoal(id, goal));
        one.MapPut("/follow-ups/{day:int}/answers", (string id, int day, AnswersInput d, CaseCommands s) => s.AnswerFollowUp(id, day, d.Answers, d.Areas ?? [], d.Issue, d.Suggestion));
        one.MapPut("/follow-ups/{day:int}/review", (string id, int day, RoundReviewInput d, CaseCommands s) => s.ReviewRound(id, day, d.Scores, d.Note, d.Next));
        one.MapPost("/follow-ups/{day:int}/resolve", (string id, int day, CaseCommands s) => s.ResolveIssue(id, day));
        one.MapPost("/evaluation", (string id, EvaluationInput d, CaseCommands s) => s.SubmitEvaluation(id, d.Scores, d.Comment, d.RecommendPass));
        one.MapPost("/evaluation/confirm", (string id, ConfirmInput d, CaseCommands s) => s.ConfirmProbation(id, d.Passed));
        one.MapPost("/policies/{policy}/accept", (string id, string policy, PolicyInput d, CaseCommands s) => s.AcceptPolicy(id, policy, d.Version));
        one.MapPost("/courses/{course}/attempts", (string id, string course, QuizInput d, CaseCommands s) => s.SubmitQuiz(id, course, d.Answers));
        one.MapPost("/contract", (string id, IFormFile file, CaseCommands s) => s.IssueContract(id, file)).DisableAntiforgery();
        one.MapGet("/contract", async (string id, CaseCommands s) => Download(await s.OpenFile(id, null)));
        one.MapPost("/documents/{type}", (string id, string type, IFormFile file, CaseCommands s) => s.UploadDocument(id, Doc(type), file)).DisableAntiforgery();
        one.MapGet("/documents/{type}", async (string id, string type, CaseCommands s) => Download(await s.OpenFile(id, Doc(type))));
        one.MapPatch("/documents/{type}/review", (string id, string type, ReviewInput d, CaseCommands s) => s.ReviewDocument(id, Doc(type), d.Approve, d.Reason));
        api.MapPost("/onboarding/check-in", async (CodeInput d, CaseCommands s) => new { name = await s.CheckIn(d.Code) });

        api.MapPut("/checklist-templates/{id}", (string id, TemplateDto d, ContentService s) => s.SaveTemplate(id, d));
        api.MapDelete("/checklist-templates/{id}", (string id, ContentService s) => s.DeleteTemplate(id));
        api.MapPut("/courses/{id}", (string id, CourseDto d, ContentService s) => s.SaveCourse(id, d));
        api.MapDelete("/courses/{id}", (string id, ContentService s) => s.DeleteCourse(id));
        api.MapPost("/policies/{id}/versions", (string id, PolicyBody d, ContentService s) => s.PublishPolicy(id, d.Body));
        api.MapPut("/settings", (SettingsDto d, ContentService s) => s.SaveSettings(d));
    }

    static void MapAuth(RouteGroupBuilder api)
    {
        api.MapPost("/auth/login", (LoginInput d, AuthService s) => s.Login(d.Email, d.Password));
        api.MapPost("/auth/otp", (EmailInput d, AuthService s) => s.RequestCode(d.Email));
        api.MapPost("/auth/otp/verify", (EmailCodeInput d, AuthService s) => s.VerifyCode(d.Email, d.Code));
        api.MapPost("/auth/logout", (AuthService s) => s.Logout());
        api.MapGet("/invitations/{token}", async (string token, AuthService s) =>
        {
            var c = await s.FindInvite(token);
            return new { name = c.Employee.Name, position = c.Employee.Position, email = MaskEmail(c.Employee.Email), ready = c.ReviewedOn is not null };
        });
        api.MapPost("/invitations/{token}/otp", (string token, AuthService s) => s.RequestInviteCode(token));
        api.MapPost("/invitations/{token}/verify", (string token, CodeInput d, AuthService s) => s.VerifyInviteCode(token, d.Code));
    }

    /// <summary>ระบบ Manpower เรียกด้วย API key ไม่ใช้ cookie</summary>
    static void MapIntegration(WebApplication app)
    {
        var api = app.MapGroup("/api/integration").RequireRateLimiting("integration").AddEndpointFilter(async (context, next) =>
        {
            var expected = context.HttpContext.RequestServices.GetRequiredService<IOptions<AppOptions>>().Value.ManpowerApiKey;
            var given = context.HttpContext.Request.Headers["X-Api-Key"].ToString();
            if (expected.Length < 24 || !CryptographicOperations.FixedTimeEquals(SHA256.HashData(Encoding.UTF8.GetBytes(given)), SHA256.HashData(Encoding.UTF8.GetBytes(expected))))
                return Results.Json(new { message = "API key ไม่ถูกต้อง" }, statusCode: 401);
            return await next(context);
        });
        api.MapPost("/employees", async (ManpowerDto d, ManpowerService s) =>
        {
            var (id, created) = await s.Receive(d);
            return Results.Json(new { onboardingId = id, created }, statusCode: created ? 201 : 200);
        });
        api.MapGet("/employees/{manpowerId}", async (string manpowerId, OnboardingDb db) =>
            await db.Cases.AnyAsync(c => c.Employee.ManpowerId == manpowerId) ? Results.Ok(new { received = true }) : Results.NotFound(new { message = "ยังไม่ได้รับข้อมูลคนนี้" }));
    }

    /// <summary>เครื่องมือสาธิต ถ้าไม่ได้เปิดโหมดสาธิต ที่อยู่เหล่านี้จะไม่มีอยู่เลย</summary>
    static void MapDemo(WebApplication app)
    {
        var options = app.Services.GetRequiredService<IOptions<DemoOptions>>().Value;
        app.MapGet("/api/demo", async (OnboardingDb db, Clock clock) => options.Enabled
            ? (object)new { enabled = true, mailUrl = options.MailUrl, today = await clock.Today(), hires = await db.Employees.OrderBy(e => e.ManpowerId).Select(e => new { id = e.Id, name = e.Name, position = e.Position }).ToListAsync() }
            : new { enabled = false, mailUrl = "", hires = Array.Empty<object>() });
        if (!options.Enabled) return;

        var demo = app.MapGroup("/api/demo");
        // คนที่ยังไม่เคยยืนยันตัวตนต้องผ่านลิงก์เชิญก่อน จึงคืนลิงก์แทนการเข้าระบบ
        demo.MapPost("/login", async (DemoLogin d, OnboardingDb db, AuthService auth) =>
        {
            var parts = d.Key.Split(':', 2);
            if (parts is ["hire", var id])
            {
                var invite = (await db.Invitations.AsNoTracking().Where(i => i.CaseId == id && i.RevokedAt == null).ToListAsync()).MaxBy(i => i.CreatedAt) ?? throw new RuleException("ไม่พบพนักงานคนนี้", 404);
                if (invite.AcceptedOn is null) { await auth.Logout(); return new { href = $"/invite/{invite.Token}" }; }
                await auth.StartSession(await db.Users.AsNoTracking().FirstAsync(u => u.CaseId == id));
                return new { href = "/me" };
            }
            var department = parts is ["team", var name] && Enum.TryParse<Department>(name, true, out var found) ? found : (Department?)null;
            var role = department is not null ? RoleKind.Team : Enum.TryParse<RoleKind>(parts[0], true, out var kind) ? kind : throw new RuleException("ไม่พบบทบาทนี้", 404);
            var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Role == role && u.Department == department) ?? throw new RuleException("ไม่พบบทบาทนี้", 404);
            await auth.StartSession(user);
            return new { href = role == RoleKind.Team ? $"/team/{parts[1]}" : $"/{parts[0]}" };
        });
        demo.MapPost("/date", (DateInput d, Clock clock) => d.Date.Year is < 2020 or > 2100 ? throw new RuleException("เลือกปีระหว่าง 2020 ถึง 2100") : clock.SetDemoDate(d.Date));
        demo.MapPost("/reset", async (Seeder seeder, AuthService auth) => { await auth.Logout(); await seeder.Reset(); });
        demo.MapPost("/manpower", async (OnboardingDb db, ManpowerService manpower, Clock clock, Actor me) =>
        {
            me.Require(RoleKind.Hr);
            var known = await db.Employees.Select(e => e.ManpowerId).ToListAsync();
            var next = Seeder.File.Value.Incoming.FirstOrDefault(p => !known.Contains(p.ManpowerId)) ?? throw new RuleException("ไม่มีพนักงานใหม่รอส่งจาก Manpower แล้ว");
            await manpower.Receive(next with { StartDate = (await clock.Today()).AddDays(14).ToString("yyyy-MM-dd") });
            return new { name = next.Name };
        }).RequireAuthorization();
    }

    static DocType Doc(string type) => Enum.TryParse<DocType>(type, true, out var t) && !int.TryParse(type, out _) ? t : throw new RuleException("ไม่รู้จักเอกสารชนิดนี้", 404);

    static IResult Download((Stream Stream, string Type, string Name)? file) => file is { } f ? Results.File(f.Stream, f.Type, f.Name) : Results.NoContent();

    static string MaskEmail(string email)
    {
        var at = email.IndexOf('@');
        return at <= 2 ? $"••{email[at..]}" : $"{email[..2]}{new string('•', at - 2)}{email[at..]}";
    }
}
