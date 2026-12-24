using Onboarding.Domain.Enums;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Dtos;

// ---------- Manpower → Onboarding events ----------

public static class ManpowerEventTypes
{
    public const string Confirmed = "hire.confirmed";
    public const string StartDateChanged = "hire.start_date_changed";
    public const string Updated = "hire.updated";
    public const string Cancelled = "hire.cancelled";
    public const string ProbationPassed = "hire.probation_passed"; // outbound: position is truly "filled"

    public static readonly string[] Inbound = [Confirmed, StartDateChanged, Updated, Cancelled];
}

public record ManpowerEvent(
    Guid EventId,
    string EventType,
    DateTimeOffset OccurredAt,
    ManpowerEmployee? Employee,
    ManpowerJob? Job,
    string? Reason = null);

public record ManpowerEmployee(
    string EmployeeId,
    string? TitleTh,
    string? FirstNameTh,
    string? LastNameTh,
    string? FirstNameEn,
    string? LastNameEn,
    string? Gender,
    string? Email,
    string? Phone,
    DateOnly? BirthDate,
    string? ProfileImageUrl);

public record ManpowerJob(
    string? EmploymentType,
    string? DepartmentCode,
    string? DepartmentName,
    string? PositionCode,
    string? PositionName,
    string? SupervisorEmployeeId,
    string? SupervisorEmail,
    DateOnly? StartDate,
    DateOnly? HiredAt,
    string? ManpowerRequestId,
    /// <summary>Not confirmed that Manpower has it; HR can set it on the case otherwise.</summary>
    string? WorkLocationType = null,
    string? SupervisorName = null);

public enum EventOutcome { Accepted, Duplicate, Stale, Conflict }

public record EventResult(EventOutcome Outcome, Guid? CaseId, string Message);

// ---------- Cases ----------

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public record CaseQuery(CaseStatus? Status, DateOnly? StartFrom, DateOnly? StartTo, string? Dept, string? Q, int Page = 1, int PageSize = 20);

public record CaseListItem(
    Guid Id,
    string EmployeeId,
    string FullNameTh,
    string? FullNameEn,
    string PositionName,
    string DepartmentCode,
    string? DepartmentName,
    EmploymentType EmploymentType,
    WorkLocationType WorkLocationType,
    DateOnly StartDate,
    int DaysToStart,
    CaseStatus Status,
    int ProgressPercent,
    bool Day1Ready,
    bool? SiteReady,
    int OverdueTasks,
    string? SupervisorName,
    bool SupervisorMissing,
    string? BuddyName,
    JourneyStop Stop);

public record TaskDto(
    Guid Id,
    Guid CaseId,
    string Title,
    string? Description,
    AssigneeRole AssigneeRole,
    string? AssigneeEmployeeId,
    string? AssigneeName,
    bool RoutedToHr,
    int OffsetDays,
    string Group,
    DateOnly DueDate,
    bool IsOverdue,
    bool IsUrgent,
    TaskStatus Status,
    DateTimeOffset? CompletedAt,
    string? CompletedBy,
    string? Note,
    bool RequiresAttachment,
    bool IsDay1Critical,
    bool IsSiteSafetyGate,
    TaskActionType ActionType,
    bool IsBlocked,
    IReadOnlyList<string> BlockedBy,
    IReadOnlyList<AttachmentDto> Attachments,
    bool CanEdit);

public record AttachmentDto(Guid Id, string FileName, string ContentType, long SizeBytes, AttachmentCategory Category, string UploadedBy, DateTimeOffset UploadedAt, bool Purged);

public record PersonDto(string? EmployeeId, string? Name, string? Email, string? Position, string? Nickname);

public record ProfileDto(
    string? Nickname, string? Address, string? EmergencyContactName, string? EmergencyContactRelation, string? EmergencyContactPhone,
    string? ShirtSize, string? ShoeSize, string? DietaryNote, bool NeedsParking, string? VehiclePlate,
    DateTimeOffset? PrivacyAcceptedAt, DateTimeOffset? SubmittedAt);

