using System.Text.RegularExpressions;

namespace Onboarding.Api.Domain;

/// <summary>ข้อผิดพลาดที่ผู้ใช้แก้ได้เอง ข้อความแสดงบนหน้าจอ</summary>
public class RuleException(string message, int status = 400) : Exception(message)
{
    public int Status { get; } = status;
}

/// <summary>ตรงกับ src/domain/schedule.ts วันเริ่มงานคือวันที่ 1</summary>
public static class Dates
{
    public const int ProbationDays = 119;
    public const int EvaluationNoticeDays = 7;
    static readonly string[] Short = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
    static readonly string[] Long = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

    public static int Diff(DateOnly from, DateOnly to) => to.DayNumber - from.DayNumber;
    public static int DayNumber(DateOnly start, DateOnly today) => Diff(start, today) + 1;
    public static DateOnly ProbationEnd(DateOnly start) => start.AddDays(ProbationDays - 1);
    public static DateOnly EvaluationOpens(DateOnly start) => ProbationEnd(start).AddDays(-EvaluationNoticeDays);
    public static string FormatShort(DateOnly d) => $"{d.Day} {Short[d.Month - 1]}";
    public static string FormatLong(DateOnly d) => $"{d.Day} {Long[d.Month - 1]} {d.Year + 543}";
}

public static class Labels
{
    public static readonly IReadOnlyDictionary<DocType, string> Docs = new Dictionary<DocType, string>
    {
        [DocType.Contract] = "สัญญาจ้าง", [DocType.IdCard] = "บัตรประชาชน", [DocType.HouseReg] = "ทะเบียนบ้าน", [DocType.Education] = "วุฒิการศึกษา",
        [DocType.BankBook] = "สมุดบัญชี", [DocType.Medical] = "ใบรับรองแพทย์", [DocType.Photo] = "รูปถ่าย", [DocType.Tax] = "ลดหย่อนภาษี",
    };
    public static readonly IReadOnlyDictionary<TaskState, string> Tasks = new Dictionary<TaskState, string>
    {
        [TaskState.Todo] = "รอทำ", [TaskState.Doing] = "กำลังทำ", [TaskState.Done] = "เสร็จ", [TaskState.Blocked] = "ติดปัญหา", [TaskState.Cancelled] = "ยกเลิก",
    };
}

/// <summary>กติกาของแต่ละคน ตรงกับ status.ts, tasks.ts และ followups.ts โดย contract/expected.json ใช้ตรวจว่าสองฝั่งให้ผลเท่ากัน</summary>
public static partial class Rules
{
    public static readonly int[] FollowUpDays = [7, 30, 60, 90];
    public static readonly int[] GoalDays = [30, 60, 90];
    public const int MaxGoals = 3;
    public const int QuietDays = 7;
    public const string BuddyTask = "mgr-buddy";

    public static bool IsActive(this OnboardingCase c) => c.CancelledOn is null && c.Result is null;
    public static bool IsOpen(this TaskItem t) => t.Status is not (TaskState.Done or TaskState.Cancelled);
    public static bool IsOverdue(this TaskItem t, DateOnly today) => t.IsOpen() && t.Due < today;

    public static bool WaitingForContract(this OnboardingCase c) => c.ContractName is null && c.CurrentDocuments.Any(d => d.Type == DocType.Contract && d.Status == DocState.Missing);
    public static IEnumerable<Document> DocsToSend(this OnboardingCase c) => c.CurrentDocuments.Where(d =>
        d.Status == DocState.Rejected || (d.Status == DocState.Missing && !(d.Type == DocType.Contract && c.ContractName is null)));
    public static int PoliciesToAccept(this OnboardingCase c) => c.CurrentPolicies.Count(p => p.AcceptedOn is null);
    public static bool DocsDone(this OnboardingCase c) => c.Info is not null && c.PoliciesToAccept() == 0 && c.CurrentDocuments.All(d => d.Status == DocState.Approved);
    public static bool PrepDone(this OnboardingCase c) => c.ReviewedOn is not null && c.Tasks.Where(t => t.Stage == Stage.Prep).All(t => !t.IsOpen());

    public static CaseStatus Status(this OnboardingCase c)
    {
        if (c.CancelledOn is not null) return CaseStatus.Cancelled;
        if (c.Result is not null) return CaseStatus.Completed;
        if (c.CheckedInOn is not null) return CaseStatus.InProgress;
        if (c.ReviewedOn is null) return c.OpenedOn is null ? CaseStatus.Received : CaseStatus.PendingReview;
        if (c.Info is null || c.DocsToSend().Any() || c.PoliciesToAccept() > 0) return CaseStatus.InfoRequired;
        return c.DocsDone() && c.PrepDone() ? CaseStatus.Ready : CaseStatus.Preparing;
    }

    public static DateOnly RoundDate(this OnboardingCase c, int day) => c.Employee.StartDate.AddDays(day - 1);
    /// <summary>แต่ละรอบเปิดให้ตอบจนกว่าจะถึงรอบถัดไป</summary>
    public static RoundState Round(this OnboardingCase c, int day, DateOnly today)
    {
        if (c.FollowUps.Any(f => f.Day == day && f.AnsweredOn is not null)) return RoundState.Answered;
        if (c.CheckedInOn is null || today < c.RoundDate(day)) return RoundState.Upcoming;
        var next = FollowUpDays.FirstOrDefault(d => d > day, Dates.ProbationDays);
        return c.Result is null && today < c.RoundDate(next) ? RoundState.Open : RoundState.Missed;
    }
    public static bool CanNote(this OnboardingCase c, int day, DateOnly today) => c.CheckedInOn is not null && c.Result is null && today >= c.RoundDate(day);

