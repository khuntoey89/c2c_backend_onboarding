namespace c2c_backend_onboarding.Entities;

public class OnboardingCase
{
    public Guid Id { get; set; }
    public string ManpowerRequestNo { get; set; } = string.Empty;
    public string InviteToken { get; set; } = string.Empty;

    // Personal info from Manpower (Section 5.2)
    public string TitleTh { get; set; } = string.Empty;
    public string FirstNameTh { get; set; } = string.Empty;
    public string LastNameTh { get; set; } = string.Empty;
    public string FirstNameEn { get; set; } = string.Empty;
    public string LastNameEn { get; set; } = string.Empty;
    public string Gender { get; set; } = string.Empty;
    public string NationalId { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public DateOnly BirthDate { get; set; }
    public string? ProfileImageUrl { get; set; }

    // Account & Additional info filled by New Hire
    public string PersonalEmail { get; set; } = string.Empty;
    public string? CompanyEmail { get; set; }
    public string? Nickname { get; set; }
    public string? CurrentAddress { get; set; }

    // Job & Organization info
    public string EmploymentType { get; set; } = "PERMANENT"; // PERMANENT, CONTRACT, DAILY, INTERN
    public string DepartmentName { get; set; } = string.Empty;
    public string PositionTitle { get; set; } = string.Empty;
    public string SupervisorName { get; set; } = string.Empty;
    public string SupervisorEmail { get; set; } = string.Empty;
    public string? BuddyName { get; set; }

    // Dates & 119-Day Journey State
    public DateOnly HireDate { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly ProbationEndDate { get; set; }
    public int SimulatedDayOffset { get; set; } = -14; // -14, -7, 1, 15, 112, 119
    public string CurrentStage { get; set; } = "D14_DOCS"; // D14_DOCS, D7_PREBOARD, DAY1_ARRIVAL, MONTH1_LEARN, DAY119_EVAL, COMPLETED
    public string OverallStatus { get; set; } = "IN_PROGRESS"; // IN_PROGRESS, PASSED_PROBATION, FAILED_PROBATION, WITHDRAWN

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    // Navigation properties
    public ICollection<OnboardingDocument> Documents { get; set; } = [];
    public ICollection<ReadinessTask> ReadinessTasks { get; set; } = [];
    public ICollection<OrientationProgress> OrientationProgresses { get; set; } = [];
    public ICollection<EmployeeBenefit> Benefits { get; set; } = [];
    public ICollection<PulseCheck> PulseChecks { get; set; } = [];
    public ProbationEvaluation? ProbationEvaluation { get; set; }
    public ICollection<OnboardingNotification> Notifications { get; set; } = [];
}
