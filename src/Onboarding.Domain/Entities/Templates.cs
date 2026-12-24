using Onboarding.Domain.Enums;

namespace Onboarding.Domain.Entities;

/// <summary>Checklist template. An empty array means "applies to every value".</summary>
public class TaskTemplate : Entity
{
    public string Name { get; set; } = string.Empty;
    public string? Description { get; set; }
    public List<EmploymentType> EmploymentTypes { get; set; } = [];
    public List<string> DepartmentCodes { get; set; } = [];
    public List<WorkLocationType> WorkLocationTypes { get; set; } = [];
    public bool IsActive { get; set; } = true;
    /// <summary>Used when no other template matches (and HR is notified).</summary>
    public bool IsFallback { get; set; }
    public int Version { get; set; } = 1;
    public ICollection<TemplateItem> Items { get; set; } = [];

    public bool Matches(EmploymentType employmentType, string departmentCode, WorkLocationType location) =>
        IsActive && !IsFallback
        && (EmploymentTypes.Count == 0 || EmploymentTypes.Contains(employmentType))
        && (DepartmentCodes.Count == 0 || DepartmentCodes.Contains(departmentCode, StringComparer.OrdinalIgnoreCase))
        && (WorkLocationTypes.Count == 0 || WorkLocationTypes.Contains(location));
}

public class TemplateItem : Entity
{
    public Guid TemplateId { get; set; }
    public TaskTemplate? Template { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public AssigneeRole AssigneeRole { get; set; }
    /// <summary>Days relative to the start date, e.g. −7, 0, +30.</summary>
    public int OffsetDays { get; set; }
    public bool RequiresAttachment { get; set; }
    public int SortOrder { get; set; }
    public bool IsDay1Critical { get; set; }
    public bool IsSiteSafetyGate { get; set; }
    public TaskActionType ActionType { get; set; } = TaskActionType.NONE;
    public List<Guid> DependsOnItemIds { get; set; } = [];
}
