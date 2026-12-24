namespace Onboarding.Application.Abstractions;

public class OnboardingOptions
{
    public const string Section = "Onboarding";
    /// <summary>Onboarding window: case completes when its tasks are done and start + this many days has passed.</summary>
    public int CompletionDays { get; set; } = 30;
    public int ProbationDays { get; set; } = 119;
    public int ProbationReminderDaysBefore { get; set; } = 7;
    /// <summary>Base URL of the web app, used in email links.</summary>
    public string WebBaseUrl { get; set; } = "http://localhost:3000";
    public string DefaultFirstDayTime { get; set; } = "08:30";
    public string DefaultOfficeLocation { get; set; } = "ศุภาลัย แกรนด์ ทาวเวอร์ ชั้น 33 (ฝ่ายทรัพยากรบุคคล) ถ.พระราม 3";
    public string DefaultOfficeMapUrl { get; set; } = "https://maps.google.com/?q=Supalai+Grand+Tower";
    public string DefaultSiteLocation { get; set; } = "สำนักงานโครงการ (หัวหน้างานจะแจ้งไซต์ที่ประจำ)";
    public string DefaultDressCode { get; set; } = "ชุดสุภาพ (เสื้อเชิ้ต/เสื้อมีปก) รองเท้าหุ้มส้น";
    public string DefaultSiteDressCode { get; set; } = "เสื้อแขนยาว กางเกงขายาว รองเท้าเซฟตี้ (PPE ครบจะได้รับจาก GA)";
}

public class MagicLinkOptions
{
    public const string Section = "MagicLink";
    public int TokenMinutes { get; set; } = 15;
    public int SessionDays { get; set; } = 7;
    public int MaxRequestsPerHour { get; set; } = 5;
}

public class RetentionOptions
{
    public const string Section = "Retention";
    /// <summary>Personal data and files of CANCELLED cases are deleted after this many days (company policy).</summary>
    public int CancelledCaseDays { get; set; } = 90;
}

public class AttachmentOptions
{
    public const string Section = "Attachments";
    public long MaxBytes { get; set; } = 10 * 1024 * 1024;
    public int LinkMinutes { get; set; } = 5;
    /// <summary>Secret used to sign short-lived download links.</summary>
    public string SigningKey { get; set; } = string.Empty;
}
