using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;

namespace Onboarding.Api.Services;

public record EmployeePatch(string? Name = null, string? Position = null, string? OrgUnit = null, Workplace? Workplace = null, string? Email = null, string? Phone = null, string? Employment = null);

/// <summary>ทุกคำสั่งที่แก้ข้อมูลของพนักงานใหม่หนึ่งคน กติกาและสิทธิ์อยู่ที่นี่ หน้าเว็บเป็นแค่ผู้เรียก</summary>
public class CaseCommands(OnboardingDb db, Actor me, Clock clock, Cipher cipher, FileStorage files, IOptions<AppOptions> app)
{
    /// <summary>ล็อกแถวของคนนี้ก่อนอ่าน คนสองคนที่แก้พร้อมกันจึงทำทีละคนและเห็นข้อมูลล่าสุดเสมอ</summary>
    async Task Change(string id, Func<OnboardingCase, DateOnly, string> change)
    {
        var today = await clock.Today();
        await using var tx = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlAsync($"select 1 from onboarding_records where id = {id} for update");
        var c = await db.FullCases.FirstOrDefaultAsync(x => x.Id == id);
        if (c is null || !me.CanSee(c)) throw new RuleException("ไม่พบข้อมูล หรือบทบาทนี้ไม่มีสิทธิ์ดู", 404);
        if (!c.IsActive()) throw new RuleException("รายการนี้ปิดแล้ว แก้ไขไม่ได้");
        var text = change(c, today);
        if (text.Length > 0) Log(id, today, text);
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }
    void Log(string? id, DateOnly today, string text) => db.Logs.Add(new AuditLog { CaseId = id, On = today, At = DateTime.UtcNow, UserId = me.UserId, By = me.Label, Text = text });

    static string Need(string? value, string problem, int max = 200)
    {
        var text = value?.Trim() ?? "";
        if (text.Length == 0) throw new RuleException(problem);
        return Limit(text, max);
    }
    static string Limit(string? value, int max = 200)
    {
        var text = value?.Trim() ?? "";
        return text.Length > max ? throw new RuleException($"ข้อความยาวเกิน {max} ตัวอักษร") : text;
    }
    static string? Optional(string? value, int max) => Limit(value, max) is { Length: > 0 } text ? text : null;
    static void Reviewed(OnboardingCase c) { if (c.ReviewedOn is null) throw new RuleException("ต้องยืนยันข้อมูลก่อน"); }

    // ---------- HR ----------
    public Task Open(string id)
    {
        me.Require(RoleKind.Hr);
        return Change(id, (c, today) => { if (c.OpenedOn is not null) return ""; c.OpenedOn = today; return "เปิดตรวจข้อมูล"; });
    }

    public async Task UpdateEmployee(string id, EmployeePatch p)
    {
        me.Require(RoleKind.Hr);
        var name = p.Name is null ? null : Need(p.Name, "กรุณาใส่ชื่อ");
        var email = p.Email?.Trim().ToLowerInvariant();
        if (email is not null && (email.Length > 200 || !System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Split('@')[1].Contains('.'))) throw new RuleException("รูปแบบอีเมลไม่ถูกต้อง");
        var directory = await db.Setting<Data.Directory>(Data.Directory.Key);
        if (p.OrgUnit is not null && directory.Unit(p.OrgUnit) is null) throw new RuleException("ไม่พบหน่วยงานนี้");
        if (email is not null && await db.Users.AnyAsync(u => u.Email == email && u.CaseId != id)) throw new RuleException("อีเมลนี้มีบัญชีอื่นใช้อยู่");
        await Change(id, (c, _) =>
        {
            var e = c.Employee;
            var structural = (p.Position ?? e.Position) != e.Position || (p.OrgUnit ?? e.OrgUnit) != e.OrgUnit || (p.Workplace ?? e.Workplace) != e.Workplace || (p.Employment ?? e.Employment) != e.Employment;
            if (structural && c.ReviewedOn is not null) throw new RuleException("ยืนยันข้อมูลแล้ว แก้ตำแหน่ง หน่วยงาน หรือสถานที่ไม่ได้ เพราะงานถูกสร้างไปแล้ว");
            if (p.Workplace is { } w && w != e.Workplace) { e.Workplace = w; e.Location = directory.Locations[w]; }
            (e.Name, e.Email, e.Phone) = (name ?? e.Name, email ?? e.Email, Limit(p.Phone ?? e.Phone, 50));
            (e.Position, e.OrgUnit, e.Employment) = (Need(p.Position ?? e.Position, "กรุณาใส่ตำแหน่ง"), p.OrgUnit ?? e.OrgUnit, Need(p.Employment ?? e.Employment, "กรุณาใส่ประเภทการจ้าง"));
            foreach (var u in db.Users.Where(u => u.CaseId == id).ToList()) (u.Email, u.Name) = (e.Email, e.Name);
            return "แก้ข้อมูลพนักงาน";
        });
    }

