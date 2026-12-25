namespace Onboarding.Api.Domain;

/// <summary>ผู้ใช้ที่กำลังเรียก API</summary>
public record Actor(Guid UserId, string Name, RoleKind Role, Department? Department, IReadOnlyList<string> OrgUnits, string? CaseId)
{
    public string Label => Role == RoleKind.Hire ? "พนักงานใหม่" : Name;
    public void Require(params RoleKind[] roles)
    {
        if (!roles.Contains(Role)) throw new RuleException("บทบาทนี้ไม่มีสิทธิ์ทำรายการ", 403);
    }
    public bool CanSee(OnboardingCase c) => Role switch
    {
        RoleKind.Hr => true,
        RoleKind.Hire => c.Id == CaseId,
        RoleKind.Manager => c.ReviewedOn is not null && OrgUnits.Contains(c.Employee.OrgUnit),
        _ => c.Tasks.Any(t => t.Department == Department),
    };
    public bool CanRead(SupportRequest r) => Role == RoleKind.Hire || r.Recipient == Role;
    public bool Owns(TaskItem t) => t.CourseId is null && t.Department == (Role switch
    {
        RoleKind.Team => Department, RoleKind.Hr => Domain.Department.Hr, RoleKind.Manager => Domain.Department.Manager, _ => null,
    });
}

public record FileDto(string Name, string? Id);
public record TaskDto(string Id, string TemplateId, Department Department, string Title, int Offset, Stage Stage, bool Training, string? CourseId, DateOnly Due, TaskState Status, string? BlockedReason, string? HandledBy, DateOnly? DoneOn);
public record DocumentDto(DocType Type, DocState Status, FileDto? File, string? Reason, DateOnly? ReviewedOn);
public record ProfileDto(string Nickname, string Address, string EmergencyName, string EmergencyPhone, string BankAccount, string ShirtSize, string ShoeSize, string CarPlate);
public record PolicyAcceptanceDto(string PolicyId, int Version, DateOnly? AcceptedOn);
public record QuizResultDto(string CourseId, int? Score, int Total, int Attempts, bool Passed, DateOnly On, List<QuizAttemptDto> History);
public record QuizAttemptDto(int Score, int Total, bool Passed, DateOnly On);
public record AnswersDto(int? Clarity = null, int? Support = null, int? Belonging = null, int? Adapt = null, int? Autonomy = null, int? Satisfaction = null);
public record ReviewScoresDto(int Results, int Quality, int Independence);
public record RoundReviewDto(ReviewScoresDto? Scores, string? Note, string? Next, DateOnly On);
public record FollowUpDto(int Day, AnswersDto? Answers, List<ProblemArea> Areas, string? Issue, string? Suggestion, DateOnly? IssueResolvedOn, DateOnly? AnsweredOn, RoundReviewDto? Review);
public record TeachingDto(string Id, DateOnly Date, string Topic, string Trainer);
public record GoalUpdateDto(RoleKind By, DateOnly On, int Progress, string Text, string? Blocked, string? Next);
public record GoalDto(string Id, int Day, string Title, string? Detail, DateOnly SetOn, DateOnly Due, int Progress, GoalState Status, DateOnly? ConfirmedOn, List<GoalUpdateDto> Updates);
public record MessageDto(RoleKind By, DateOnly On, string Text);
public record RequestDto(string Id, RequestKind Kind, RoleKind To, string? GoalId, DateOnly OpenedOn, DateOnly? ClosedOn, List<MessageDto> Messages);
public record ScoresDto(bool Goals, bool Learning, bool Teamwork, bool Discipline);
public record EvaluationDto(ScoresDto? Scores, string Comment, bool? RecommendPass, DateOnly SubmittedOn);
public record LogDto(DateOnly On, string By, string Text);