public record CaseDetailDto(
    Guid Id,
    string EmployeeId,
    string? TitleTh,
    string FirstNameTh,
    string LastNameTh,
    string? FirstNameEn,
    string? LastNameEn,
    string? Gender,
    string? Email,
    string? Phone,
    DateOnly? BirthDate,
    string? ProfileImageUrl,
    EmploymentType EmploymentType,
    string DepartmentCode,
    string? DepartmentName,
    WorkLocationType WorkLocationType,
    string? PositionCode,
    string PositionName,
    string? ManpowerRequestId,
    DateOnly? HiredAt,
    DateOnly StartDate,
    int DaysToStart,
    CaseStatus Status,
    int ProgressPercent,
    bool Day1Ready,
    DateTimeOffset? SiteReadyAt,
    bool UsedFallbackTemplate,
    bool SupervisorMissing,
    PersonDto Supervisor,
    PersonDto? Buddy,
    string? FirstDayTime,
    string? FirstDayLocation,
    string? FirstDayMapUrl,
    string? DressCode,
    string? Note,
    string? CancelledReason,
    ProbationStatus ProbationStatus,
    DateOnly? ProbationEndDate,
    JourneyStop Stop,
    ProfileDto? Profile,
    IReadOnlyList<TaskDto> Tasks,
    IReadOnlyList<SurveyDto> Surveys,
    ProbationEvaluationDto? ProbationEvaluation,
    CasePermissions Permissions);

public record CasePermissions(bool CanEdit, bool CanCancel, bool CanAddTask, bool CanSetBuddy, bool CanEvaluateProbation);

public record UpdateCaseRequest(
    string? Note,
    string? BuddyEmployeeId,
    WorkLocationType? WorkLocationType,
    string? FirstDayTime,
    string? FirstDayLocation,
    string? FirstDayMapUrl,
    string? DressCode);

public record CancelCaseRequest(string Reason);

public record AddTaskRequest(string Title, string? Description, AssigneeRole AssigneeRole, string? AssigneeEmployeeId, int? OffsetDays, DateOnly? DueDate, bool RequiresAttachment = false, bool IsDay1Critical = false);

public record SetBuddyRequest(string EmployeeId);

public record UpdateTaskRequest(TaskStatus? Status, string? Note, string? AssigneeEmployeeId, DateOnly? DueDate);

public record TimelineEntry(DateTimeOffset At, string Actor, string Action, string Entity, string Summary, string? BeforeJson, string? AfterJson);

// ---------- My tasks ----------

public record MyTaskDto(TaskDto Task, string CaseName, string PositionName, string? DepartmentName, DateOnly StartDate, WorkLocationType WorkLocationType, string Bucket);

// ---------- New hire portal ----------

public record NewHireHomeDto(
    Guid CaseId,
    string FullNameTh,
    string? Nickname,
    string PositionName,
    string? DepartmentName,
    WorkLocationType WorkLocationType,
    DateOnly StartDate,
    int DaysToStart,
    int DayNumber,
    CaseStatus Status,
    JourneyStop Stop,
    int ProgressPercent,
    bool Day1Ready,
    DateTimeOffset? SiteReadyAt,
    string? FirstDayTime,
    string? FirstDayLocation,
    string? FirstDayMapUrl,
    string? DressCode,
    PersonDto Supervisor,
    PersonDto? Buddy,
    ProfileDto? Profile,
    IReadOnlyList<TaskDto> MyTasks,
    IReadOnlyList<PreparedForYouDto> PreparedForYou,
    IReadOnlyList<JourneyStopDto> Journey,
    IReadOnlyList<BenefitDto> Benefits,
    IReadOnlyList<SurveyDto> Surveys,
    IReadOnlyList<string> PendingSurveys,
    ProbationStatus ProbationStatus,
    DateOnly? ProbationEndDate);

/// <summary>Tasks other teams do for the new hire — shown read-only ("คอมพิวเตอร์พร้อมแล้ว").</summary>
public record PreparedForYouDto(Guid TaskId, string Title, AssigneeRole Team, TaskStatus Status, DateOnly DueDate, DateTimeOffset? CompletedAt, string Group);

public record JourneyStopDto(JourneyStop Stop, string Title, DateOnly Date, bool IsCurrent, bool IsPast, int TasksTotal, int TasksDone, int? Mood);

public record BenefitDto(string Code, string Title, string Description, DateOnly EffectiveDate, bool IsActive);

public record SaveProfileRequest(
    string? Nickname, string? Address, string? EmergencyContactName, string? EmergencyContactRelation, string? EmergencyContactPhone,
    string? ShirtSize, string? ShoeSize, string? DietaryNote, bool NeedsParking, string? VehiclePlate,
    bool AcceptPrivacy, bool Submit);