    public async Task ConfirmReview(string id, string templateId)
    {
        me.Require(RoleKind.Hr);
        var template = await db.Templates.AsNoTracking().Include(t => t.Items).FirstOrDefaultAsync(t => t.Id == templateId) ?? throw new RuleException("กรุณาเลือกแม่แบบงาน");
        var policies = await db.LatestPolicies();
        var courses = await db.Courses.AsNoTracking().ToListAsync();
        await Change(id, (c, today) =>
        {
            if (c.ReviewedOn is not null) throw new RuleException("ยืนยันข้อมูลไปแล้ว");
            if (db.Users.Any(u => u.Email == c.Employee.Email)) throw new RuleException("อีเมลนี้มีบัญชีอื่นใช้อยู่ กรุณาแก้อีเมลก่อนยืนยัน");
            (c.OpenedOn, c.ReviewedOn, c.TemplateId) = (c.OpenedOn ?? today, today, template.Id);
            c.Tasks.AddRange(Rules.CreateTasks(template, courses, c.Employee));
            c.Acceptances.AddRange(policies.Select(p => new PolicyAcceptance { CaseId = id, PolicyId = p.Id, Version = p.Version }));
            db.Users.Add(new User { Email = c.Employee.Email, Name = c.Employee.Name, Role = RoleKind.Hire, CaseId = id });
            Outbox.Invite(db, c, c.Invite!, app.Value.WebUrl);
            return $"ยืนยันข้อมูลและสร้างงานจากแม่แบบ \"{template.Name}\"";
        });
    }

    /// <summary>ลิงก์เดิมใช้ไม่ได้ทันที</summary>
    public Task ResendInvitation(string id)
    {
        me.Require(RoleKind.Hr);
        return Change(id, (c, _) =>
        {
            Reviewed(c);
            if (c.Invite?.AcceptedOn is not null) throw new RuleException("พนักงานยืนยันตัวตนแล้ว ไม่ต้องส่งลิงก์อีก");
            foreach (var old in c.Invitations.Where(i => i.RevokedAt is null)) old.RevokedAt = DateTime.UtcNow;
            var invite = CaseFactory.NewInvitation(id, Cipher.NewToken(), cipher);
            c.Invitations.Add(invite);
            Outbox.Invite(db, c, invite, app.Value.WebUrl);
            return "ส่งลิงก์เชิญใหม่ ลิงก์เดิมใช้ไม่ได้แล้ว";
        });
    }

    public Task ChangeStartDate(string id, DateOnly start)
    {
        me.Require(RoleKind.Hr);
        return Change(id, (c, today) =>
        {
            if (c.CheckedInOn is not null) throw new RuleException("เริ่มงานแล้ว เปลี่ยนวันไม่ได้");
            if (start < today) throw new RuleException("วันเริ่มงานต้องเป็นวันนี้หรือหลังจากนี้");
            c.Reschedule(start);
            return $"เปลี่ยนวันเริ่มงานเป็น {Dates.FormatLong(start)}";
        });
    }

    public Task Cancel(string id, string? reason)
    {
        me.Require(RoleKind.Hr);
        var why = Need(reason, "กรุณาระบุเหตุผล", 500);
        return Change(id, (c, today) =>
        {
            if (c.CheckedInOn is not null) throw new RuleException("เริ่มงานแล้ว ยกเลิกไม่ได้");
            c.CancelledOn = today;
            foreach (var t in c.Tasks.Where(t => t.IsOpen())) t.Status = TaskState.Cancelled;
            return $"ยกเลิก: {why}";
        });
    }

    public async Task<string> CheckIn(string? code)
    {
        me.Require(RoleKind.Hr);
        var wanted = code?.Trim().ToUpperInvariant() ?? "";
        var found = await db.Cases.AsNoTracking().Where(c => c.CheckInCode == wanted).Select(c => new { c.Id, c.CheckedInOn, c.Employee.Name }).FirstOrDefaultAsync()
            ?? throw new RuleException("ไม่พบรหัสนี้ ลองตรวจตัวเลขอีกครั้ง");
        var already = new RuleException($"{found.Name} เช็กอินไปแล้ว");
        if (found.CheckedInOn is not null) throw already;
        await Change(found.Id, (c, today) =>
        {
            if (c.CheckedInOn is not null) throw already;
            if (c.ReviewedOn is null) throw new RuleException($"ยังไม่ได้ยืนยันข้อมูลของ {found.Name}");
            if (today < c.Employee.StartDate) throw new RuleException($"{found.Name} เริ่มงานวันที่ {Dates.FormatLong(c.Employee.StartDate)}");
            c.CheckedInOn = today;
            return "เช็กอินวันแรก";
        });
        return found.Name;
    }

