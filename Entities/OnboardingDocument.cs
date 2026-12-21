namespace c2c_backend_onboarding.Entities;

public class OnboardingDocument
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string DocType { get; set; } = string.Empty;
    public string DocLabelTh { get; set; } = string.Empty;
    public bool IsRequired { get; set; } = true;

    // Mock upload metadata (no binary disk storage)
    public string? FileName { get; set; }
    public int? FileSizeKb { get; set; }
    public string? MimeType { get; set; }

    public string Status { get; set; } = "PENDING"; // PENDING, SUBMITTED, APPROVED, REJECTED
    public string? ReviewNote { get; set; }
    public DateTimeOffset? UploadedAt { get; set; }
    public DateTimeOffset? ReviewedAt { get; set; }
}
