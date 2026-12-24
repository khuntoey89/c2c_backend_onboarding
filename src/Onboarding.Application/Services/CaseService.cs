using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Services;

public class CaseService(
    IAppDbContext db,
    IClock clock,
    AccessPolicy access,
    CaseEngine engine,
    TaskGenerator generator,
    TaskService tasks,
    NotificationService notifications,
    PeopleDirectory people,
    AuditWriter audit,
    IOptions<OnboardingOptions> options)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private string Web => options.Value.WebBaseUrl.TrimEnd('/');

    public async Task<PagedResult<CaseListItem>> ListAsync(CaseQuery query, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        if (!ctx.IsStaff && !ctx.IsHr) throw new ForbiddenException();

        var q = access.FilterCases(db.Cases.AsNoTracking().Include(c => c.Tasks), ctx);
        if (query.Status is { } status) q = q.Where(c => c.Status == status);
        if (query.StartFrom is { } from) q = q.Where(c => c.StartDate >= from);
        if (query.StartTo is { } to) q = q.Where(c => c.StartDate <= to);
        if (!string.IsNullOrWhiteSpace(query.Dept)) q = q.Where(c => c.DepartmentCode == query.Dept);
        if (!string.IsNullOrWhiteSpace(query.Q))
        {
            var term = $"%{query.Q.Trim()}%";
            q = q.Where(c => EF.Functions.ILike(c.FirstNameTh, term) || EF.Functions.ILike(c.LastNameTh, term)
                || (c.FirstNameEn != null && EF.Functions.ILike(c.FirstNameEn, term)) || (c.LastNameEn != null && EF.Functions.ILike(c.LastNameEn, term))
                || EF.Functions.ILike(c.EmployeeId, term) || EF.Functions.ILike(c.PositionName, term));
        }

        var pageSize = Math.Clamp(query.PageSize, 1, 200);
        var page = Math.Max(1, query.Page);
        var total = await q.CountAsync(ct);
        var rows = await q.OrderBy(c => c.Status == CaseStatus.CANCELLED || c.Status == CaseStatus.COMPLETED)
            .ThenBy(c => c.StartDate).Skip((page - 1) * pageSize).Take(pageSize).ToListAsync(ct);

        var today = clock.Today;
        return new PagedResult<CaseListItem>(rows.Select(c => Mapper.ToListItem(c, today)).ToList(), total, page, pageSize);
    }

    public async Task<CaseDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        var profile = await db.Profiles.AsNoTracking().FirstOrDefaultAsync(p => p.CaseId == id, ct);
        var surveys = await db.Surveys.AsNoTracking().Where(s => s.CaseId == id).OrderBy(s => s.CreatedAt).ToListAsync(ct);
        var evaluation = await db.ProbationEvaluations.AsNoTracking().FirstOrDefaultAsync(e => e.CaseId == id, ct);
        var buddy = c.BuddyEmployeeId is null ? null : await people.FindAsync(c.BuddyEmployeeId, ct: ct);
        var supervisor = await people.FindAsync(c.SupervisorEmployeeId, ct: ct);
        var today = clock.Today;
        var siblings = c.Tasks.ToList();
        var filter = Mapper.AttachmentFilter(ctx, c);

        var taskDtos = c.Tasks.OrderBy(t => t.DueDate).ThenBy(t => t.SortOrder)
            .Select(t => Mapper.ToDto(t, siblings, today, ctx.CanWorkOnTask(t, c) && !c.IsClosed, filter)).ToList();

        // The new hire never sees surveys flagged for HR follow-up from HR's perspective; they only see their own answers.
        var canManage = ctx.IsHr;
        return new CaseDetailDto(
            c.Id, c.EmployeeId, c.TitleTh, c.FirstNameTh, c.LastNameTh, c.FirstNameEn, c.LastNameEn, c.Gender, c.Email, c.Phone, c.BirthDate,
            c.ProfileImageUrl, c.EmploymentType, c.DepartmentCode, c.DepartmentName, c.WorkLocationType, c.PositionCode, c.PositionName,
            c.ManpowerRequestId, c.HiredAt, c.StartDate, Mapper.DaysToStart(c, today), c.Status, c.ProgressPercent, c.Day1Ready, c.SiteReadyAt,
            c.UsedFallbackTemplate, c.SupervisorMissing,
            new PersonDto(c.SupervisorEmployeeId, c.SupervisorName, c.SupervisorEmail, supervisor?.Position, supervisor?.Nickname),
            c.BuddyEmployeeId is null ? null : new PersonDto(c.BuddyEmployeeId, c.BuddyName, c.BuddyEmail, buddy?.Position, buddy?.Nickname),
            c.FirstDayTime, c.FirstDayLocation, c.FirstDayMapUrl, c.DressCode, c.Note, canManage ? c.CancelledReason : null,
            c.ProbationStatus, c.ProbationEndDate, c.CurrentStop(today), Mapper.ToDto(profile), taskDtos,
            surveys.Select(Mapper.ToDto).ToList(), Mapper.ToDto(evaluation),
            new CasePermissions(
                CanEdit: canManage && !c.IsClosed,
                CanCancel: canManage && !c.IsClosed,
                CanAddTask: canManage && !c.IsClosed,
                CanSetBuddy: (canManage || ctx.IsSupervisorOf(c)) && !c.IsClosed,
                CanEvaluateProbation: (canManage || ctx.IsSupervisorOf(c)) && c.Status != CaseStatus.CANCELLED && c.ProbationStatus is ProbationStatus.PENDING or ProbationStatus.EXTENDED));
    }

    public async Task<CaseDetailDto> UpdateAsync(Guid id, UpdateCaseRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        c.EnsureOpen();

        if (req.Note is not null) c.Note = req.Note;
        if (req.FirstDayTime is not null) c.FirstDayTime = req.FirstDayTime;
        if (req.FirstDayLocation is not null) c.FirstDayLocation = req.FirstDayLocation;
        if (req.FirstDayMapUrl is not null) c.FirstDayMapUrl = req.FirstDayMapUrl;
        if (req.DressCode is not null) c.DressCode = req.DressCode;
        if (req.WorkLocationType is { } wl && wl != c.WorkLocationType)
        {
            c.WorkLocationType = wl;
            foreach (var t in c.Tasks) t.IsSiteSafetyGate = t.IsSiteSafetyGate && wl == WorkLocationType.SITE;
            audit.Write("WORK_LOCATION_CHANGED", "OnboardingCase", c.Id.ToString(), c.Id, JsonSerializer.Serialize(new { workLocationType = wl }, Json));
        }
        if (!string.IsNullOrWhiteSpace(req.BuddyEmployeeId) && req.BuddyEmployeeId != c.BuddyEmployeeId)
            await SetBuddyInternalAsync(c, req.BuddyEmployeeId, ct);

        c.RecalculateProgress(clock.Now);
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return await GetAsync(id, ct);
    }

    public async Task<CaseDetailDto> CancelAsync(Guid id, CancelCaseRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        if (string.IsNullOrWhiteSpace(req.Reason)) throw ValidationException.For("reason", "ต้องระบุเหตุผล");
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        if (c.Status == CaseStatus.COMPLETED) throw new DomainException("case_completed", "case ที่จบแล้วยกเลิกไม่ได้");
        await engine.CancelAsync(c, req.Reason.Trim(), ct);
        audit.Write("CASE_CANCELLED", "OnboardingCase", c.Id.ToString(), c.Id, JsonSerializer.Serialize(new { reason = req.Reason }, Json));
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return await GetAsync(id, ct);
    }

    public async Task<TaskDto> AddTaskAsync(Guid id, AddTaskRequest req, CancellationToken ct)
    {
        var ctx = await access.RequireHrAsync(ct);
        if (string.IsNullOrWhiteSpace(req.Title)) throw ValidationException.For("title", "ต้องระบุชื่องาน");
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        c.EnsureOpen();

        var today = clock.Today;
        var offset = req.OffsetDays ?? (req.DueDate is { } d ? d.DayNumber - c.StartDate.DayNumber : 0);
        var due = req.DueDate is { } explicitDue
            ? new DueDate(explicitDue < today ? today : explicitDue, explicitDue < today)
            : DueDateCalculator.Calculate(c.StartDate, offset, today);

        var task = new OnboardingTask
        {
            CaseId = c.Id,
            Title = req.Title.Trim(),
            Description = req.Description,
            AssigneeRole = req.AssigneeRole,
            OffsetDays = offset,
            DueDate = due.Date,
            IsUrgent = due.IsUrgent,
            RequiresAttachment = req.RequiresAttachment,
            IsDay1Critical = req.IsDay1Critical,
            SortOrder = c.Tasks.Count == 0 ? 0 : c.Tasks.Max(t => t.SortOrder) + 1,
        };

        if (!string.IsNullOrWhiteSpace(req.AssigneeEmployeeId))
        {
            var person = await people.FindAsync(req.AssigneeEmployeeId, ct: ct) ?? throw ValidationException.For("assigneeEmployeeId", "ไม่พบพนักงาน");
            task.AssigneeEmployeeId = person.EmployeeId;
            task.AssigneeName = person.Name;
        }
        else
        {
            (await generator.CreateAssignerAsync(ct)).Assign(task, c);
        }

        c.Tasks.Add(task);
        db.Tasks.Add(task);
        c.RecalculateProgress(clock.Now);
        await tasks.NotifyAssignedAsync(task, c, ct);
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return Mapper.ToDto(task, c.Tasks.ToList(), today, true);
    }

    public async Task<IReadOnlyList<TimelineEntry>> TimelineAsync(Guid id, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        var taskTitles = c.Tasks.ToDictionary(t => t.Id.ToString(), t => t.Title);

        var logs = await db.AuditLogs.AsNoTracking().Where(a => a.CaseId == id).OrderByDescending(a => a.At).Take(300).ToListAsync(ct);
        return logs
            .Where(a => ctx.IsHr || !a.Action.StartsWith("EVENT", StringComparison.Ordinal)) // raw payloads are for HR only
            .Select(a => new TimelineEntry(a.At, a.Actor, a.Action, a.Entity, Timeline.Summarise(a, taskTitles),
                ctx.IsHr ? a.BeforeJson : null, ctx.IsHr ? a.AfterJson : null))
            .ToList();
    }

    public async Task<CaseDetailDto> SetBuddyAsync(Guid id, SetBuddyRequest req, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        if (!(ctx.IsHr || ctx.IsSupervisorOf(c))) throw new ForbiddenException("เฉพาะหัวหน้างานหรือ HR");
        c.EnsureOpen();
        if (string.IsNullOrWhiteSpace(req.EmployeeId)) throw ValidationException.For("employeeId", "ต้องเลือกบัดดี้");
        if (req.EmployeeId == c.EmployeeId) throw ValidationException.For("employeeId", "บัดดี้ต้องไม่ใช่พนักงานใหม่เอง");

        await SetBuddyInternalAsync(c, req.EmployeeId, ct);
        c.RecalculateProgress(clock.Now);
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return await GetAsync(id, ct);
    }

    private async Task SetBuddyInternalAsync(OnboardingCase c, string employeeId, CancellationToken ct)
    {
        var person = await people.FindAsync(employeeId, ct: ct) ?? throw ValidationException.For("employeeId", "ไม่พบพนักงานในระบบ");
        c.BuddyEmployeeId = person.EmployeeId;
        c.BuddyName = person.Name;
        c.BuddyEmail = person.Email;
        generator.AssignBuddyTasks(c);

        // Choosing a buddy completes the supervisor's "select buddy" task
        foreach (var t in c.Tasks.Where(t => t.ActionType == TaskActionType.SELECT_BUDDY && t.IsOpen))
            await tasks.CompleteByActionAsync(t, c, ct);

        await notifications.QueueAsync(person.Email, person.Name, "BUDDY_ASSIGNED",
            EmailTemplates.BuddyAssigned(person.Name, c.FullNameTh, c.StartDate, $"{Web}/cases/{c.Id}"),
            $"buddy:{c.Id}:{person.EmployeeId}", c.Id, ct: ct);
    }

    public async Task<CaseDetailDto> EvaluateProbationAsync(Guid id, ProbationEvaluationRequest req, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var c = await access.LoadVisibleCaseAsync(id, includeTasks: true, ct);
        if (!(ctx.IsHr || ctx.IsSupervisorOf(c))) throw new ForbiddenException("เฉพาะหัวหน้างานหรือ HR");
        c.EnsureOpen();
        foreach (var (name, score) in new[] { ("workTargetScore", req.WorkTargetScore), ("systemLearningScore", req.SystemLearningScore), ("teamworkScore", req.TeamworkScore), ("disciplineScore", req.DisciplineScore) })
            if (score is < 1 or > 5) throw ValidationException.For(name, "คะแนน 1–5");

        var existing = await db.ProbationEvaluations.FirstOrDefaultAsync(e => e.CaseId == id, ct);
        var evaluation = existing ?? new ProbationEvaluation { CaseId = id };
        evaluation.EvaluatorEmployeeId = ctx.EmployeeId ?? "system";
        evaluation.EvaluatorName = ctx.Name ?? "HR";
        evaluation.WorkTargetScore = req.WorkTargetScore;
        evaluation.SystemLearningScore = req.SystemLearningScore;
        evaluation.TeamworkScore = req.TeamworkScore;
        evaluation.DisciplineScore = req.DisciplineScore;
        evaluation.Feedback = req.Feedback;
        evaluation.Decision = req.Decision;
        if (existing is null) db.ProbationEvaluations.Add(evaluation);

        c.ProbationStatus = req.Decision switch
        {
            ProbationDecision.PASS => ProbationStatus.PASSED,
            ProbationDecision.EXTEND => ProbationStatus.EXTENDED,
            _ => ProbationStatus.FAILED,
        };

        foreach (var t in c.Tasks.Where(t => t.ActionType == TaskActionType.PROBATION_EVAL && t.IsOpen))
            await tasks.CompleteByActionAsync(t, c, ct);

        if (req.Decision == ProbationDecision.PASS)
        {
            // Outbox event back to Manpower: the position is now truly "filled" (ผ่านโปร = อัตรากำลังเต็มจริง).
            var payload = JsonSerializer.Serialize(new
            {
                eventId = Guid.NewGuid(),
                eventType = ManpowerEventTypes.ProbationPassed,
                occurredAt = clock.Now,
                employeeId = c.EmployeeId,
                manpowerRequestId = c.ManpowerRequestId,
                departmentCode = c.DepartmentCode,
                positionCode = c.PositionCode,
                positionName = c.PositionName,
                passedAt = clock.Today,
            }, Json);
            db.IntegrationEvents.Add(new IntegrationEvent
            {
                EventId = Guid.NewGuid(),
                Direction = EventDirection.OUTBOUND,
                EventType = ManpowerEventTypes.ProbationPassed,
                PayloadJson = payload,
                OccurredAt = clock.Now,
                ReceivedAt = clock.Now,
                Result = "PENDING",
                CaseId = c.Id,
                NextAttemptAt = clock.Now,
            });
        }

        audit.Write("PROBATION_EVALUATED", "ProbationEvaluation", id.ToString(), id, JsonSerializer.Serialize(new { req.Decision }, Json));
        c.RecalculateProgress(clock.Now);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, ct);
    }

    public async Task AcknowledgeSurveyAsync(Guid surveyId, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var survey = await db.Surveys.FirstOrDefaultAsync(s => s.Id == surveyId, ct) ?? throw new NotFoundException();
        var c = await access.LoadVisibleCaseAsync(survey.CaseId, includeTasks: false, ct);
        if (!(ctx.IsHr || ctx.IsSupervisorOf(c))) throw new ForbiddenException();
        survey.AcknowledgedAt = clock.Now;
        survey.AcknowledgedBy = ctx.Name;
        await db.SaveChangesAsync(ct);
    }
}