    public Task AddTask(string id, string? title, Department department, DateOnly due)
    {
        me.Require(RoleKind.Hr);
        var name = Need(title, "กรุณาตั้งชื่องาน");
        return Change(id, (c, today) =>
        {
            Reviewed(c);
            if (due < today) throw new RuleException("กำหนดส่งต้องเป็นวันนี้หรือหลังจากนี้");
            var offset = Dates.Diff(c.Employee.StartDate, due);
            c.Tasks.Add(new TaskItem
            {
                CaseId = id, Key = $"custom-{Guid.NewGuid()}", Title = name, Department = department, Due = due, Offset = offset, Position = c.Tasks.Select(t => t.Position).DefaultIfEmpty(-1).Max() + 1,
                Stage = offset < 0 ? Stage.Prep : offset == 0 ? Stage.Day1 : Stage.Month,
            });
            return $"เพิ่มงาน: {name}";
        });
    }

    public Task ReviewDocument(string id, DocType type, bool approve, string? reason)
    {
        me.Require(RoleKind.Hr);
        var why = approve ? null : Need(reason, "กรุณาบอกเหตุผลที่ต้องส่งใหม่", 500);
        return Change(id, (c, today) =>
        {
            var d = c.CurrentDocuments.First(d => d.Type == type);
            if (d.Status != DocState.Pending) throw new RuleException("เอกสารนี้ไม่ได้รอตรวจ");
            (d.Status, d.Reason, d.ReviewedOn, d.ReviewedBy) = (approve ? DocState.Approved : DocState.Rejected, why, today, me.UserId);
            return approve ? $"อนุมัติ: {Labels.Docs[type]}" : $"ขอให้ส่งใหม่: {Labels.Docs[type]} ({why})";
        });
    }

    public Task ResolveIssue(string id, int day)
    {
        me.Require(RoleKind.Hr);
        return Change(id, (c, today) =>
        {
            var f = c.FollowUps.FirstOrDefault(f => f.Day == day && f.HasProblem()) ?? throw new RuleException("รอบนี้ไม่มีปัญหาที่แจ้ง");
            f.IssueResolvedOn = today;
            return $"จัดการปัญหารอบวันที่ {day} แล้ว";
        });
    }

    public Task ConfirmProbation(string id, bool passed)
    {
        me.Require(RoleKind.Hr);
        return Change(id, (c, today) =>
        {
            if (c.Evaluation is null) throw new RuleException("รอผลประเมินจากหัวหน้างาน");
            if (passed && !c.CanConfirmPass(today)) throw new RuleException("ยืนยันได้เมื่อครบ 119 วัน");
            (c.Result, c.ClosedOn) = (passed ? ProbationResult.Passed : ProbationResult.Failed, today);
            db.Events.Add(new IntegrationEvent
            {
                Direction = "out", Type = "probation.confirmed", Reference = c.Employee.ManpowerId, Status = "pending", CreatedAt = DateTime.UtcNow,
                Payload = System.Text.Json.JsonSerializer.Serialize(new { manpowerId = c.Employee.ManpowerId, result = c.Result, confirmedOn = today }, JsonDefaults.Options),
            });
            return passed ? "ยืนยันผ่านทดลองงาน รอส่งผลให้ Manpower ว่าอัตราเต็มจริง" : "ยืนยันไม่ผ่านทดลองงาน รอส่งผลให้ Manpower";
        });
    }

    // ---------- พนักงานใหม่ ----------
    public Task SaveProfile(string id, ProfileDto p)
    {
        me.Require(RoleKind.Hire);
        var info = new AdditionalInfo
        {
            CaseId = id, Nickname = Need(p.Nickname, "กรุณาใส่ชื่อเล่น", 100), Address = Need(p.Address, "กรุณาใส่ที่อยู่", 500), EmergencyName = Need(p.EmergencyName, "กรุณาใส่ผู้ติดต่อฉุกเฉิน"),
            EmergencyPhone = Need(p.EmergencyPhone, "กรุณาใส่เบอร์ผู้ติดต่อฉุกเฉิน", 50), BankAccount = Need(p.BankAccount, "กรุณาใส่เลขบัญชี", 50),
            ShirtSize = Limit(p.ShirtSize, 20), ShoeSize = Limit(p.ShoeSize, 20), CarPlate = Limit(p.CarPlate, 50),
        };
        return Change(id, (c, _) =>
        {
            if (c.Info is null) c.Info = info; else db.Entry(c.Info).CurrentValues.SetValues(info);
            return "บันทึกข้อมูลส่วนตัว";
        });
    }

