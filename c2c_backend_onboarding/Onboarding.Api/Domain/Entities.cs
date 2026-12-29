namespace Onboarding.Api.Domain;

public class Employee
{
    public string Id { get; set; } = "";
    /// <summary>รหัสจาก Manpower ห้ามซ้ำ ใช้กันการสร้างคนซ้ำ</summary>
    public string ManpowerId { get; set; } = "";
    public string Name { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string Position { get; set; } = "";
    public string OrgUnit { get; set; } = "";
    public Workplace Workplace { get; set; }
    public string Location { get; set; } = "";
    public string Employment { get; set; } = "";
    public string ManagerName { get; set; } = "";
    public DateOnly StartDate { get; set; }
}

/// <summary>หนึ่งคนต่อหนึ่งการเริ่มงาน Id ตรงกับพนักงาน สถานะและความคืบหน้าคำนวณจากข้อมูลนี้ ไม่เก็บซ้ำ</summary>
public class OnboardingCase
{
    public string Id { get; set; } = "";
    public Employee Employee { get; set; } = null!;
    public string? Buddy { get; set; }
    public string CheckInCode { get; set; } = "";
    public DateOnly ReceivedOn { get; set; }
    public DateOnly? OpenedOn { get; set; }
    public DateOnly? ReviewedOn { get; set; }
    public DateOnly? CheckedInOn { get; set; }
    public ProbationResult? Result { get; set; }
    public DateOnly? ClosedOn { get; set; }
    public DateOnly? CancelledOn { get; set; }
    public string? TemplateId { get; set; }
    public string? ContractName { get; set; }
    public string? ContractKey { get; set; }

    public AdditionalInfo? Info { get; set; }
    public Evaluation? Evaluation { get; set; }
    public List<Invitation> Invitations { get; set; } = [];
    public List<TaskItem> Tasks { get; set; } = [];
    public List<Document> Documents { get; set; } = [];
    public List<PolicyAcceptance> Acceptances { get; set; } = [];
    public List<TrainingRecord> Trainings { get; set; } = [];
    public List<FollowUp> FollowUps { get; set; } = [];
    public List<TeachingSession> Teaching { get; set; } = [];
    public List<Goal> Goals { get; set; } = [];
    public List<SupportRequest> Requests { get; set; } = [];
    public List<AuditLog> Logs { get; set; } = [];

    /// <summary>เอกสารแต่ละชนิดนับเฉพาะฉบับล่าสุด</summary>
    public IEnumerable<Document> CurrentDocuments => Documents.GroupBy(d => d.Type).OrderBy(g => g.Key).Select(g => g.MaxBy(d => d.Revision)!);
    /// <summary>นโยบายแต่ละฉบับนับเฉพาะเวอร์ชันล่าสุดที่คนนี้ต้องยอมรับ</summary>
    public IEnumerable<PolicyAcceptance> CurrentPolicies => Acceptances.GroupBy(a => a.PolicyId).Select(g => g.MaxBy(a => a.Version)!);
    public Invitation? Invite => Invitations.Where(i => i.RevokedAt is null).MaxBy(i => i.CreatedAt);
}

public class AdditionalInfo
{
    public string CaseId { get; set; } = "";
    public string Nickname { get; set; } = "";
    public string Address { get; set; } = "";
    public string EmergencyName { get; set; } = "";
    public string EmergencyPhone { get; set; } = "";
    public string BankAccount { get; set; } = "";
    public string ShirtSize { get; set; } = "";
    public string ShoeSize { get; set; } = "";
    public string CarPlate { get; set; } = "";
}

public class Invitation
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public string TokenHash { get; set; } = "";
    /// <summary>เข้ารหัสในฐานข้อมูล ให้ HR คัดลอกลิงก์ได้ ค้นหาด้วย TokenHash</summary>
    public string Token { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateOnly? AcceptedOn { get; set; }
    public DateTime? RevokedAt { get; set; }
}

public class TaskItem
{
    public string CaseId { get; set; } = "";
    public string Key { get; set; } = "";
    public Department Department { get; set; }
    public string Title { get; set; } = "";
    public int Offset { get; set; }
    public Stage Stage { get; set; }
    public bool Training { get; set; }
    public string? CourseId { get; set; }
    public DateOnly Due { get; set; }
    public TaskState Status { get; set; }
    public string? BlockedReason { get; set; }
    public DateOnly? DoneOn { get; set; }
    public int Position { get; set; }
    public List<TaskAssignment> Assignments { get; set; } = [];
}

/// <summary>ประวัติผู้รับผิดชอบ คนปัจจุบันคือแถวที่ EndedAt ว่าง</summary>
public class TaskAssignment
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public string TaskKey { get; set; } = "";
    public Guid UserId { get; set; }
    public string AssigneeName { get; set; } = "";
    public DateTime AssignedAt { get; set; }
    public DateTime? EndedAt { get; set; }
}