    /// <summary>คำถามของรอบนั้น 3 ข้อแรกถามทุกรอบ ตรงกับ SURVEY ใน labels.ts</summary>
    public static bool AnswersFit(int day, AnswersDto a)
    {
        (int? Value, bool Asked)[] all = [(a.Clarity, true), (a.Support, true), (a.Belonging, true), (a.Adapt, day == 7), (a.Autonomy, day == 60), (a.Satisfaction, day == 90)];
        return all.All(x => x.Asked ? x.Value is >= 1 and <= 5 : x.Value is null);
    }
    /// <summary>เลือกด้านที่ติดปัญหา เขียนปัญหา หรือให้ 1 ถึง 2 ดาว ถือว่า HR ต้องติดตาม</summary>
    public static bool HasProblem(this FollowUp f) =>
        f.Issue is not null || f.Areas.Count > 0 || new[] { f.Clarity, f.Support, f.Belonging, f.Adapt, f.Autonomy, f.Satisfaction }.Any(v => v <= 2);

    public static GoalHealth Health(this OnboardingCase c, Goal g, DateOnly today)
    {
        if (g.Status == GoalState.Confirmed) return GoalHealth.Confirmed;
        if (g.Status == GoalState.Done) return GoalHealth.Waiting;
        var last = g.Updates.Where(u => u.By == RoleKind.Hire).MaxBy(u => u.At);
        if (last?.Blocked is not null) return GoalHealth.Blocked;
        if (c.CheckedInOn is null) return GoalHealth.Planned;
        if (g.Due < today) return GoalHealth.Late;
        var starts = c.Employee.StartDate.AddDays(g.Day - 30);
        if (last is null && today < starts) return GoalHealth.Planned;
        var since = new[] { g.SetOn, starts, last?.On ?? starts }.Max();
        return Dates.Diff(since, today) > QuietDays ? GoalHealth.Quiet : GoalHealth.OnTrack;
    }
    /// <summary>พนักงานเขียนล่าสุด ผู้รับจึงต้องตอบ</summary>
    public static bool WaitsForRecipient(this SupportRequest r) => r.ClosedOn is null && r.Messages.MaxBy(m => m.At)!.By == RoleKind.Hire;
    public static bool WaitsForHire(this SupportRequest r) => r.ClosedOn is null && !r.WaitsForRecipient();

    public static bool CanEvaluate(this OnboardingCase c, DateOnly today) =>
        c.IsActive() && c.CheckedInOn is not null && c.Evaluation is null && today >= Dates.EvaluationOpens(c.Employee.StartDate);
    public static bool CanConfirmPass(this OnboardingCase c, DateOnly today) =>
        c.IsActive() && c.Evaluation is not null && Dates.DayNumber(c.Employee.StartDate, today) >= Dates.ProbationDays;

    public static int PassScore(int total) => (total * 2 + 2) / 3;

    public static List<TaskItem> CreateTasks(ChecklistTemplate template, List<Course> courses, Employee e) => template.Items
        .Where(i => i.Active && (!i.SiteOnly || e.Workplace == Workplace.Site) && !courses.Any(k => k.Id == i.CourseId && k.OrgUnits.Count > 0 && !k.OrgUnits.Contains(e.OrgUnit))).OrderBy(i => i.Position)
        .Select((i, n) => new TaskItem
        {
            CaseId = e.Id, Key = i.Key, Department = i.Department, Title = i.Title, Offset = i.Offset, Stage = i.Stage,
            Training = i.Training, CourseId = i.CourseId, Due = e.StartDate.AddDays(i.Offset), Position = n,
        }).ToList();

    /// <summary>งานที่เสร็จแล้วเก็บกำหนดเดิมไว้เป็นประวัติ งานที่หัวหน้ามอบให้เลื่อนตามเท่ากัน</summary>
    public static void Reschedule(this OnboardingCase c, DateOnly start)
    {
        foreach (var g in c.Goals) g.Due = g.Due.AddDays(Dates.Diff(c.Employee.StartDate, start));
        c.Employee.StartDate = start;
        foreach (var t in c.Tasks.Where(t => t.IsOpen())) t.Due = start.AddDays(t.Offset);
    }

    /// <summary>ตรงกับ youtubeId() ใน training.ts</summary>
    [GeneratedRegex(@"^https://(?:(?:www\.|m\.)?youtube\.com/(?:watch\?(?:[^#\s]*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})(?:[?&#/]\S*)?\z")]
    private static partial Regex YouTube();

    public static string? CourseProblem(string title, List<string> content, List<QuizQuestion> quiz, string? videoUrl)
    {
        if (string.IsNullOrWhiteSpace(title)) return "กรุณาตั้งชื่อหลักสูตร";
        if (content.All(string.IsNullOrWhiteSpace)) return "กรุณาใส่เนื้อหา";
        if (!string.IsNullOrEmpty(videoUrl) && !YouTube().IsMatch(videoUrl)) return "ใช้ได้เฉพาะลิงก์วิดีโอ YouTube";
        if (quiz.Count == 0) return "ต้องมีคำถามอย่างน้อย 1 ข้อ";
        return quiz.Any(q => string.IsNullOrWhiteSpace(q.Text) || q.Choices.Count < 2 || q.Choices.Any(string.IsNullOrWhiteSpace) || q.Answer is not { } a || a < 0 || a >= q.Choices.Count)
            ? "กรอกคำถาม ตัวเลือก และคำตอบให้ครบ" : null;
    }
}
