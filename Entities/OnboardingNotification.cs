namespace c2c_backend_onboarding.Entities;

public class OnboardingNotification
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string TargetRole { get; set; } = string.Empty; // NEW_HIRE, HR, SUPERVISOR
    public string Type { get; set; } = string.Empty;       // MANPOWER_NEW_HIRE, PULSE_ALERT, EVAL_REMINDER, PROBATION_RESULT, INFO
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public bool IsRead { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
