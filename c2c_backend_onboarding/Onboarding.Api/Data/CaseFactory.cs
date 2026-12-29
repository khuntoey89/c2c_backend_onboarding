using Onboarding.Api.Domain;

namespace Onboarding.Api.Data;

/// <summary>แปลงข้อมูลเดโมรูปแบบ JSON เป็นข้อมูลในฐานข้อมูล ใช้ตอนเริ่มระบบสาธิตและใน test</summary>
public static class CaseFactory
{
    public static OnboardingCase From(CaseDto d, Cipher cipher)
    {
        var c = new OnboardingCase
        {
            Id = d.Id, Buddy = d.Buddy, CheckInCode = d.CheckInCode, ReceivedOn = d.ReceivedOn, OpenedOn = d.OpenedOn, ReviewedOn = d.ReviewedOn, CheckedInOn = d.CheckedInOn,
            Result = d.Result, ClosedOn = d.ClosedOn, CancelledOn = d.CancelledOn, TemplateId = d.TemplateId, ContractName = d.ContractFile?.Name,
            Employee = new Employee
            {
                Id = d.Id, ManpowerId = d.ManpowerId, Name = d.Name, Email = d.Email, Phone = d.Phone, Position = d.Position, OrgUnit = d.OrgUnit, Workplace = d.Workplace,
                Location = d.Location, Employment = d.Employment, ManagerName = d.ManagerName, StartDate = d.StartDate,
            },
            Info = d.Profile is not { } p ? null : new AdditionalInfo
            {
                CaseId = d.Id, Nickname = p.Nickname, Address = p.Address, EmergencyName = p.EmergencyName, EmergencyPhone = p.EmergencyPhone, BankAccount = p.BankAccount,
                ShirtSize = p.ShirtSize, ShoeSize = p.ShoeSize, CarPlate = p.CarPlate,
            },
            Evaluation = d.Evaluation is not { Scores: { } s } e ? null : new Evaluation
            {
                CaseId = d.Id, Goals = s.Goals, Learning = s.Learning, Teamwork = s.Teamwork, Discipline = s.Discipline, Comment = e.Comment, RecommendPass = e.RecommendPass == true, SubmittedOn = e.SubmittedOn,
            },
            Tasks = d.Tasks.Select((t, i) => new TaskItem
            {
                CaseId = d.Id, Key = t.Id, Department = t.Department, Title = t.Title, Offset = t.Offset, Stage = t.Stage, Training = t.Training, CourseId = t.CourseId,
                Due = t.Due, Status = t.Status, BlockedReason = t.BlockedReason, DoneOn = t.DoneOn, Position = i,
            }).ToList(),
            Documents = d.Documents.Select(x => new Document { CaseId = d.Id, Type = x.Type, Status = x.Status, FileName = x.File?.Name, Reason = x.Reason, ReviewedOn = x.ReviewedOn }).ToList(),
            Acceptances = d.Policies.Select(x => new PolicyAcceptance { CaseId = d.Id, PolicyId = x.PolicyId, Version = x.Version, AcceptedOn = x.AcceptedOn }).ToList(),
            Trainings = d.Quizzes.SelectMany(x => x.History.Select((h, i) => new TrainingRecord { CaseId = d.Id, CourseId = x.CourseId, Attempt = i + 1, CourseRevision = 1, Score = h.Score, Total = h.Total, Passed = h.Passed, On = h.On })).ToList(),
            FollowUps = d.FollowUps.Select(x => new FollowUp
            {
                CaseId = d.Id, Day = x.Day, Clarity = x.Answers?.Clarity, Support = x.Answers?.Support, Belonging = x.Answers?.Belonging, Adapt = x.Answers?.Adapt, Autonomy = x.Answers?.Autonomy, Satisfaction = x.Answers?.Satisfaction,
                Areas = x.Areas.Select(a => a.ToString()).ToList(), Issue = x.Issue, Suggestion = x.Suggestion, IssueResolvedOn = x.IssueResolvedOn, AnsweredOn = x.AnsweredOn,
                Results = x.Review?.Scores?.Results, Quality = x.Review?.Scores?.Quality, Independence = x.Review?.Scores?.Independence, ManagerNote = x.Review?.Note, NextStep = x.Review?.Next, NotedOn = x.Review?.On,
            }).ToList(),
            Teaching = d.Teaching.Select(x => new TeachingSession { CaseId = d.Id, Date = x.Date, Topic = x.Topic, Trainer = x.Trainer }).ToList(),
            Goals = d.Goals.Select(x => new Goal
            {
                Id = Guid.Parse(x.Id), CaseId = d.Id, Day = x.Day, Title = x.Title, Detail = x.Detail, SetOn = x.SetOn, Due = x.Due, Progress = x.Progress, Status = x.Status, ConfirmedOn = x.ConfirmedOn,
                Updates = x.Updates.Select((u, i) => new GoalUpdate { GoalId = Guid.Parse(x.Id), By = u.By, On = u.On, At = At(u.On, i), Progress = u.Progress, Text = u.Text, Blocked = u.Blocked, Next = u.Next }).ToList(),
            }).ToList(),
            Requests = d.Requests.Select((x, n) => new SupportRequest
            {
                Id = Guid.Parse(x.Id), CaseId = d.Id, Kind = x.Kind, Recipient = x.To, GoalId = x.GoalId is null ? null : Guid.Parse(x.GoalId), OpenedOn = x.OpenedOn, OpenedAt = At(x.OpenedOn, n), ClosedOn = x.ClosedOn,
                Messages = x.Messages.Select((m, i) => new RequestMessage { RequestId = Guid.Parse(x.Id), By = m.By, On = m.On, At = At(m.On, i), Text = m.Text }).ToList(),
            }).ToList(),
            Logs = Enumerable.Reverse(d.Log).Select(x => new AuditLog { CaseId = d.Id, On = x.On, At = DateTime.UtcNow, By = x.By, Text = x.Text }).ToList(),
        };
        c.Invitations.Add(NewInvitation(d.Id, d.InviteToken, cipher, d.InviteAccepted ? d.ReviewedOn : null));
        return c;
    }

