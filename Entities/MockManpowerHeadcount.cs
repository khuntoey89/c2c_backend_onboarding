namespace c2c_backend_onboarding.Entities;

public class MockManpowerHeadcount
{
    public Guid Id { get; set; }
    public string DepartmentName { get; set; } = string.Empty;
    public string PositionTitle { get; set; } = string.Empty;
    public string ManpowerRequestNo { get; set; } = string.Empty;
    public int QuotaTotal { get; set; }
    public int HeadcountFilled { get; set; }
    public string Status { get; set; } = "VACANT"; // VACANT, IN_ONBOARDING, FILLED
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
