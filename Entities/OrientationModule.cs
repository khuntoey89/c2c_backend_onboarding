namespace c2c_backend_onboarding.Entities;

public class OrientationModule
{
    public Guid Id { get; set; }
    public string Code { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Summary { get; set; } = string.Empty;
    public string ContentMarkdown { get; set; } = string.Empty;
    public int DurationMinutes { get; set; }
    public int SortOrder { get; set; }

    public ICollection<OrientationProgress> Progresses { get; set; } = [];
}
