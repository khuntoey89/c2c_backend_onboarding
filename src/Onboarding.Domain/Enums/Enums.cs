// Enum member names intentionally match the wire/database values defined in the spec (UPPER_SNAKE_CASE).
#pragma warning disable CA1707
namespace Onboarding.Domain.Enums;

public enum CaseStatus { PREBOARDING, IN_PROGRESS, COMPLETED, CANCELLED }

/// <summary>"เลยกำหนด" is computed from due_date, never stored as a status.</summary>
public enum TaskStatus { TODO, IN_PROGRESS, DONE, SKIPPED, CANCELLED }

public enum AssigneeRole { HR, SUPERVISOR, IT, GA, FINANCE, SAFETY, TRAINING, BUDDY, NEW_HIRE }

public enum EmploymentType { PERMANENT, CONTRACT, DAILY, INTERN }

public enum WorkLocationType { OFFICE, SITE }

/// <summary>Teams whose members are maintained by HR (team_members.team).</summary>
public enum Team { HR, IT, GA, FINANCE, SAFETY, TRAINING }

public enum ProbationStatus { NOT_STARTED, PENDING, PASSED, EXTENDED, FAILED }

/// <summary>Special behaviour attached to a task: completing the action completes the task.</summary>
public enum TaskActionType { NONE, PROFILE_FORM, SELECT_BUDDY, SURVEY_WEEK1, SURVEY_DAY30, PROBATION_EVAL, ORIENTATION, PAYROLL_REVIEW, PARKING_REQUEST }

public enum NotificationStatus { PENDING, SENT, FAILED, SKIPPED }

public enum AttachmentCategory { GENERAL, PHOTO, BANK_BOOK, ID_COPY }

public enum EventDirection { INBOUND, OUTBOUND }

/// <summary>The five "จุดแวะ" of the new-hire journey (from the C2C TechX brief).</summary>
public enum JourneyStop { D14, D7, DAY1, MONTH1, DAY119 }

public enum SurveyKind { PULSE, WEEK1, DAY30 }

public enum ProbationDecision { PASS, EXTEND, FAIL }
