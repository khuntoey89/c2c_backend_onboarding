using Onboarding.Domain.Enums;

namespace Onboarding.Domain.Entities;

public class TaskAttachment : Entity, IAudited
{
    public Guid TaskId { get; set; }
    public OnboardingTask? Task { get; set; }
    public Guid CaseId { get; set; }
    /// <summary>Object key in the private bucket (UUID based, never the original file name).</summary>
    public string FileKey { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public string ContentType { get; set; } = string.Empty;
    public long SizeBytes { get; set; }
    public string UploadedBy { get; set; } = string.Empty;
    public AttachmentCategory Category { get; set; } = AttachmentCategory.GENERAL;
    /// <summary>File removed (e.g. bank book after payroll review, or retention). Metadata stays for the record.</summary>
    public DateTimeOffset? PurgedAt { get; set; }

    Guid? IAudited.AuditCaseId => CaseId;
}

/// <summary>Information Manpower does not send; filled in by the new hire in the portal.</summary>
public class NewHireProfile : IHasTimestamps, IAudited
{
    public Guid CaseId { get; set; }
    public OnboardingCase? Case { get; set; }
    public string? Nickname { get; set; }
    public string? Address { get; set; }
    public string? EmergencyContactName { get; set; }
    public string? EmergencyContactRelation { get; set; }
    public string? EmergencyContactPhone { get; set; }
    public string? ShirtSize { get; set; }
    public string? ShoeSize { get; set; }
    public string? DietaryNote { get; set; }
    public bool NeedsParking { get; set; }
    public string? VehiclePlate { get; set; }
    public DateTimeOffset? PrivacyAcceptedAt { get; set; }
    /// <summary>Null while the form is a draft.</summary>
    public DateTimeOffset? SubmittedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }

    Guid? IAudited.AuditCaseId => CaseId;
}

public class TeamMember : Entity
{
    public string EmployeeId { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public Team Team { get; set; }
    public bool IsActive { get; set; } = true;
}

/// <summary>Read-only mirror of company staff used to look up supervisors, buddies and team members (stands in for the Manpower employee search API).</summary>
public class StaffDirectoryEntry : Entity
{
    public string EmployeeId { get; set; } = string.Empty;
    public string DisplayName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? DepartmentCode { get; set; }
    public string? PositionName { get; set; }
    public string? Nickname { get; set; }
}

public class MagicLinkToken : Entity
{
    public Guid CaseId { get; set; }
    public string Email { get; set; } = string.Empty;
    /// <summary>SHA-256 of the token. The token itself is never stored.</summary>
    public string TokenHash { get; set; } = string.Empty;
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? UsedAt { get; set; }
}

public class Notification : Entity
{
    public string RecipientEmail { get; set; } = string.Empty;
    public string? RecipientName { get; set; }
    public string Type { get; set; } = string.Empty;
    public Guid? CaseId { get; set; }
    public Guid? TaskId { get; set; }
    public string Subject { get; set; } = string.Empty;
    public string BodyHtml { get; set; } = string.Empty;
    /// <summary>Unique key that prevents sending the same notification twice (e.g. digest:{email}:{date}).</summary>
    public string DedupKey { get; set; } = string.Empty;
    public NotificationStatus Status { get; set; } = NotificationStatus.PENDING;
    public int Attempts { get; set; }
    public DateTimeOffset? NextAttemptAt { get; set; }
    public DateTimeOffset? SentAt { get; set; }
    public string? Error { get; set; }
}

public class IntegrationEvent
{
    public Guid EventId { get; set; }
    public EventDirection Direction { get; set; } = EventDirection.INBOUND;
    public string EventType { get; set; } = string.Empty;
    public string PayloadJson { get; set; } = "{}";
    public DateTimeOffset? OccurredAt { get; set; }
    public DateTimeOffset ReceivedAt { get; set; }
    public DateTimeOffset? ProcessedAt { get; set; }
    /// <summary>PROCESSED, STALE_IGNORED, FAILED, PENDING (outbound), DELIVERED, NO_ENDPOINT.</summary>
    public string? Result { get; set; }
    public string? Error { get; set; }
    public Guid? CaseId { get; set; }
    public int Attempts { get; set; }
    public DateTimeOffset? NextAttemptAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public class AuditLog
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string Actor { get; set; } = string.Empty;
    public string Action { get; set; } = string.Empty;
    public string Entity { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public Guid? CaseId { get; set; }
    public string? BeforeJson { get; set; }
    public string? AfterJson { get; set; }
    public DateTimeOffset At { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public class SurveyResponse : Entity
{
    public Guid CaseId { get; set; }
    public SurveyKind Kind { get; set; }
    public JourneyStop Stop { get; set; }
    public int MoodScore { get; set; }
    /// <summary>Answers to the structured questions (week-1 / day-30 surveys) as JSON.</summary>
    public string AnswersJson { get; set; } = "{}";
    public string? Comment { get; set; }
    public bool IsAlert { get; set; }
    public DateTimeOffset? AcknowledgedAt { get; set; }
    public string? AcknowledgedBy { get; set; }
}

public class ProbationEvaluation : Entity, IAudited
{
    public Guid CaseId { get; set; }
    public string EvaluatorEmployeeId { get; set; } = string.Empty;
    public string EvaluatorName { get; set; } = string.Empty;
    public int WorkTargetScore { get; set; }
    public int SystemLearningScore { get; set; }
    public int TeamworkScore { get; set; }
    public int DisciplineScore { get; set; }
    public string? Feedback { get; set; }
    public ProbationDecision Decision { get; set; }

    Guid? IAudited.AuditCaseId => CaseId;
}

public class OrientationModule : Entity
{
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string ContentMarkdown { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public int SortOrder { get; set; }
}

public class OrientationProgress : Entity
{
    public Guid CaseId { get; set; }
    public Guid ModuleId { get; set; }
    public DateTimeOffset CompletedAt { get; set; }
}