    public async Task AcceptPolicy(string id, string policyId, int version)
    {
        me.Require(RoleKind.Hire);
        var title = await db.Policies.Where(p => p.Id == policyId && p.Version == version).Select(p => p.Title).FirstOrDefaultAsync();
        await Change(id, (c, today) =>
        {
            var row = c.CurrentPolicies.FirstOrDefault(p => p.PolicyId == policyId) ?? throw new RuleException("ไม่พบนโยบายนี้", 404);
            if (row.Version != version) throw new RuleException("นโยบายนี้มีเวอร์ชันใหม่ กรุณาอ่านอีกครั้งก่อนยอมรับ", 409);
            if (row.AcceptedOn is not null) return "";
            row.AcceptedOn = today;
            return $"ยอมรับ \"{title}\" เวอร์ชัน {version}";
        });
    }

    public async Task<QuizOutcome> SubmitQuiz(string id, string courseId, List<int?> answers)
    {
        me.Require(RoleKind.Hire);
        var course = await db.Courses.AsNoTracking().FirstOrDefaultAsync(c => c.Id == courseId);
        QuizOutcome? outcome = null;
        await Change(id, (c, today) =>
        {
            if (course is null || c.Tasks.All(t => t.CourseId != courseId)) throw new RuleException("ไม่พบบทเรียนนี้", 404);
            if (c.CheckedInOn is null) throw new RuleException("เริ่มทำแบบทดสอบได้หลังเช็กอินวันแรก");
            if (answers.Count != course.Quiz.Count || answers.Any(a => a is null)) throw new RuleException("กรุณาตอบให้ครบทุกข้อ");
            var score = course.Quiz.Where((q, i) => q.Answer == answers[i]).Count();
            var before = c.Trainings.Where(t => t.CourseId == courseId).ToList();
            var row = new TrainingRecord
            {
                CaseId = id, CourseId = courseId, Attempt = before.Select(t => t.Attempt).DefaultIfEmpty(0).Max() + 1, CourseRevision = course.Revision, Score = score, Total = course.Quiz.Count,
                Passed = score >= Rules.PassScore(course.Quiz.Count), On = today,
            };
            c.Trainings.Add(row);
            if (row.Passed) foreach (var t in c.Tasks.Where(t => t.CourseId == courseId && t.IsOpen())) (t.Status, t.DoneOn) = (TaskState.Done, today);
            // ผ่านแล้วถือว่าผ่านตลอด แม้ทำซ้ำแล้วได้คะแนนน้อยลง
            outcome = new QuizOutcome(score, row.Total, row.Passed || before.Any(t => t.Passed));
            return $"ทำแบบทดสอบ \"{course.Title}\" ได้ {score}/{row.Total}";
        });
        return outcome!;
    }

    public Task AnswerFollowUp(string id, int day, AnswersDto a, List<ProblemArea> areas, string? issue, string? suggestion)
    {
        me.Require(RoleKind.Hire);
        if (!Rules.AnswersFit(day, a)) throw new RuleException("กรุณาตอบให้ครบทุกข้อ");
        var (problem, wish) = (Optional(issue, 1000), Optional(suggestion, 1000));
        return Change(id, (c, today) =>
        {
            if (!Rules.FollowUpDays.Contains(day) || c.Round(day, today) != RoundState.Open) throw new RuleException("รอบนี้ไม่ได้เปิดให้ตอบ");
            var f = Round(c, day);
            (f.Clarity, f.Support, f.Belonging, f.Adapt, f.Autonomy, f.Satisfaction) = (a.Clarity, a.Support, a.Belonging, a.Adapt, a.Autonomy, a.Satisfaction);
            (f.Areas, f.Issue, f.Suggestion, f.AnsweredOn) = (areas.Distinct().Select(x => x.ToString()).ToList(), problem, wish, today);
            return $"ตอบแบบประเมินวันที่ {day}";
        });
    }