public record SubmitSurveyRequest(SurveyKind Kind, int MoodScore, Dictionary<string, string>? Answers, string? Comment);

public record SurveyDto(Guid Id, SurveyKind Kind, JourneyStop Stop, int MoodScore, string? Comment, bool IsAlert, DateTimeOffset CreatedAt, DateTimeOffset? AcknowledgedAt);

public record OrientationModuleDto(Guid Id, string Code, string Title, string Summary, string ContentMarkdown, int DurationMinutes, bool Completed);

public record ProbationEvaluationRequest(int WorkTargetScore, int SystemLearningScore, int TeamworkScore, int DisciplineScore, string? Feedback, ProbationDecision Decision);

public record ProbationEvaluationDto(string EvaluatorName, int WorkTargetScore, int SystemLearningScore, int TeamworkScore, int DisciplineScore, string? Feedback, ProbationDecision Decision, DateTimeOffset EvaluatedAt);

// ---------- Templates ----------

public record TemplateDto(
    Guid Id, string Name, string? Description, IReadOnlyList<EmploymentType> EmploymentTypes, IReadOnlyList<string> DepartmentCodes,
    IReadOnlyList<WorkLocationType> WorkLocationTypes, bool IsActive, bool IsFallback, int Version, IReadOnlyList<TemplateItemDto> Items, DateTimeOffset UpdatedAt);

public record TemplateItemDto(
    Guid? Id, string Title, string? Description, AssigneeRole AssigneeRole, int OffsetDays, bool RequiresAttachment, int SortOrder,
    bool IsDay1Critical, bool IsSiteSafetyGate, TaskActionType ActionType, IReadOnlyList<Guid>? DependsOnItemIds);

public record SaveTemplateRequest(
    string Name, string? Description, List<EmploymentType>? EmploymentTypes, List<string>? DepartmentCodes, List<WorkLocationType>? WorkLocationTypes,
    bool IsActive, List<TemplateItemDto> Items);

public record PreviewRequest(DateOnly StartDate);

public record PreviewItem(string Title, AssigneeRole AssigneeRole, int OffsetDays, DateOnly DueDate, bool IsUrgent, string Group, bool IsDay1Critical, IReadOnlyList<string> WaitsFor);

// ---------- Team members ----------

public record TeamMemberDto(Guid Id, string EmployeeId, string Email, string DisplayName, Team Team, bool IsActive, int OpenTasks);

public record AddTeamMemberRequest(string EmployeeId, string Email, string DisplayName, Team Team);

public record DirectoryEntryDto(string EmployeeId, string DisplayName, string Email, string? DepartmentCode, string? PositionName, string? Nickname);

// ---------- Dashboard ----------

public record DashboardSummary(
    IReadOnlyDictionary<string, int> CountsByStatus,
    int OverdueTasks,
    int Day1NotReady,
    IReadOnlyList<CaseListItem> StartingSoon,
    IReadOnlyList<TeamOverdue> OverdueByTeam,
    IReadOnlyList<DashboardAlert> Alerts,
    IReadOnlyList<MoodPoint> MoodByStop,
    IReadOnlyList<TeamSpeed> TeamSpeed,
    IReadOnlyList<SurveyAlertDto> SurveyAlerts);

public record TeamOverdue(AssigneeRole Team, int Overdue, int Open, IReadOnlyList<OverdueTaskItem> Items);

public record OverdueTaskItem(Guid TaskId, Guid CaseId, string Title, string CaseName, DateOnly DueDate, int DaysOverdue, string? AssigneeName);

public record DashboardAlert(string Kind, Guid CaseId, string CaseName, string Message);

public record MoodPoint(JourneyStop Stop, double? AverageMood, int Responses);

public record TeamSpeed(AssigneeRole Team, double? AverageDaysToClose, int Closed);

public record SurveyAlertDto(Guid SurveyId, Guid CaseId, string CaseName, SurveyKind Kind, JourneyStop Stop, int MoodScore, string? Comment, DateTimeOffset CreatedAt);

// ---------- Me ----------

public record MeDto(string Kind, string? EmployeeId, string? Name, string? Email, IReadOnlyList<string> Roles, IReadOnlyList<Team> Teams, Guid? CaseId);
