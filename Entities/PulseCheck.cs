namespace c2c_backend_onboarding.Entities;

public class PulseCheck
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string Stage { get; set; } = string.Empty;
    public int DayOffset { get; set; }
    public int MoodScore { get; set; } // 1..5
    public string MoodLabel { get; set; } = string.Empty;
    public string? Comment { get; set; }

    public bool IsAlertFlagged { get; set; }
    public bool AlertAcknowledged { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
