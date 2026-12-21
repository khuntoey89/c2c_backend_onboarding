namespace c2c_backend_onboarding.Entities;

public class ReadinessTask
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string OwnerTeam { get; set; } = string.Empty; // IT, ADMIN, HR, PAYROLL, SUPERVISOR, BUDDY
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public int DueDayOffset { get; set; } = -3;
    public string Status { get; set; } = "NOT_STARTED"; // NOT_STARTED, IN_PROGRESS, DONE, BLOCKED
    public string? UpdatedBy { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
}
