using Onboarding.Application.Dtos;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Services;

internal static class Mapper
{
    public static int DaysToStart(OnboardingCase c, DateOnly today) => c.StartDate.DayNumber - today.DayNumber;

    public static CaseListItem ToListItem(OnboardingCase c, DateOnly today) => new(
        c.Id, c.EmployeeId, c.FullNameTh, $"{c.FirstNameEn} {c.LastNameEn}".Trim() is { Length: > 0 } en ? en : null,
        c.PositionName, c.DepartmentCode, c.DepartmentName, c.EmploymentType, c.WorkLocationType, c.StartDate,
        DaysToStart(c, today), c.Status, c.ProgressPercent, c.Day1Ready,
        c.WorkLocationType == WorkLocationType.SITE ? c.SiteReadyAt is not null : null,
        c.Tasks.Count(t => t.IsOverdue(today)), c.SupervisorName, c.SupervisorMissing, c.BuddyName, c.CurrentStop(today));

    public static TaskDto ToDto(OnboardingTask t, IReadOnlyCollection<OnboardingTask> siblings, DateOnly today, bool canEdit, Func<TaskAttachment, bool>? canSeeAttachment = null)
    {
        var blockers = siblings.Where(s => t.BlockedByTaskIds.Contains(s.Id) && !s.IsFinished && s.Status != TaskStatus.CANCELLED)
            .Select(s => s.Title).ToList();
        var attachments = t.Attachments
            .Where(a => canSeeAttachment?.Invoke(a) ?? true)
            .OrderBy(a => a.CreatedAt)
            .Select(a => new AttachmentDto(a.Id, a.FileName, a.ContentType, a.SizeBytes, a.Category, a.UploadedBy, a.CreatedAt, a.PurgedAt is not null))
            .ToList();
        return new TaskDto(
            t.Id, t.CaseId, t.Title, t.Description, t.AssigneeRole, t.AssigneeEmployeeId, t.AssigneeName, t.RoutedToHr,
            t.OffsetDays, JourneyStops.GroupForOffset(t.OffsetDays), t.DueDate, t.IsOverdue(today), t.IsUrgent && t.IsOpen, t.Status,
            t.CompletedAt, t.CompletedBy, t.Note, t.RequiresAttachment, t.IsDay1Critical, t.IsSiteSafetyGate, t.ActionType,
            blockers.Count > 0, blockers, attachments, canEdit);
    }

    /// <summary>Bank-book and ID copies are visible only to HR, Finance and the owner (PDPA). Photos are visible to GA for the staff card.</summary>
    public static Func<TaskAttachment, bool> AttachmentFilter(AccessContext ctx, OnboardingCase c) => a => a.Category switch
    {
        AttachmentCategory.BANK_BOOK or AttachmentCategory.ID_COPY => ctx.IsHr || ctx.Teams.Contains(Team.FINANCE) || ctx.IsOwnerOf(c),
        _ => true,
    };

    public static ProfileDto? ToDto(NewHireProfile? p) => p is null ? null : new ProfileDto(
        p.Nickname, p.Address, p.EmergencyContactName, p.EmergencyContactRelation, p.EmergencyContactPhone,
        p.ShirtSize, p.ShoeSize, p.DietaryNote, p.NeedsParking, p.VehiclePlate, p.PrivacyAcceptedAt, p.SubmittedAt);

    public static SurveyDto ToDto(SurveyResponse s) => new(s.Id, s.Kind, s.Stop, s.MoodScore, s.Comment, s.IsAlert, s.CreatedAt, s.AcknowledgedAt);

    public static ProbationEvaluationDto? ToDto(ProbationEvaluation? e) => e is null ? null : new ProbationEvaluationDto(
        e.EvaluatorName, e.WorkTargetScore, e.SystemLearningScore, e.TeamworkScore, e.DisciplineScore, e.Feedback, e.Decision, e.CreatedAt);

    public static TemplateDto ToDto(TaskTemplate t) => new(
        t.Id, t.Name, t.Description, t.EmploymentTypes, t.DepartmentCodes, t.WorkLocationTypes, t.IsActive, t.IsFallback, t.Version,
        t.Items.OrderBy(i => i.SortOrder).ThenBy(i => i.OffsetDays).Select(i => new TemplateItemDto(
            i.Id, i.Title, i.Description, i.AssigneeRole, i.OffsetDays, i.RequiresAttachment, i.SortOrder,
            i.IsDay1Critical, i.IsSiteSafetyGate, i.ActionType, i.DependsOnItemIds)).ToList(),
        t.UpdatedAt);
}
