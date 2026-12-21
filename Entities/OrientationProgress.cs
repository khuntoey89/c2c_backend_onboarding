namespace c2c_backend_onboarding.Entities;

public class OrientationProgress
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public Guid ModuleId { get; set; }
    public OrientationModule Module { get; set; } = null!;

    public string Status { get; set; } = "NOT_STARTED"; // NOT_STARTED, COMPLETED
    public DateTimeOffset? CompletedAt { get; set; }
}