internal static class Timeline
{
    private static readonly Dictionary<string, string> FieldNames = new()
    {
        ["status"] = "สถานะ", ["dueDate"] = "วันครบกำหนด", ["assigneeName"] = "ผู้รับผิดชอบ", ["note"] = "หมายเหตุ",
        ["startDate"] = "วันเริ่มงาน", ["buddyName"] = "บัดดี้", ["supervisorName"] = "หัวหน้างาน", ["progressPercent"] = "ความคืบหน้า",
        ["probationStatus"] = "ผลทดลองงาน", ["workLocationType"] = "ประเภทที่ทำงาน", ["day1Ready"] = "พร้อมวันแรก",
    };

    public static string Summarise(AuditLog a, IReadOnlyDictionary<string, string> taskTitles)
    {
        var subject = a.Entity switch
        {
            "OnboardingTask" => taskTitles.TryGetValue(a.EntityId, out var title) ? $"งาน \"{title}\"" : "งาน",
            "OnboardingCase" => "case",
            "NewHireProfile" => "ข้อมูลพนักงานใหม่",
            "TaskAttachment" => "ไฟล์แนบ",
            "ProbationEvaluation" => "การประเมินทดลองงาน",
            _ => a.Entity,
        };

        switch (a.Action)
        {
            case "Created": return $"สร้าง{subject}";
            case "Deleted": return $"ลบ{subject}";
            case "Updated":
                try
                {
                    using var before = JsonDocument.Parse(a.BeforeJson ?? "{}");
                    using var after = JsonDocument.Parse(a.AfterJson ?? "{}");
                    var parts = after.RootElement.EnumerateObject()
                        .Where(p => FieldNames.ContainsKey(p.Name))
                        .Select(p =>
                        {
                            var old = before.RootElement.TryGetProperty(p.Name, out var b) ? b.ToString() : "-";
                            return $"{FieldNames[p.Name]} {Display(old)} → {Display(p.Value.ToString())}";
                        }).ToList();
                    return parts.Count == 0 ? $"แก้ไข{subject}" : $"{subject}: {string.Join(", ", parts)}";
                }
                catch (JsonException) { return $"แก้ไข{subject}"; }
            case "CASE_CANCELLED": return "ยกเลิก case";
            case "PROBATION_EVALUATED": return "บันทึกผลประเมินทดลองงาน";
            case "WORK_LOCATION_CHANGED": return "เปลี่ยนประเภทที่ทำงาน";
            case "EVENT_STALE_IGNORED": return "ได้รับ event ที่เก่ากว่าข้อมูลล่าสุด (บันทึกไว้ ไม่เขียนทับ)";
            default:
                return a.Action.StartsWith("EVENT ", StringComparison.Ordinal) ? $"Manpower ส่ง {a.Action[6..]}" : a.Action;
        }
    }

    private static string Display(string v) => string.IsNullOrEmpty(v) ? "-" : v;
}
