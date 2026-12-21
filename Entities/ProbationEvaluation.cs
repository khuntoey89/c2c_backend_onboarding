namespace c2c_backend_onboarding.Entities;

public class ProbationEvaluation
{
    public Guid Id { get; set; }
    public Guid CaseId { get; set; }
    public OnboardingCase Case { get; set; } = null!;

    public string EvaluatorName { get; set; } = string.Empty;
    public int WorkTargetScore { get; set; }      // 1. ทำงานได้ตามเป้าหมาย (1..5)
    public int SystemLearningScore { get; set; }  // 2. เรียนรู้ระบบงานได้ดี (1..5)
    public int TeamworkScore { get; set; }        // 3. ทำงานร่วมกับทีม (1..5)
    public int DisciplineScore { get; set; }      // 4. วินัยและการมาทำงาน (1..5)
    public string? Feedback { get; set; }
    public string Decision { get; set; } = "PASS"; // PASS, EXTEND, FAIL
    public DateTimeOffset EvaluatedAt { get; set; } = DateTimeOffset.UtcNow;
}
