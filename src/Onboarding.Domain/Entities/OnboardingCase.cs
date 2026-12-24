using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Domain.Entities;

/// <summary>One onboarding case per new hire. Status moves by itself with the start date; HR only cancels.</summary>
public class OnboardingCase : Entity, IAudited
{
    public string EmployeeId { get; set; } = string.Empty;

    // Personal data received from Manpower (no national ID: Onboarding does not need it — PDPA data minimisation)
    public string? TitleTh { get; set; }
    public string FirstNameTh { get; set; } = string.Empty;
    public string LastNameTh { get; set; } = string.Empty;
    public string? FirstNameEn { get; set; }
    public string? LastNameEn { get; set; }
    public string? Gender { get; set; }
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public DateOnly? BirthDate { get; set; }
    public string? ProfileImageUrl { get; set; }

    // Job
    public EmploymentType EmploymentType { get; set; } = EmploymentType.PERMANENT;
    public string DepartmentCode { get; set; } = string.Empty;
    public string? DepartmentName { get; set; }
    public WorkLocationType WorkLocationType { get; set; } = WorkLocationType.OFFICE;
    public string? PositionCode { get; set; }
    public string PositionName { get; set; } = string.Empty;
    public string? ManpowerRequestId { get; set; }
    public DateOnly? HiredAt { get; set; }

    // People
    public string? SupervisorEmployeeId { get; set; }
    public string? SupervisorEmail { get; set; }
    public string? SupervisorName { get; set; }
    /// <summary>Supervisor could not be resolved; supervisor tasks were routed to HR and the dashboard warns.</summary>
    public bool SupervisorMissing { get; set; }
    public string? BuddyEmployeeId { get; set; }
    public string? BuddyName { get; set; }
    public string? BuddyEmail { get; set; }

    // First day info shown in the portal
    public string? FirstDayTime { get; set; }
    public string? FirstDayLocation { get; set; }
    public string? FirstDayMapUrl { get; set; }
    public string? DressCode { get; set; }
    public string? Note { get; set; }

    // State
    public DateOnly StartDate { get; set; }
    public CaseStatus Status { get; set; } = CaseStatus.PREBOARDING;
    public int ProgressPercent { get; set; }
    public bool Day1Ready { get; set; }
    public DateTimeOffset? SiteReadyAt { get; set; }
    public bool UsedFallbackTemplate { get; set; }
    public DateTimeOffset? LastEventAt { get; set; }
    public string? CancelledReason { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public DateTimeOffset? PersonalDataPurgedAt { get; set; }

    // Probation (day 119) — tracked separately from the 30-day onboarding window
    public ProbationStatus ProbationStatus { get; set; } = ProbationStatus.NOT_STARTED;
    public DateOnly? ProbationEndDate { get; set; }

    public ICollection<OnboardingTask> Tasks { get; set; } = [];
    public NewHireProfile? Profile { get; set; }

    Guid? IAudited.AuditCaseId => Id;

    public string FullNameTh => $"{TitleTh}{FirstNameTh} {LastNameTh}".Trim();
    public bool IsClosed => Status is CaseStatus.CANCELLED or CaseStatus.COMPLETED;

    /// <summary>Initial status for a case received from Manpower.</summary>
    public void InitialiseStatus(DateOnly today)
    {
        Status = StartDate <= today ? CaseStatus.IN_PROGRESS : CaseStatus.PREBOARDING;
        ProbationStatus = ProbationStatus.PENDING;
    }

    /// <summary>
    /// Daily transition rules (idempotent). PREBOARDING → IN_PROGRESS on the start date;
    /// IN_PROGRESS → COMPLETED when all onboarding-window tasks are finished and start + completionDays has passed.
    /// </summary>
    public bool Advance(DateOnly today, int completionDays, DateTimeOffset now)
    {
        if (Status == CaseStatus.PREBOARDING && StartDate <= today)
        {
            Status = CaseStatus.IN_PROGRESS;
            return true;
        }

        if (Status == CaseStatus.IN_PROGRESS
            && today >= StartDate.AddDays(completionDays)
            && OnboardingWindowTasks(completionDays).All(t => t.IsFinished))
        {
            Status = CaseStatus.COMPLETED;
            CompletedAt = now;
            return true;
        }

        return false;
    }

    /// <summary>Start date moved. If it moves into the future after the case started, the case goes back to PREBOARDING.</summary>
    public void ChangeStartDate(DateOnly newStartDate, DateOnly today, int probationDays)
    {
        EnsureOpen();
        StartDate = newStartDate;
        ProbationEndDate = newStartDate.AddDays(probationDays - 1);

        if (Status == CaseStatus.IN_PROGRESS && newStartDate > today)
            Status = CaseStatus.PREBOARDING;
        else if (Status == CaseStatus.PREBOARDING && newStartDate <= today)
            Status = CaseStatus.IN_PROGRESS;
    }

    /// <summary>Cancel the case and every unfinished task.</summary>
    public IReadOnlyList<OnboardingTask> Cancel(string? reason, DateTimeOffset now)
    {
        EnsureOpen();
        Status = CaseStatus.CANCELLED;
        CancelledReason = reason;
        CancelledAt = now;

        var cancelled = Tasks.Where(t => t.Status is TaskStatus.TODO or TaskStatus.IN_PROGRESS).ToList();
        foreach (var task in cancelled) task.Status = TaskStatus.CANCELLED;
        return cancelled;
    }

    /// <summary>progress = (DONE + SKIPPED) / tasks that are not CANCELLED. Also refreshes Day-1 Ready and Site Ready.</summary>
    public void RecalculateProgress(DateTimeOffset now)
    {
        var active = Tasks.Where(t => t.Status != TaskStatus.CANCELLED).ToList();
        ProgressPercent = active.Count == 0
            ? 0
            : (int)Math.Round(active.Count(t => t.IsFinished) * 100.0 / active.Count, MidpointRounding.AwayFromZero);

        var critical = active.Where(t => t.IsDay1Critical).ToList();
        Day1Ready = critical.Count > 0 && critical.All(t => t.IsFinished);

        if (WorkLocationType == WorkLocationType.SITE)
        {
            var gates = active.Where(t => t.IsSiteSafetyGate).ToList();
            var ready = gates.Count > 0 && gates.All(t => t.IsFinished);
            SiteReadyAt = ready ? SiteReadyAt ?? now : null;
        }
        else
        {
            SiteReadyAt = null;
        }
    }

    public IEnumerable<OnboardingTask> OnboardingWindowTasks(int completionDays) =>
        Tasks.Where(t => t.Status != TaskStatus.CANCELLED && t.OffsetDays <= completionDays);

    /// <summary>Which of the five journey stops the new hire is at today.</summary>
    public JourneyStop CurrentStop(DateOnly today) => JourneyStops.ForDay(today.DayNumber - StartDate.DayNumber);

    public void EnsureOpen()
    {
        if (Status == CaseStatus.CANCELLED)
            throw new DomainException("case_cancelled", "case นี้ถูกยกเลิกแล้ว");
    }
}