    // ---------- เรื่องที่พนักงานขอความช่วยเหลือ เนื้อความไม่ลงประวัติ ----------
    static readonly RoleKind[] Talkers = [RoleKind.Hire, RoleKind.Manager, RoleKind.Hr];

    public Task AskForHelp(string id, RequestKind kind, RoleKind to, string? text, Guid? goal)
    {
        me.Require(RoleKind.Hire);
        if (to is not (RoleKind.Manager or RoleKind.Hr)) throw new RuleException("กรุณาเลือกว่าจะส่งถึงใคร");
        var body = Need(text, "กรุณาเขียนสิ่งที่ต้องการ", 2000);
        return Change(id, (c, today) =>
        {
            if (goal is { } g) FindGoal(c, g);
            if (c.Requests.Count(r => r.ClosedOn is null) >= 20) throw new RuleException("มีเรื่องที่ยังไม่ปิด 20 เรื่องแล้ว กรุณาปิดเรื่องที่เสร็จก่อน");
            var row = new SupportRequest { CaseId = id, Kind = kind, Recipient = to, GoalId = goal, OpenedOn = today, OpenedAt = DateTime.UtcNow };
            row.Messages.Add(Message(row, today, body));
            c.Requests.Add(row);
            return $"ส่งเรื่องขอความช่วยเหลือถึง{To(row)}";
        });
    }

    public Task ReplyRequest(string id, Guid request, string? text)
    {
        me.Require(Talkers);
        var body = Need(text, "กรุณาเขียนข้อความ", 2000);
        return Change(id, (c, today) =>
        {
            var row = OpenRequest(c, request);
            row.Messages.Add(Message(row, today, body));
            return $"ตอบเรื่องขอความช่วยเหลือที่ส่งถึง{To(row)}";
        });
    }

    public Task CloseRequest(string id, Guid request)
    {
        me.Require(Talkers);
        return Change(id, (c, today) =>
        {
            var row = OpenRequest(c, request);
            row.ClosedOn = today;
            return $"ปิดเรื่องขอความช่วยเหลือที่ส่งถึง{To(row)}";
        });
    }
    RequestMessage Message(SupportRequest r, DateOnly today, string text) => new() { RequestId = r.Id, By = me.Role, On = today, At = DateTime.UtcNow, Text = text };
    static string To(SupportRequest r) => r.Recipient == RoleKind.Hr ? " HR" : "หัวหน้างาน";
    SupportRequest OpenRequest(OnboardingCase c, Guid id)
    {
        // คนที่ไม่ใช่ผู้รับได้คำตอบเดียวกับเรื่องที่ไม่มีอยู่
        var row = c.Requests.FirstOrDefault(r => r.Id == id && me.CanRead(r)) ?? throw new RuleException("ไม่พบเรื่องนี้", 404);
        return row.ClosedOn is null ? row : throw new RuleException("เรื่องนี้ปิดแล้ว ส่งเรื่องใหม่ได้เลย");
    }

    // ---------- หัวหน้างาน ----------
    public async Task AssignBuddy(string id, string? buddy)
    {
        me.Require(RoleKind.Manager);
        var directory = await db.Setting<Data.Directory>(Data.Directory.Key);
        await Change(id, (c, today) =>
        {
            if (buddy is null || directory.Unit(c.Employee.OrgUnit)?.Buddies.Contains(buddy) != true) throw new RuleException("Buddy ต้องอยู่ในหน่วยงานเดียวกัน");
            c.Buddy = buddy;
            foreach (var t in c.Tasks.Where(t => t.Key == Rules.BuddyTask)) { Assign(t); (t.Status, t.DoneOn) = (TaskState.Done, today); }
            return $"เลือก Buddy: {buddy}";
        });
    }

    public Task AddTeaching(string id, DateOnly date, string? topic, string? trainer)
    {
        me.Require(RoleKind.Manager);
        var (what, who) = (Need(topic, "กรุณาใส่หัวข้อและผู้สอน"), Need(trainer, "กรุณาใส่หัวข้อและผู้สอน"));
        return Change(id, (c, _) =>
        {
            if (date < c.Employee.StartDate) throw new RuleException("วันสอนงานต้องไม่ก่อนวันเริ่มงาน");
            c.Teaching.Add(new TeachingSession { CaseId = id, Date = date, Topic = what, Trainer = who });
            return $"เพิ่มตารางสอนงาน: {what}";
        });
    }

    public Task RemoveTeaching(string id, Guid session)
    {
        me.Require(RoleKind.Manager);
        return Change(id, (c, _) =>
        {
            var row = c.Teaching.FirstOrDefault(t => t.Id == session) ?? throw new RuleException("ไม่พบรายการนี้", 404);
            c.Teaching.Remove(row);
            db.Remove(row);
            return $"ลบรายการสอนงาน: {row.Topic}";
        });
    }

