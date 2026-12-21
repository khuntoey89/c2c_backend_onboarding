namespace c2c_backend_onboarding.Dtos;

// --- Integration (Manpower -> Onboarding) ---
public record ManpowerNewHireRequest(
    string ManpowerRequestNo,
    string TitleTh,
    string FirstNameTh,
    string LastNameTh,
    string FirstNameEn,
    string LastNameEn,
    string Gender,
    string NationalId,
    string Phone,
    DateOnly BirthDate,
    string? ProfileImageUrl,
    string Email,
    string EmploymentType,
    string HireStatus,
    DateOnly HireDate,
    DateOnly StartDate,
    string DepartmentName,
    string PositionTitle,
    string SupervisorName,
    string SupervisorEmail
);

public record ManpowerNewHireResponse(
    Guid CaseId,
    string InviteToken,
    string InviteUrl,
    string CurrentStage
);

// --- Demo Control ---
public record TimeTravelRequest(int DayOffset);

// --- New Hire ---
public record UpdateProfileRequest(string? Nickname, string? CurrentAddress);

public record MockUploadDocumentRequest(string FileName, int FileSizeKb, string MimeType);

public record SubmitPulseCheckRequest(
    string Stage,
    int MoodScore,
    string MoodLabel,
    string? Comment
);

// --- HR ---
public record ReviewDocumentRequest(string Status, string? ReviewNote);

public record UpdateReadinessTaskRequest(string Status, string? UpdatedBy, string? CompanyEmail);

// --- Supervisor ---
public record SubmitProbationEvaluationRequest(
    string EvaluatorName,
    int WorkTargetScore,
    int SystemLearningScore,
    int TeamworkScore,
    int DisciplineScore,
    string? Feedback,
    string Decision // PASS, EXTEND, FAIL
);