/// <summary>รูปแบบเดียวกับ OnboardingCase ใน src/domain/types.ts</summary>
public record CaseDto(
    string Id, string ManpowerId, string Name, string Position, string OrgUnit, Workplace Workplace, string Location, string Employment, string Email, string Phone, DateOnly StartDate,
    string ManagerName, string? Buddy, string InviteToken, bool InviteAccepted, string CheckInCode, DateOnly ReceivedOn, DateOnly? OpenedOn, DateOnly? ReviewedOn, DateOnly? CheckedInOn,
    ProbationResult? Result, DateOnly? ClosedOn, DateOnly? CancelledOn, string? TemplateId, ProfileDto? Profile, List<TaskDto> Tasks, List<DocumentDto> Documents, FileDto? ContractFile,
    List<PolicyAcceptanceDto> Policies, List<QuizResultDto> Quizzes, List<FollowUpDto> FollowUps, List<TeachingDto> Teaching, List<GoalDto> Goals, List<RequestDto> Requests, int? ManagerRequestsOpen, EvaluationDto? Evaluation, List<LogDto> Log);

/// <summary>แปลงข้อมูลเป็นรูปแบบที่ส่งออก และตัดส่วนที่บทบาทนั้นไม่จำเป็นต้องเห็น ทุกคำตอบของ API ต้องผ่านที่นี่</summary>
public static class Visibility
{
    public static CaseDto? View(Actor who, OnboardingCase c)
    {
        if (!who.CanSee(c)) return null;
        var full = who.Role is RoleKind.Hr or RoleKind.Hire;
        var team = who.Role == RoleKind.Team;
        var payroll = team && who.Department == Department.Payroll;
        var scores = full || (team && who.Department == Department.Training);
        var e = c.Employee;
        return new CaseDto(
            c.Id, e.ManpowerId, e.Name, e.Position, e.OrgUnit, e.Workplace, e.Location, e.Employment, team ? "" : e.Email, team ? "" : e.Phone, e.StartDate,
            e.ManagerName, c.Buddy, full ? c.Invite?.Token ?? "" : "", c.Invite?.AcceptedOn is not null, full ? c.CheckInCode : "", c.ReceivedOn, c.OpenedOn, c.ReviewedOn, c.CheckedInOn,
            c.Result, c.ClosedOn, c.CancelledOn, c.TemplateId, Profile(who, c.Info),
            c.Tasks.Where(t => !team || t.Department == who.Department).OrderBy(t => t.Position).Select(t => new TaskDto(t.Key, t.Key, t.Department, t.Title, t.Offset, t.Stage, t.Training, t.CourseId,
                t.Due, t.Status, t.BlockedReason, t.Assignments.Where(a => a.EndedAt is null).MaxBy(a => a.AssignedAt)?.AssigneeName, t.DoneOn)).ToList(),
            c.CurrentDocuments.Where(d => full || (payroll && d.Type == DocType.BankBook))
                .Select(d => new DocumentDto(d.Type, d.Status, d.FileName is null ? null : new FileDto(d.FileName, d.FileKey), d.Reason, d.ReviewedOn)).ToList(),
            full && c.ContractName is not null ? new FileDto(c.ContractName, c.ContractKey) : null,
            c.CurrentPolicies.OrderBy(p => p.PolicyId).Select(p => new PolicyAcceptanceDto(p.PolicyId, p.Version, p.AcceptedOn)).ToList(),
            c.Trainings.GroupBy(t => t.CourseId).Select(g => { var last = g.MaxBy(t => t.Attempt)!; return new QuizResultDto(g.Key, scores ? last.Score : null, last.Total, last.Attempt, g.Any(t => t.Passed), last.On,
                scores ? g.OrderBy(t => t.Attempt).Select(t => new QuizAttemptDto(t.Score, t.Total, t.Passed, t.On)).ToList() : []); }).ToList(),
            team ? [] : c.FollowUps.OrderBy(f => f.Day).Select(f => FollowUp(who.Role, f)).ToList(),
            c.Teaching.OrderBy(t => t.Date).ThenBy(t => t.Id).Select(t => new TeachingDto(t.Id.ToString(), t.Date, t.Topic, t.Trainer)).ToList(),
            team ? [] : c.Goals.OrderBy(g => g.Day).ThenBy(g => g.Id).Select(g => new GoalDto(g.Id.ToString(), g.Day, g.Title, g.Detail, g.SetOn, g.Due, g.Progress, g.Status, g.ConfirmedOn,
                g.Updates.OrderBy(u => u.At).Select(u => new GoalUpdateDto(u.By, u.On, u.Progress, u.Text, u.Blocked, u.Next)).ToList())).ToList(),
            // เรื่องที่ส่งถึง HR หัวหน้าต้องไม่รู้ว่ามีอยู่ และ HR รู้แค่จำนวนเรื่องที่หัวหน้ายังไม่ปิด
            c.Requests.Where(who.CanRead).OrderBy(r => r.OpenedAt).Select(r => new RequestDto(r.Id.ToString(), r.Kind, r.Recipient, r.GoalId?.ToString(), r.OpenedOn, r.ClosedOn,
                r.Messages.OrderBy(m => m.At).Select(m => new MessageDto(m.By, m.On, m.Text)).ToList())).ToList(),
            who.Role == RoleKind.Hr ? c.Requests.Count(r => r.Recipient == RoleKind.Manager && r.ClosedOn is null) : null,
            Evaluation(who.Role, c),
            who.Role == RoleKind.Hr ? c.Logs.OrderByDescending(l => l.Id).Select(l => new LogDto(l.On, l.By, l.Text)).ToList() : []);
    }

