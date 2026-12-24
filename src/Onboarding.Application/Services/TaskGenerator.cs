using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Services;

/// <summary>Builds a case's tasks from the matching templates and decides who is responsible for each one.</summary>
public class TaskGenerator(IAppDbContext db, IClock clock)
{
    /// <summary>Templates that match the case. Several matches are merged; none → the fallback template.</summary>
    public async Task<(List<TaskTemplate> Templates, bool UsedFallback)> SelectTemplatesAsync(EmploymentType employmentType, string departmentCode, WorkLocationType location, CancellationToken ct)
    {
        var all = await db.Templates.Include(t => t.Items).Where(t => t.IsActive).ToListAsync(ct);
        var matched = all.Where(t => t.Matches(employmentType, departmentCode, location)).ToList();
        if (matched.Count > 0) return (matched, false);
        return (all.Where(t => t.IsFallback).ToList(), true);
    }

    /// <summary>Merge items of several templates; the same title + role appearing twice becomes one task.</summary>
    public static List<TemplateItem> MergeItems(IEnumerable<TaskTemplate> templates) => MergeItems(templates, out _);

    /// <param name="aliases">Dropped duplicate item id → the item kept in its place, so dependencies across templates still resolve.</param>
    public static List<TemplateItem> MergeItems(IEnumerable<TaskTemplate> templates, out Dictionary<Guid, Guid> aliases)
    {
        aliases = [];
        var kept = new List<TemplateItem>();
        foreach (var group in templates.SelectMany(t => t.Items).GroupBy(i => (Title: i.Title.Trim().ToLowerInvariant(), i.AssigneeRole)))
        {
            var first = group.OrderBy(i => i.OffsetDays).ThenBy(i => i.SortOrder).First();
            kept.Add(first);
            foreach (var dup in group.Where(i => i.Id != first.Id)) aliases[dup.Id] = first.Id;
        }
        return kept.OrderBy(i => i.OffsetDays).ThenBy(i => i.SortOrder).ToList();
    }

    public async Task<List<OnboardingTask>> GenerateAsync(OnboardingCase c, CancellationToken ct)
    {
        var (templates, usedFallback) = await SelectTemplatesAsync(c.EmploymentType, c.DepartmentCode, c.WorkLocationType, ct);
        c.UsedFallbackTemplate = usedFallback;
        var items = MergeItems(templates, out var aliases);

        var assigner = await CreateAssignerAsync(ct);
        var today = clock.Today;
        var map = new Dictionary<Guid, OnboardingTask>();
        var order = 0;

        foreach (var item in items)
        {
            var due = DueDateCalculator.Calculate(c.StartDate, item.OffsetDays, today);
            var task = new OnboardingTask
            {
                CaseId = c.Id,
                TemplateItemId = item.Id,
                Title = item.Title,
                Description = item.Description,
                AssigneeRole = item.AssigneeRole,
                OffsetDays = item.OffsetDays,
                DueDate = due.Date,
                IsUrgent = due.IsUrgent,
                RequiresAttachment = item.RequiresAttachment,
                IsDay1Critical = item.IsDay1Critical,
                IsSiteSafetyGate = item.IsSiteSafetyGate && c.WorkLocationType == WorkLocationType.SITE,
                ActionType = item.ActionType,
                SortOrder = order++,
            };
            assigner.Assign(task, c);
            map[item.Id] = task;
            c.Tasks.Add(task);
        }

        // Dependencies: map template-item ids to the new task ids (ignore links to items that were not included)
        foreach (var item in items)
            map[item.Id].BlockedByTaskIds = item.DependsOnItemIds
                .Select(id => aliases.GetValueOrDefault(id, id))
                .Where(id => map.ContainsKey(id) && id != item.Id)
                .Select(id => map[id].Id).Distinct().ToList();

        return [.. map.Values];
    }

    /// <summary>Start date moved: recompute due dates only for tasks that are not finished.</summary>
    public void RecalculateDueDates(OnboardingCase c)
    {
        var today = clock.Today;
        foreach (var task in c.Tasks.Where(t => t.IsOpen))
        {
            var due = DueDateCalculator.Calculate(c.StartDate, task.OffsetDays, today);
            task.DueDate = due.Date;
            task.IsUrgent = due.IsUrgent;
        }
    }

    public async Task ReassignSupervisorTasksAsync(OnboardingCase c, CancellationToken ct)
    {
        var assigner = await CreateAssignerAsync(ct);
        foreach (var task in c.Tasks.Where(t => t.AssigneeRole == AssigneeRole.SUPERVISOR && t.IsOpen))
            assigner.Assign(task, c);
    }

    public void AssignBuddyTasks(OnboardingCase c)
    {
        foreach (var task in c.Tasks.Where(t => t.AssigneeRole == AssigneeRole.BUDDY && t.IsOpen))
        {
            task.AssigneeEmployeeId = c.BuddyEmployeeId;
            task.AssigneeName = c.BuddyName;
        }
    }

    public async Task<Assigner> CreateAssignerAsync(CancellationToken ct)
    {
        var members = await db.TeamMembers.Where(m => m.IsActive).ToListAsync(ct);
        var openCounts = await db.Tasks
            .Where(t => (t.Status == TaskStatus.TODO || t.Status == TaskStatus.IN_PROGRESS) && t.AssigneeEmployeeId != null)
            .GroupBy(t => t.AssigneeEmployeeId!)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        return new Assigner(members, openCounts);
    }

    /// <summary>
    /// SUPERVISOR from the payload (HR when missing), team roles from team members (least open tasks first),
    /// NEW_HIRE is the new hire, BUDDY once the supervisor picks one.
    /// </summary>
    public sealed class Assigner(List<TeamMember> members, Dictionary<string, int> openCounts)
    {
        public void Assign(OnboardingTask task, OnboardingCase c)
        {
            task.RoutedToHr = false;
            switch (task.AssigneeRole)
            {
                case AssigneeRole.NEW_HIRE:
                    Set(task, c.EmployeeId, c.FullNameTh);
                    break;
                case AssigneeRole.SUPERVISOR when !c.SupervisorMissing && c.SupervisorEmployeeId is not null:
                    Set(task, c.SupervisorEmployeeId, c.SupervisorName);
                    break;
                case AssigneeRole.SUPERVISOR:
                    var hr = Pick(Team.HR);
                    Set(task, hr?.EmployeeId, hr?.DisplayName);
                    task.RoutedToHr = true;
                    break;
                case AssigneeRole.BUDDY:
                    Set(task, c.BuddyEmployeeId, c.BuddyName);
                    break;
                default:
                    var team = AccessContext.TeamFor(task.AssigneeRole);
                    var member = team is null ? null : Pick(team.Value);
                    Set(task, member?.EmployeeId, member?.DisplayName);
                    break;
            }
        }

        public TeamMember? Pick(Team team)
        {
            var member = members.Where(m => m.Team == team)
                .OrderBy(m => openCounts.GetValueOrDefault(m.EmployeeId))
                .ThenBy(m => m.DisplayName)
                .FirstOrDefault();
            return member;
        }

        private void Set(OnboardingTask task, string? employeeId, string? name)
        {
            task.AssigneeEmployeeId = employeeId;
            task.AssigneeName = name;
            if (employeeId is not null) openCounts[employeeId] = openCounts.GetValueOrDefault(employeeId) + 1;
        }
    }
}
