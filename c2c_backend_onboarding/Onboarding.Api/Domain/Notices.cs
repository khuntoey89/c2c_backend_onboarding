namespace Onboarding.Api.Domain;

public record Notice(string? Who, string What, string Href)
{
    public string Text => Who is null ? What : $"{Who}: {What}";
}

/// <summary>เรื่องที่ต้องจัดการวันนี้ ใช้ในอีเมลสรุปตอนเช้า ตรงกับ src/domain/notifications.ts ที่ใช้แสดงบนหน้าจอ</summary>
public static class Notices
{
    const int DocDueOffset = -7;

    public static List<Notice> For(Actor who, IEnumerable<OnboardingCase> cases, DateOnly today)
    {
        var notices = new List<Notice>();
        foreach (var c in cases.Where(c => c.IsActive() && who.CanSee(c)))
        {
            void Add(string what, string href) => notices.Add(new Notice(who.Role == RoleKind.Hire ? null : c.Employee.Name, what, href));
            var start = c.Employee.StartDate;
            var left = Dates.Diff(today, start);
            var tasks = who.Role == RoleKind.Team ? c.Tasks.Where(t => t.Department == who.Department).ToList() : c.Tasks;
            var late = tasks.Count(t => t.IsOverdue(today));
            var arrived = c.CheckedInOn is not null;
            int Goals(GoalHealth h) => c.Goals.Count(g => c.Health(g, today) == h);
            int Asks() => c.Requests.Count(r => r.Recipient == who.Role && r.WaitsForRecipient());
            switch (who.Role)
            {
                case RoleKind.Hr:
                {
                    var href = $"/hr/people/{c.Id}";
                    if (c.ReviewedOn is null) { Add("เข้าระบบใหม่ รอตรวจข้อมูล", href); continue; }
                    var pending = c.CurrentDocuments.Count(d => d.Status == DocState.Pending);
                    if (!arrived && left <= 0) Add("ถึงวันเริ่มงานแล้ว รอเช็กอิน", "/hr/check-in");
                    if (c.CanConfirmPass(today)) Add("รอยืนยันผลทดลองงาน", "/hr/evaluations");
                    if (c.WaitingForContract()) Add("ยังไม่แนบสัญญาจ้างฉบับให้เซ็น", $"{href}?tab=documents");
                    if (pending > 0) Add($"มีเอกสารรอตรวจ {pending} รายการ", "/hr/documents");
                    foreach (var t in tasks.OrderBy(t => t.Position).Where(t => t.Status == TaskState.Blocked)) Add($"{t.Title} ติดปัญหา", $"{href}?tab=tasks");
                    if (late > 0) Add($"มีงานเกินกำหนด {late} รายการ", $"{href}?tab=tasks");
                    if (Asks() is > 0 and var asks) Add($"มีเรื่องรอ HR ตอบ {asks} เรื่อง", $"{href}?tab=followups");
                    foreach (var f in c.FollowUps.OrderBy(f => f.Day).Where(f => f.HasProblem() && f.IssueResolvedOn is null)) Add($"ติดปัญหาในรอบวันที่ {f.Day}", $"{href}?tab=followups");
                    if (!arrived && left is > 0 and <= 3 && !(c.DocsDone() && c.PrepDone())) Add($"เริ่มงานในอีก {left} วัน แต่ยังไม่พร้อม", href);
                    break;
                }
                case RoleKind.Manager:
                {
                    var href = $"/manager/people/{c.Id}";
                    if (c.CanEvaluate(today)) Add($"ประเมินทดลองงาน ภายใน {Dates.FormatShort(Dates.ProbationEnd(start))}", $"/manager/evaluate/{c.Id}");
                    if (c.Buddy is null && !arrived) Add("ยังไม่ได้เลือก Buddy", href);
                    if (!arrived && left is > 0 and <= 3) Add($"เริ่มงานในอีก {left} วัน", href);
                    if (Asks() is > 0 and var asks) Add($"มีเรื่องรอคุณตอบ {asks} เรื่อง", href);
                    if (Goals(GoalHealth.Waiting) is > 0 and var waiting) Add($"มีงานรอยืนยัน {waiting} งาน", href);
                    if (Goals(GoalHealth.Blocked) is > 0 and var blocked) Add($"มีงานติดปัญหา {blocked} งาน", href);
                    if (Goals(GoalHealth.Late) is > 0 and var overdue) Add($"มีงานเลยกำหนด {overdue} งาน", href);
                    if (Goals(GoalHealth.Quiet) is > 0 and var quiet) Add($"มีงานไม่อัปเดตเกิน 7 วัน {quiet} งาน", href);
                    var talk = Rules.FollowUpDays.LastOrDefault(d => arrived && today >= c.RoundDate(d));
                    if (talk > 0 && !c.FollowUps.Any(f => f.Day == talk && f.NotedOn is not null)) Add($"ถึงรอบประเมินวันที่ {talk}", href);
                    break;
                }
                case RoleKind.Team:
                {
                    var href = $"/team/{who.Department!.Value.ToString().ToLowerInvariant()}";
                    var fresh = tasks.Count(t => t.Status == TaskState.Todo && t.CourseId is null);
                    if (fresh > 0 && c.ReviewedOn is { } on && Dates.Diff(on, today) <= 1) Add($"มีงานใหม่ {fresh} รายการ", href);
                    if (late > 0) Add($"มีงานเกินกำหนด {late} รายการ", href);
                    break;
                }
                default:
                {
                    foreach (var d in c.CurrentDocuments.Where(d => d.Status == DocState.Rejected)) Add($"{Labels.Docs[d.Type]}ต้องส่งใหม่: {d.Reason}", "/me/documents");
                    var send = c.DocsToSend().Count(d => d.Status == DocState.Missing);
                    var dueOn = start.AddDays(DocDueOffset);
                    if (send > 0 && !arrived && Dates.Diff(today, dueOn) <= 7) Add($"ส่งเอกสารอีก {send} รายการ ภายใน {Dates.FormatShort(dueOn)}", "/me/documents");
                    if (c.PoliciesToAccept() is > 0 and var policies) Add($"มีนโยบายรอให้อ่าน {policies} ฉบับ", "/me/policies");
                    var round = Rules.FollowUpDays.FirstOrDefault(d => c.Round(d, today) == RoundState.Open);
                    if (Goals(GoalHealth.Late) is > 0 and var overdue) Add($"มีงานเลยกำหนด {overdue} งาน", "/me/tracking");
                    if (Goals(GoalHealth.Quiet) is > 0 and var quiet) Add($"มีงานที่ไม่ได้อัปเดตเกิน 7 วัน {quiet} งาน", "/me/tracking");
                    foreach (var (to, label) in new[] { (RoleKind.Manager, "หัวหน้างาน"), (RoleKind.Hr, "HR") })
                        if (c.Requests.Count(r => r.Recipient == to && r.WaitsForHire()) is > 0 and var answered) Add($"{label}ตอบเรื่องของคุณแล้ว {answered} เรื่อง", "/me/tracking");
                    if (round > 0) Add($"แบบประเมินครบ {round} วันรอคุณอยู่", $"/me/check-in/{round}");
                    if (left is > 0 and <= 7)
                    {
                        var prep = tasks.Where(t => t.Stage == Stage.Prep).ToList();
                        Add($"อีก {left} วันเจอกัน ทีมเตรียมของให้คุณแล้ว {prep.Count(t => t.Status == TaskState.Done)} จาก {prep.Count} รายการ", "/me");
                    }
                    break;
                }
            }
        }
        return notices;
    }
}
