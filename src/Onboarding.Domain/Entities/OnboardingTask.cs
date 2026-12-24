using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Domain.Entities;

/// <summary>Copy of a template item for one case. Editable without touching the template.</summary>
public class OnboardingTask : Entity, IAudited
{
    public Guid CaseId { get; set; }
    public OnboardingCase? Case { get; set; }
    public Guid? TemplateItemId { get; set; }

    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AssigneeRole AssigneeRole { get; set; }
    /// <summary>Specific person; team members of the role's team also see the task.</summary>
    public string? AssigneeEmployeeId { get; set; }
    public string? AssigneeName { get; set; }
    /// <summary>Supervisor could not be resolved, so HR holds this task temporarily.</summary>
    public bool RoutedToHr { get; set; }

    public int OffsetDays { get; set; }
    public DateOnly DueDate { get; set; }
    public bool IsUrgent { get; set; }
    public TaskStatus Status { get; set; } = TaskStatus.TODO;
    public DateTimeOffset? CompletedAt { get; set; }
    public string? CompletedBy { get; set; }
    public string? Note { get; set; }
    public int SortOrder { get; set; }

    public bool RequiresAttachment { get; set; }
    public bool IsDay1Critical { get; set; }
    public bool IsSiteSafetyGate { get; set; }
    public TaskActionType ActionType { get; set; } = TaskActionType.NONE;
    public List<Guid> BlockedByTaskIds { get; set; } = [];

    public ICollection<TaskAttachment> Attachments { get; set; } = [];

    Guid? IAudited.AuditCaseId => CaseId;

    public bool IsFinished => Status is TaskStatus.DONE or TaskStatus.SKIPPED;
    public bool IsOpen => Status is TaskStatus.TODO or TaskStatus.IN_PROGRESS;
    public bool IsOverdue(DateOnly today) => IsOpen && DueDate < today;

    /// <summary>Change status following the rules: blocked tasks cannot start, attachment-required tasks need a file before DONE.</summary>
    public void ChangeStatus(TaskStatus next, IReadOnlyCollection<OnboardingTask> siblings, string actor, DateTimeOffset now, bool hasAttachment)
    {
        if (Status == TaskStatus.CANCELLED)
            throw new DomainException("task_cancelled", "งานนี้ถูกยกเลิกแล้ว");
        if (next == TaskStatus.CANCELLED)
            throw new DomainException("invalid_status", "ยกเลิกงานได้ผ่านการยกเลิก case เท่านั้น ใช้ SKIPPED สำหรับงานที่ไม่ต้องทำ");

        if (next is TaskStatus.IN_PROGRESS or TaskStatus.DONE && IsBlocked(siblings))
            throw new DomainException("task_blocked", "งานนี้ต้องรองานก่อนหน้าให้เสร็จก่อน");

        if (next == TaskStatus.DONE && RequiresAttachment && !hasAttachment)
            throw new DomainException("attachment_required", "งานนี้ต้องแนบไฟล์ก่อนกดเสร็จ");

        Status = next;
        if (IsFinished)
        {
            CompletedAt ??= now;
            CompletedBy ??= actor;
        }
        else
        {
            CompletedAt = null;
            CompletedBy = null;
        }
    }

    public bool IsBlocked(IReadOnlyCollection<OnboardingTask> siblings) =>
        BlockedByTaskIds.Count > 0 &&
        siblings.Where(s => BlockedByTaskIds.Contains(s.Id)).Any(s => !s.IsFinished && s.Status != TaskStatus.CANCELLED);
}