    public Task ReviewRound(string id, int day, ReviewScoresDto s, string? note, string? next)
    {
        me.Require(RoleKind.Manager);
        if (new[] { s.Results, s.Quality, s.Independence }.Any(v => v is < 1 or > 5)) throw new RuleException("กรุณาให้คะแนนครบทุกด้าน");
        var (text, todo) = (Optional(note, 1000), Optional(next, 1000));
        return Change(id, (c, today) =>
        {
            if (!Rules.FollowUpDays.Contains(day) || !c.CanNote(day, today)) throw new RuleException("ยังไม่ถึงรอบนี้");
            var f = Round(c, day);
            (f.Results, f.Quality, f.Independence, f.ManagerNote, f.NextStep, f.NotedOn) = (s.Results, s.Quality, s.Independence, text, todo, today);
            return $"หัวหน้าประเมินรอบวันที่ {day}";
        });
    }

    public Task SubmitEvaluation(string id, ScoresDto s, string? comment, bool recommendPass)
    {
        me.Require(RoleKind.Manager);
        var text = recommendPass ? Limit(comment, 1000) : Need(comment, "กรุณาบอกเหตุผลที่ไม่ให้ผ่าน", 1000);
        return Change(id, (c, today) =>
        {
            if (!c.CanEvaluate(today)) throw new RuleException("ยังไม่ถึงช่วงประเมิน หรือประเมินไปแล้ว");
            c.Evaluation = new Evaluation { CaseId = id, Goals = s.Goals, Learning = s.Learning, Teamwork = s.Teamwork, Discipline = s.Discipline, Comment = text, RecommendPass = recommendPass, SubmittedOn = today };
            return $"ส่งผลประเมิน: {(recommendPass ? "เห็นควรให้ผ่าน" : "เห็นควรไม่ให้ผ่าน")}";
        });
    }

    /// <summary>ไม่ระบุ goal = มอบงานใหม่</summary>
    public Task SaveGoal(string id, Guid? goal, int day, string? title, string? detail, DateOnly due)
    {
        me.Require(RoleKind.Manager);
        var (text, more) = (Need(title, "กรุณาใส่ชื่องาน"), Optional(detail, 1000));
        return Change(id, (c, today) =>
        {
            var row = goal is { } g ? FindGoal(c, g) : null;
            if (row?.Status == GoalState.Confirmed) throw new RuleException("ยืนยันงานนี้แล้ว แก้ไม่ได้");
            if (!Rules.GoalDays.Contains(day)) throw new RuleException("งานตั้งได้เฉพาะช่วง 30, 60 และ 90 วัน");
            if (c.Goals.Count(g => g.Day == day && g != row) >= Rules.MaxGoals) throw new RuleException($"ตั้งได้ไม่เกิน {Rules.MaxGoals} งานต่อช่วง");
            if (due < c.Employee.StartDate || due > Dates.ProbationEnd(c.Employee.StartDate)) throw new RuleException("กำหนดส่งต้องอยู่ในช่วงทดลองงาน");
            if (due < today && due != row?.Due) throw new RuleException("กำหนดส่งต้องเป็นวันนี้หรือหลังจากนี้");
            if (row is null) c.Goals.Add(row = new Goal { CaseId = id, SetOn = today });
            (row.Day, row.Title, row.Detail, row.Due) = (day, text, more, due);
            return $"{(goal is null ? "มอบงาน" : "แก้งาน")} {day} วัน: {text}";
        });
    }

    public Task RemoveGoal(string id, Guid goal)
    {
        me.Require(RoleKind.Manager);
        return Change(id, (c, _) =>
        {
            var row = FindGoal(c, goal);
            if (row.Status == GoalState.Confirmed) throw new RuleException("ยืนยันงานนี้แล้ว ลบไม่ได้");
            foreach (var r in c.Requests.Where(r => r.GoalId == goal)) r.GoalId = null;
            c.Goals.Remove(row);
            db.Remove(row);
            return $"ลบงาน {row.Day} วัน: {row.Title}";
        });
    }

