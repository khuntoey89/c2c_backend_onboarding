namespace c2c_backend_onboarding.Entities;

public class EmployeeBenefit
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string BenefitCode { get; set; } = string.Empty;
    public string TitleTh { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public DateOnly EffectiveDate { get; set; }
    public string Status { get; set; } = "UPCOMING"; // UPCOMING, ACTIVE
}