public class Document
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public DocType Type { get; set; }
    public int Revision { get; set; } = 1;
    public DocState Status { get; set; }
    public string? FileName { get; set; }
    /// <summary>ว่าง = ไฟล์ตัวอย่างของข้อมูลเดโม</summary>
    public string? FileKey { get; set; }
    public string? Reason { get; set; }
    public DateOnly? ReviewedOn { get; set; }
    public Guid? ReviewedBy { get; set; }
    public DateTime? UploadedAt { get; set; }
}

public class Policy
{
    public string Id { get; set; } = "";
    public int Version { get; set; }
    public string Title { get; set; } = "";
    public List<string> Body { get; set; } = [];
    public DateOnly PublishedOn { get; set; }
}

public class PolicyAcceptance
{
    public string CaseId { get; set; } = "";
    public string PolicyId { get; set; } = "";
    public int Version { get; set; }
    public DateOnly? AcceptedOn { get; set; }
}

public record QuizQuestion(string Text, List<string> Choices, int? Answer = null);

public class Course
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public CourseCategory Category { get; set; }
    public int Minutes { get; set; }
    /// <summary>ลิงก์ YouTube ที่ HR ใส่</summary>
    public string? VideoUrl { get; set; }
    /// <summary>หน่วยงานที่ต้องเรียน ว่าง = ทุกคน</summary>
    public List<string> OrgUnits { get; set; } = [];
    public List<string> Content { get; set; } = [];
    public List<QuizQuestion> Quiz { get; set; } = [];
    public int Revision { get; set; } = 1;
    public int Position { get; set; }
    /// <summary>วันที่ HR ลบ เก็บแถวไว้เพราะผลสอบของคนที่ผ่านแล้วอ้างถึง</summary>
    public DateOnly? ArchivedOn { get; set; }
}

/// <summary>หนึ่งแถวต่อหนึ่งครั้งที่ทำแบบทดสอบ</summary>
public class TrainingRecord
{
    public string CaseId { get; set; } = "";
    public string CourseId { get; set; } = "";
    public int Attempt { get; set; }
    public int CourseRevision { get; set; }
    public int Score { get; set; }
    public int Total { get; set; }
    public bool Passed { get; set; }
    public DateOnly On { get; set; }
}

public class FollowUp
{
    public string CaseId { get; set; } = "";
    public int Day { get; set; }
    public int? Clarity { get; set; }
    public int? Support { get; set; }
    public int? Belonging { get; set; }
    public int? Adapt { get; set; }
    public int? Autonomy { get; set; }
    public int? Satisfaction { get; set; }
    /// <summary>ชื่อจาก ProblemArea</summary>
    public List<string> Areas { get; set; } = [];
    public string? Issue { get; set; }
    public string? Suggestion { get; set; }
    public DateOnly? IssueResolvedOn { get; set; }
    public DateOnly? AnsweredOn { get; set; }
    public int? Results { get; set; }
    public int? Quality { get; set; }
    public int? Independence { get; set; }
    public string? ManagerNote { get; set; }
    /// <summary>ส่วนเดียวของหัวหน้าที่พนักงานเห็น</summary>
    public string? NextStep { get; set; }
    public DateOnly? NotedOn { get; set; }
}

public class TeachingSession
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public DateOnly Date { get; set; }
    public string Topic { get; set; } = "";
    public string Trainer { get; set; } = "";
}

public class Goal
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public int Day { get; set; }
    public string Title { get; set; } = "";
    public string? Detail { get; set; }
    public DateOnly SetOn { get; set; }
    public DateOnly Due { get; set; }
    /// <summary>0, 25, 50, 75 หรือ 100</summary>
    public int Progress { get; set; }
    public GoalState Status { get; set; }
    public DateOnly? ConfirmedOn { get; set; }
    public List<GoalUpdate> Updates { get; set; } = [];
}

/// <summary>รายงานความคืบหน้าของพนักงานและคำตอบของหัวหน้า เพิ่มได้อย่างเดียว</summary>
public class GoalUpdate
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid GoalId { get; set; }
    public RoleKind By { get; set; }
    public DateOnly On { get; set; }
    public DateTime At { get; set; }
    public int Progress { get; set; }
    public string Text { get; set; } = "";
    public string? Blocked { get; set; }
    public string? Next { get; set; }
}