    /// <summary>พนักงานรายงานความคืบหน้า ส่วนหัวหน้าใช้ตอบกลับ ความคืบหน้าจึงไม่เปลี่ยน</summary>
    public Task ReportGoal(string id, Guid goal, int? progress, string? text, string? blocked, string? next)
    {
        me.Require(RoleKind.Hire, RoleKind.Manager);
        var hire = me.Role == RoleKind.Hire;
        var said = Need(text, hire ? "กรุณาเขียนว่าทำอะไรไปแล้ว" : "กรุณาเขียนข้อความ", 1000);
        var (stuck, plan) = hire ? (Optional(blocked, 1000), Optional(next, 1000)) : (null, null);
        if (hire && progress is not (0 or 25 or 50 or 75 or 100)) throw new RuleException("กรุณาเลือกความคืบหน้า");
        if (hire && progress == 100 && stuck is not null) throw new RuleException("งานที่ยังติดปัญหาให้เลือกไม่เกิน 75%");
        return Change(id, (c, today) =>
        {
            var row = FindGoal(c, goal);
            if (c.CheckedInOn is null) throw new RuleException("ต้องเช็กอินวันแรกก่อน");
            if (row.Status == GoalState.Confirmed) throw new RuleException("หัวหน้ายืนยันงานนี้แล้ว");
            if (hire) (row.Progress, row.Status) = (progress!.Value, progress switch { 0 => GoalState.Todo, 100 => GoalState.Done, _ => GoalState.Doing });
            row.Updates.Add(new GoalUpdate { GoalId = row.Id, By = me.Role, On = today, At = DateTime.UtcNow, Progress = row.Progress, Text = said, Blocked = stuck, Next = plan });
            return hire ? $"รายงานงาน \"{row.Title}\": {row.Progress}%" : $"ตอบกลับงาน \"{row.Title}\"";
        });
    }

    /// <summary>งานที่พนักงานแจ้งว่าครบ 100% หัวหน้ายืนยัน หรือให้ทำต่อพร้อมบอกเหตุผล งานที่ยังไม่ครบหัวหน้าปิดเองได้เมื่อเขียนข้อความถึงพนักงาน</summary>
    public Task DecideGoal(string id, Guid goal, bool accept, string? text)
    {
        me.Require(RoleKind.Manager);
        var why = accept ? Optional(text, 1000) : Need(text, "กรุณาบอกว่าต้องทำอะไรต่อ", 1000);
        return Change(id, (c, today) =>
        {
            var row = FindGoal(c, goal);
            if (row.Status == GoalState.Confirmed) throw new RuleException("หัวหน้ายืนยันงานนี้แล้ว");
            var early = row.Status != GoalState.Done;
            if (early && !accept) throw new RuleException("รอพนักงานแจ้งว่าทำเสร็จก่อน");
            if (early && c.CheckedInOn is null) throw new RuleException("ต้องเช็กอินวันแรกก่อน");
            if (early && why is null) throw new RuleException("พนักงานยังไม่แจ้งว่าเสร็จ กรุณาเขียนข้อความก่อนปิดงาน");
            var reached = row.Progress;
            (row.Status, row.ConfirmedOn, row.Progress) = accept ? (GoalState.Confirmed, today, 100) : (GoalState.Doing, (DateOnly?)null, 75);
            if (why is not null) row.Updates.Add(new GoalUpdate { GoalId = row.Id, By = me.Role, On = today, At = DateTime.UtcNow, Progress = row.Progress, Text = why });
            return $"งาน \"{row.Title}\": {(!accept ? "ให้ทำต่อ" : early ? $"หัวหน้าปิดงานตอนทำได้ {reached}%" : "หัวหน้ายืนยันแล้ว")}";
        });
    }
    static Goal FindGoal(OnboardingCase c, Guid id) => c.Goals.FirstOrDefault(g => g.Id == id) ?? throw new RuleException("ไม่พบงานนี้", 404);

    // ---------- งานของทุกฝ่าย ----------
    public Task UpdateTask(string id, string key, TaskState status, string? reason)
    {
        me.Require(RoleKind.Team, RoleKind.Manager, RoleKind.Hr);
        if (status == TaskState.Cancelled) throw new RuleException("งานยกเลิกพร้อมการยกเลิกการเริ่มงานเท่านั้น");
        var why = status == TaskState.Blocked ? Need(reason, "กรุณาบอกว่าติดปัญหาอะไร", 500) : null;
        return Change(id, (c, today) =>
        {
            var t = c.Tasks.FirstOrDefault(t => t.Key == key);
            if (t?.CourseId is not null) throw new RuleException("งานนี้เสร็จเองเมื่อพนักงานผ่านแบบทดสอบ");
            if (t is null || !me.Owns(t)) throw new RuleException("งานนี้เป็นของฝ่ายอื่น", 403);
            if (t.Key == Rules.BuddyTask) throw new RuleException("งานนี้เสร็จเองเมื่อเลือก Buddy");
            if (t.Stage != Stage.Prep && c.CheckedInOn is null && status == TaskState.Done) throw new RuleException("ต้องเช็กอินวันแรกก่อน");
            if (status != TaskState.Todo) Assign(t);
            (t.Status, t.BlockedReason, t.DoneOn) = (status, why, status == TaskState.Done ? today : null);
            return $"{t.Title}: {Labels.Tasks[status]}";
        });
    }