    /// <summary>ใช้เรียงลำดับเท่านั้น ย้อนไป 10 ปีเพราะวันที่ในเดโมอยู่หลังเวลาจริง ข้อความที่เขียนใหม่ต้องมาทีหลังเสมอ</summary>
    static DateTime At(DateOnly on, int order) => on.AddYears(-10).ToDateTime(new TimeOnly(2, 0), DateTimeKind.Utc).AddMinutes(order);

    public static Invitation NewInvitation(string caseId, string token, Cipher cipher, DateOnly? acceptedOn = null) =>
        new() { CaseId = caseId, Token = token, TokenHash = cipher.Hash(token), CreatedAt = DateTime.UtcNow, AcceptedOn = acceptedOn };

    public static ChecklistTemplate From(TemplateDto d) => new()
    {
        Id = d.Id, Name = d.Name.Trim(), OrgUnit = d.OrgUnit, Position = d.Position.Trim(), CreatedAt = DateTime.UtcNow, Items = Items(d),
    };
    public static List<ChecklistItem> Items(TemplateDto d) => d.Items.Select((i, n) => new ChecklistItem
    {
        TemplateId = d.Id, Key = i.Id, Position = n, Department = i.Department, Title = i.Title.Trim(), Offset = i.Offset, Stage = i.Stage, SiteOnly = i.SiteOnly, Training = i.Training, CourseId = i.CourseId, Active = i.Active,
    }).ToList();
}

public record TemplateItemDto(string Id, Department Department, string Title, int Offset, Stage Stage, bool SiteOnly, bool Training, bool Active, string? CourseId = null);
public record TemplateDto(string Id, string Name, string OrgUnit, string Position, List<TemplateItemDto> Items, int? Revision = null)
{
    public static TemplateDto From(ChecklistTemplate t) => new(t.Id, t.Name, t.OrgUnit, t.Position,
        t.Items.OrderBy(i => i.Position).Select(i => new TemplateItemDto(i.Key, i.Department, i.Title, i.Offset, i.Stage, i.SiteOnly, i.Training, i.Active, i.CourseId)).ToList(), t.Revision);
}
public record CourseDto(string Id, string Title, CourseCategory Category, int Minutes, List<string> OrgUnits, List<string> Content, List<QuizQuestion> Quiz, string? VideoUrl = null, int? Revision = null, bool Archived = false);
public record PolicyDto(string Id, string Title, List<string> Body, int Version, DateOnly PublishedOn);
public record HrContact(string Name, string Phone, string Email, string Hours);
public record SettingsDto(HrContact HrContact);
public record OrgUnitDto(string Name, int Quota, int Existing, List<string> Buddies);
public record Directory(string Manager, Dictionary<Workplace, string> Locations, List<OrgUnitDto> OrgUnits)
{
    public const string Key = "directory";
    public OrgUnitDto? Unit(string name) => OrgUnits.FirstOrDefault(u => u.Name == name);
}
public record ManpowerDto(string ManpowerId, string Name, string Position, string OrgUnit, Workplace Workplace, string Employment, string Email, string Phone, string StartDate, string? Location = null);
public record StaffRole(RoleKind Kind, Department? Department = null, List<string>? OrgUnits = null);
public record StaffDto(string Email, string Name, StaffRole Role);
public record SeedFile(DateOnly Today, List<CaseDto> Cases, List<TemplateDto> Templates, List<CourseDto> Courses, List<PolicyDto> Policies, SettingsDto Settings, Directory Directory, List<ManpowerDto> Incoming, List<StaffDto> Staff);