    public static string Mask(string v) => v.Length <= 4 ? v : new string('•', v.Length - 4) + v[^4..];

    static ProfileDto? Profile(Actor who, AdditionalInfo? p)
    {
        if (p is null) return null;
        var all = new ProfileDto(p.Nickname, p.Address, p.EmergencyName, p.EmergencyPhone, p.BankAccount, p.ShirtSize, p.ShoeSize, p.CarPlate);
        var none = new ProfileDto(p.Nickname, "", "", "", "", "", "", "");
        return (who.Role, who.Department) switch
        {
            (RoleKind.Hire, _) => all,
            (RoleKind.Hr, _) => all with { BankAccount = Mask(p.BankAccount) },
            (RoleKind.Team, Department.Payroll) => none with { BankAccount = p.BankAccount },
            (RoleKind.Team, Department.Ga) => none with { ShirtSize = p.ShirtSize, ShoeSize = p.ShoeSize, CarPlate = p.CarPlate },
            _ => none,
        };
    }

    /// <summary>คำตอบเห็นเฉพาะ HR และเจ้าตัว หัวหน้าเห็นแค่ว่าตอบแล้ว ส่วนพนักงานเห็นเฉพาะสิ่งที่หัวหน้าแนะนำให้ทำต่อ</summary>
    static FollowUpDto FollowUp(RoleKind role, FollowUp f)
    {
        var review = f.NotedOn is not { } on ? null
            : role != RoleKind.Hire ? new RoundReviewDto(f is { Results: { } r, Quality: { } q, Independence: { } i } ? new ReviewScoresDto(r, q, i) : null, f.ManagerNote, f.NextStep, on)
            : f.NextStep is null ? null : new RoundReviewDto(null, null, f.NextStep, on);
        if (role == RoleKind.Manager) return new FollowUpDto(f.Day, null, [], null, null, null, f.AnsweredOn, review);
        var answers = f.Clarity is null ? null : new AnswersDto(f.Clarity, f.Support, f.Belonging, f.Adapt, f.Autonomy, f.Satisfaction);
        return new FollowUpDto(f.Day, answers, f.Areas.Select(a => Enum.Parse<ProblemArea>(a)).ToList(), f.Issue, f.Suggestion, f.IssueResolvedOn, f.AnsweredOn, review);
    }

    /// <summary>พนักงานเห็นผลเมื่อ HR ยืนยันแล้ว ก่อนหน้านั้นรู้แค่ว่าหัวหน้าส่งผลแล้ว</summary>
    static EvaluationDto? Evaluation(RoleKind role, OnboardingCase c)
    {
        if (c.Evaluation is not { } e || role == RoleKind.Team) return null;
        if (role == RoleKind.Hire && c.Result is null) return new EvaluationDto(null, "", null, e.SubmittedOn);
        return new EvaluationDto(new ScoresDto(e.Goals, e.Learning, e.Teamwork, e.Discipline), role == RoleKind.Hire ? "" : e.Comment, e.RecommendPass, e.SubmittedOn);
    }
}