    /// <summary>คนที่ลงมือล่าสุดเป็นผู้รับผิดชอบ เก็บคนก่อนหน้าไว้เป็นประวัติ</summary>
    void Assign(TaskItem t)
    {
        var current = t.Assignments.FirstOrDefault(a => a.EndedAt is null);
        if (current?.UserId == me.UserId) return;
        if (current is not null) current.EndedAt = DateTime.UtcNow;
        t.Assignments.Add(new TaskAssignment { CaseId = t.CaseId, TaskKey = t.Key, UserId = me.UserId, AssigneeName = me.Name, AssignedAt = DateTime.UtcNow });
    }

    // ---------- ไฟล์ ----------
    public Task IssueContract(string id, IFormFile file)
    {
        me.Require(RoleKind.Hr);
        return WithFile(id, file, (c, key) =>
        {
            Reviewed(c);
            var signed = c.CurrentDocuments.First(d => d.Type == DocType.Contract);
            if (signed.Status == DocState.Approved) throw new RuleException("สัญญาฉบับเซ็นผ่านแล้ว");
            (c.ContractName, c.ContractKey) = (Name(file), key);
            if (signed.Status != DocState.Missing) c.Documents.Add(new Document { CaseId = id, Type = DocType.Contract, Revision = signed.Revision + 1 });
            return "แนบสัญญาจ้างฉบับให้เซ็น";
        });
    }

    public Task UploadDocument(string id, DocType type, IFormFile file)
    {
        me.Require(RoleKind.Hire);
        return WithFile(id, file, (c, key) =>
        {
            var last = c.CurrentDocuments.First(d => d.Type == type);
            if (last.Status == DocState.Approved) throw new RuleException("เอกสารนี้ผ่านแล้ว");
            if (type == DocType.Contract && c.ContractName is null) throw new RuleException("รอ HR แนบสัญญาฉบับให้เซ็นก่อน");
            c.Documents.Add(new Document { CaseId = id, Type = type, Revision = last.Revision + 1, Status = DocState.Pending, FileName = Name(file), FileKey = key, UploadedAt = DateTime.UtcNow });
            return $"ส่ง{Labels.Docs[type]}";
        });
    }

    static string Name(IFormFile f)
    {
        var name = Path.GetFileName(f.FileName);
        return name.Length > 200 ? name[^200..] : name;
    }

    async Task WithFile(string id, IFormFile file, Func<OnboardingCase, string, string> change)
    {
        var key = await files.Save(file);
        try { await Change(id, (c, _) => change(c, key)); }
        catch { files.Delete(key); throw; }
    }

    /// <summary>type ว่าง = สัญญาฉบับให้เซ็น ทุกครั้งที่ทีมภายในเปิดจะบันทึกประวัติ คืน null เมื่อเป็นไฟล์ตัวอย่างของเดโม</summary>
    public async Task<(Stream Stream, string Type, string Name)?> OpenFile(string id, DocType? type)
    {
        var c = await db.FullCases.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id);
        var view = c is null ? null : Visibility.View(me, c);
        var file = type is null ? view?.ContractFile : view?.Documents.FirstOrDefault(d => d.Type == type)?.File;
        if (file is null) throw new RuleException("ไม่พบไฟล์ หรือบทบาทนี้ไม่มีสิทธิ์เปิด", 404);
        if (me.Role != RoleKind.Hire)
        {
            Log(id, await clock.Today(), $"เปิดดู{(type is { } t ? Labels.Docs[t] : "สัญญาฉบับให้เซ็น")}");
            await db.SaveChangesAsync();
        }
        if (file.Id is null) return null;
        var (stream, contentType) = files.Open(file.Id);
        return (stream, contentType, file.Name);
    }

    static FollowUp Round(OnboardingCase c, int day)
    {
        var f = c.FollowUps.FirstOrDefault(f => f.Day == day);
        if (f is null) c.FollowUps.Add(f = new FollowUp { CaseId = c.Id, Day = day });
        return f;
    }
}

public record QuizOutcome(int Score, int Total, bool Passed);