/// <summary>เรื่องที่พนักงานเขียนถึงหัวหน้าหรือ HR เห็นเฉพาะเจ้าตัวกับผู้รับ</summary>
public class SupportRequest
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string CaseId { get; set; } = "";
    public RequestKind Kind { get; set; }
    /// <summary>Manager หรือ Hr เท่านั้น</summary>
    public RoleKind Recipient { get; set; }
    public Guid? GoalId { get; set; }
    public DateOnly OpenedOn { get; set; }
    public DateTime OpenedAt { get; set; }
    public DateOnly? ClosedOn { get; set; }
    public List<RequestMessage> Messages { get; set; } = [];
}

public class RequestMessage
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid RequestId { get; set; }
    public RoleKind By { get; set; }
    public DateOnly On { get; set; }
    public DateTime At { get; set; }
    /// <summary>เข้ารหัสในฐานข้อมูล</summary>
    public string Text { get; set; } = "";
}

public class Evaluation
{
    public string CaseId { get; set; } = "";
    public bool Goals { get; set; }
    public bool Learning { get; set; }
    public bool Teamwork { get; set; }
    public bool Discipline { get; set; }
    public string Comment { get; set; } = "";
    public bool RecommendPass { get; set; }
    public DateOnly SubmittedOn { get; set; }
}

public class ChecklistTemplate
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    /// <summary>ว่าง = ใช้ได้กับทุกหน่วยงานหรือทุกตำแหน่ง</summary>
    public string OrgUnit { get; set; } = "";
    public string Position { get; set; } = "";
    public int Revision { get; set; } = 1;
    public DateTime CreatedAt { get; set; }
    public List<ChecklistItem> Items { get; set; } = [];
}

public class ChecklistItem
{
    public string TemplateId { get; set; } = "";
    public string Key { get; set; } = "";
    public int Position { get; set; }
    public Department Department { get; set; }
    public string Title { get; set; } = "";
    public int Offset { get; set; }
    public Stage Stage { get; set; }
    public bool SiteOnly { get; set; }
    public bool Training { get; set; }
    public string? CourseId { get; set; }
    public bool Active { get; set; }
}

/// <summary>เพิ่มได้อย่างเดียว trigger ในฐานข้อมูลกันการแก้และลบ</summary>
public class AuditLog
{
    public long Id { get; set; }
    public string? CaseId { get; set; }
    /// <summary>วันที่ตามระบบ ต่างจาก At เมื่อใช้วันที่จำลอง</summary>
    public DateOnly On { get; set; }
    public DateTime At { get; set; }
    public Guid? UserId { get; set; }
    public string By { get; set; } = "";
    public string Text { get; set; } = "";
}

/// <summary>คิวอีเมลขาออก</summary>
public class Notification
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    /// <summary>กันส่งซ้ำ เช่น digest:2027-01-05:hr@example.com</summary>
    public string DedupeKey { get; set; } = "";
    public string Recipient { get; set; } = "";
    public string Subject { get; set; } = "";
    /// <summary>เข้ารหัส และล้างหลังส่ง เพราะมี OTP และลิงก์เชิญ</summary>
    public string Body { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateTime? SentAt { get; set; }
    public int Attempts { get; set; }
    public string? Error { get; set; }
}

public class IntegrationEvent
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Direction { get; set; } = "in";
    public string Type { get; set; } = "";
    public string Reference { get; set; } = "";
    public string Payload { get; set; } = "{}";
    public string Status { get; set; } = "";
    public string? Error { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class Setting
{
    public string Key { get; set; } = "";
    public string Value { get; set; } = "{}";
}

public class User
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public string Email { get; set; } = "";
    public string Name { get; set; } = "";
    public RoleKind Role { get; set; }
    public Department? Department { get; set; }
    public List<string> OrgUnits { get; set; } = [];
    /// <summary>มีเฉพาะพนักงานใหม่</summary>
    public string? CaseId { get; set; }
    /// <summary>พนักงานใหม่เข้าด้วย OTP จึงไม่มีรหัสผ่าน</summary>
    public string? PasswordHash { get; set; }
    public int FailedLogins { get; set; }
    public DateTime? LockedUntil { get; set; }
}

public class Session
{
    public string TokenHash { get; set; } = "";
    public Guid UserId { get; set; }
    public User User { get; set; } = null!;
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
}

public class LoginCode
{
    public Guid Id { get; set; } = Guid.CreateVersion7();
    public Guid UserId { get; set; }
    public string CodeHash { get; set; } = "";
    public DateTime CreatedAt { get; set; }
    public DateTime ExpiresAt { get; set; }
    public int Attempts { get; set; }
    public DateTime? UsedAt { get; set; }
}
