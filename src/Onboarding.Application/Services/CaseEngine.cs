using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.Application.Services;

/// <summary>
/// Handles Manpower events (idempotent, ordered) and owns case creation: template matching, task generation,
/// assignment, due dates and the notifications that follow.
/// </summary>
public class CaseEngine(
    IAppDbContext db,
    IClock clock,
    IOptions<OnboardingOptions> options,
    TaskGenerator generator,
    NotificationService notifications,
    MagicLinkService magicLinks,
    PeopleDirectory people,
    AuditWriter audit,
    ILogger<CaseEngine> logger)
{
    private readonly OnboardingOptions _opt = options.Value;
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static Dictionary<string, string[]> Validate(ManpowerEvent? evt)
    {
        var errors = new Dictionary<string, string[]>();
        if (evt is null) { errors["body"] = ["payload ว่าง"]; return errors; }
        if (evt.EventId == Guid.Empty) errors["eventId"] = ["ต้องระบุ eventId (UUID)"];
        if (!ManpowerEventTypes.Inbound.Contains(evt.EventType)) errors["eventType"] = [$"ไม่รู้จัก eventType '{evt.EventType}'"];
        if (evt.OccurredAt == default) errors["occurredAt"] = ["ต้องระบุ occurredAt"];
        if (string.IsNullOrWhiteSpace(evt.Employee?.EmployeeId)) errors["employee.employeeId"] = ["ต้องระบุ employeeId"];

        if (evt.EventType == ManpowerEventTypes.Confirmed)
        {
            if (string.IsNullOrWhiteSpace(evt.Employee?.FirstNameTh)) errors["employee.firstNameTh"] = ["ต้องระบุชื่อ"];
            if (string.IsNullOrWhiteSpace(evt.Employee?.Email)) errors["employee.email"] = ["ต้องระบุอีเมล (ใช้ส่ง magic link)"];
            if (evt.Job?.StartDate is null) errors["job.startDate"] = ["ต้องระบุวันเริ่มงาน"];
            if (string.IsNullOrWhiteSpace(evt.Job?.PositionName)) errors["job.positionName"] = ["ต้องระบุตำแหน่ง"];
            if (evt.Job?.EmploymentType is { } et && !Enum.TryParse<EmploymentType>(et, true, out _)) errors["job.employmentType"] = [$"employmentType ไม่ถูกต้อง: {et}"];
            if (evt.Job?.WorkLocationType is { } wl && !Enum.TryParse<WorkLocationType>(wl, true, out _)) errors["job.workLocationType"] = [$"workLocationType ไม่ถูกต้อง: {wl}"];
        }
        if (evt.EventType == ManpowerEventTypes.StartDateChanged && evt.Job?.StartDate is null)
            errors["job.startDate"] = ["ต้องระบุวันเริ่มงานใหม่"];
        return errors;
    }

    public async Task<EventResult> HandleAsync(ManpowerEvent evt, string rawJson, CancellationToken ct = default)
    {
        var errors = Validate(evt);
        if (errors.Count > 0) throw new ValidationException(errors);

        // 1) Idempotency: record the eventId before processing. A repeat returns 200 without doing anything.
        if (await db.IntegrationEvents.AnyAsync(e => e.EventId == evt.EventId, ct))
            return new EventResult(EventOutcome.Duplicate, null, "event นี้เคยรับแล้ว");

        var record = new IntegrationEvent
        {
            EventId = evt.EventId,
            Direction = EventDirection.INBOUND,
            EventType = evt.EventType,
            PayloadJson = rawJson,
            OccurredAt = evt.OccurredAt,
            ReceivedAt = clock.Now,
        };
        db.IntegrationEvents.Add(record);

        var employeeId = evt.Employee!.EmployeeId.Trim();
        var existing = await db.Cases.Include(c => c.Tasks).FirstOrDefaultAsync(c => c.EmployeeId == employeeId, ct);

        EventResult result;
        if (evt.EventType == ManpowerEventTypes.Confirmed)
        {
            if (existing is not null)
            {
                record.Result = "CONFLICT";
                record.CaseId = existing.Id;
                record.ProcessedAt = clock.Now;
                await db.SaveChangesAsync(ct);
                return new EventResult(EventOutcome.Conflict, existing.Id, $"มี case ของ {employeeId} อยู่แล้ว (eventId ต่างกัน)");
            }
            var created = await CreateCaseAsync(evt, ct);
            record.CaseId = created.Id;
            result = new EventResult(EventOutcome.Accepted, created.Id, "สร้าง case และงานจากแม่แบบแล้ว");
        }
        else
        {
            if (existing is null)
                throw new NotFoundException($"ไม่พบ case ของ {employeeId} (ต้องได้รับ hire.confirmed ก่อน)");
            record.CaseId = existing.Id;

            // 2) Ordering: an event older than the last applied one is logged but never overwrites data.
            if (existing.LastEventAt is { } last && evt.OccurredAt < last)
            {
                record.Result = "STALE_IGNORED";
                record.ProcessedAt = clock.Now;
                audit.Write("EVENT_STALE_IGNORED", "IntegrationEvent", evt.EventId.ToString(), existing.Id,
                    JsonSerializer.Serialize(new { evt.EventType, evt.OccurredAt, lastEventAt = last }, Json), actor: "Manpower");
                await db.SaveChangesAsync(ct);
                return new EventResult(EventOutcome.Stale, existing.Id, "event เก่ากว่าข้อมูลล่าสุด บันทึกไว้แต่ไม่เขียนทับ");
            }

            switch (evt.EventType)
            {
                case ManpowerEventTypes.StartDateChanged:
                    await ChangeStartDateAsync(existing, evt.Job!.StartDate!.Value, ct);
                    break;
                case ManpowerEventTypes.Updated:
                    await ApplyUpdateAsync(existing, evt, ct);
                    break;
                case ManpowerEventTypes.Cancelled:
                    await CancelAsync(existing, evt.Reason ?? "Manpower แจ้งยกเลิก", ct);
                    break;
            }
            existing.LastEventAt = evt.OccurredAt;
            result = new EventResult(EventOutcome.Accepted, existing.Id, "อัปเดต case แล้ว");
        }

        audit.Write($"EVENT {evt.EventType}", "IntegrationEvent", evt.EventId.ToString(), record.CaseId, rawJson.Length > 4000 ? null : rawJson, actor: "Manpower");
        record.Result = "PROCESSED";
        record.ProcessedAt = clock.Now;
        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return result;
    }

    private async Task<OnboardingCase> CreateCaseAsync(ManpowerEvent evt, CancellationToken ct)
    {
        var e = evt.Employee!;
        var j = evt.Job!;
        var location = Enum.TryParse<WorkLocationType>(j.WorkLocationType, true, out var wl) ? wl : WorkLocationType.OFFICE;

        var c = new OnboardingCase
        {
            EmployeeId = e.EmployeeId.Trim(),
            TitleTh = e.TitleTh,
            FirstNameTh = e.FirstNameTh!.Trim(),
            LastNameTh = e.LastNameTh?.Trim() ?? string.Empty,
            FirstNameEn = e.FirstNameEn,
            LastNameEn = e.LastNameEn,
            Gender = e.Gender,
            Email = e.Email?.Trim(),
            Phone = e.Phone,
            BirthDate = e.BirthDate,
            ProfileImageUrl = e.ProfileImageUrl,
            EmploymentType = Enum.TryParse<EmploymentType>(j.EmploymentType, true, out var et) ? et : EmploymentType.PERMANENT,
            DepartmentCode = j.DepartmentCode?.Trim() ?? string.Empty,
            DepartmentName = j.DepartmentName,
            PositionCode = j.PositionCode,
            PositionName = j.PositionName!.Trim(),
            WorkLocationType = location,
            ManpowerRequestId = j.ManpowerRequestId,
            HiredAt = j.HiredAt,
            StartDate = j.StartDate!.Value,
            ProbationEndDate = j.StartDate!.Value.AddDays(_opt.ProbationDays - 1),
            LastEventAt = evt.OccurredAt,
            FirstDayTime = _opt.DefaultFirstDayTime,
            FirstDayLocation = location == WorkLocationType.SITE ? _opt.DefaultSiteLocation : _opt.DefaultOfficeLocation,
            FirstDayMapUrl = location == WorkLocationType.SITE ? null : _opt.DefaultOfficeMapUrl,
            DressCode = location == WorkLocationType.SITE ? _opt.DefaultSiteDressCode : _opt.DefaultDressCode,
        };

        await ResolveSupervisorAsync(c, j.SupervisorEmployeeId, j.SupervisorEmail, j.SupervisorName, ct);
        c.InitialiseStatus(clock.Today);

        db.Cases.Add(c);
        var tasks = await generator.GenerateAsync(c, ct);
        c.RecalculateProgress(clock.Now);

        await QueueCreationNotificationsAsync(c, tasks, ct);
        logger.LogInformation("Created onboarding case {CaseId} for {EmployeeId} with {TaskCount} tasks", c.Id, c.EmployeeId, tasks.Count);
        return c;
    }

    private async Task ResolveSupervisorAsync(OnboardingCase c, string? supervisorId, string? supervisorEmail, string? supervisorName, CancellationToken ct)
    {
        var person = await people.FindAsync(supervisorId, supervisorEmail, ct);
        if (person is not null)
        {
            c.SupervisorEmployeeId = person.EmployeeId;
            c.SupervisorEmail = person.Email ?? supervisorEmail;
            c.SupervisorName = person.Name;
            c.SupervisorMissing = false;
        }
        else if (!string.IsNullOrWhiteSpace(supervisorId) && !string.IsNullOrWhiteSpace(supervisorEmail))
        {
            c.SupervisorEmployeeId = supervisorId;
            c.SupervisorEmail = supervisorEmail;
            c.SupervisorName = supervisorName ?? supervisorEmail;
            c.SupervisorMissing = false;
        }
        else
        {
            // Supervisor not found: HR holds supervisor tasks temporarily and the dashboard shows a warning.
            c.SupervisorEmployeeId = null;
            c.SupervisorEmail = null;
            c.SupervisorName = null;
            c.SupervisorMissing = true;
        }
    }

    private async Task QueueCreationNotificationsAsync(OnboardingCase c, IReadOnlyList<OnboardingTask> tasks, CancellationToken ct)
    {
        var web = _opt.WebBaseUrl.TrimEnd('/');
        var name = c.FirstNameTh;

        // Welcome + magic link to the new hire
        var token = await magicLinks.IssueAsync(c, ct);
        var welcome = EmailTemplates.Welcome(name, c.PositionName, c.DepartmentName, c.StartDate, c.FirstDayTime, c.FirstDayLocation,
            $"{web}/portal/verify?token={Uri.EscapeDataString(token)}", magicLinks.TokenMinutes);
        await notifications.QueueAsync(c.Email, c.FullNameTh, "WELCOME", welcome, $"welcome:{c.Id}", c.Id, ct: ct);

        // Supervisor: new team member + their tasks
        var supervisorTasks = tasks.Where(t => t.AssigneeRole == AssigneeRole.SUPERVISOR).Select(t => Line(t, c)).ToList();
        if (!c.SupervisorMissing)
        {
            await notifications.QueueAsync(c.SupervisorEmail, c.SupervisorName, "SUPERVISOR_NEW_HIRE",
                EmailTemplates.SupervisorNewHire(c.SupervisorName ?? "หัวหน้างาน", c.FullNameTh, c.PositionName, c.StartDate, supervisorTasks, $"{web}/cases/{c.Id}"),
                $"supervisor-new-hire:{c.Id}:{c.SupervisorEmployeeId}", c.Id, ct: ct);
        }

        // Team assignees: one email per person listing their tasks
        var byAssignee = tasks
            .Where(t => t.AssigneeRole is not (AssigneeRole.SUPERVISOR or AssigneeRole.NEW_HIRE or AssigneeRole.BUDDY) && t.AssigneeEmployeeId is not null)
            .GroupBy(t => t.AssigneeEmployeeId!);
        foreach (var group in byAssignee)
        {
            var person = await people.FindAsync(group.Key, ct: ct);
            if (person is null) continue;
            await notifications.QueueAsync(person.Email, person.Name, "TASK_ASSIGNED",
                EmailTemplates.TasksAssigned(person.Name, c.FullNameTh, c.StartDate, group.Select(t => Line(t, c)), $"{web}/my-tasks"),
                $"assigned:{c.Id}:{group.Key}", c.Id, ct: ct);
        }

        var hr = await people.HrAsync(ct);
        foreach (var h in hr)
        {
            if (c.UsedFallbackTemplate)
                await notifications.QueueAsync(h.Email, h.DisplayName, "FALLBACK_TEMPLATE",
                    EmailTemplates.HrAlert($"ไม่มีแม่แบบที่ตรงสำหรับ {c.FullNameTh}", $"ระบบใช้แม่แบบกลางให้ {c.FullNameTh} ({c.EmploymentType}, {c.DepartmentCode}, {c.WorkLocationType}) กรุณาตรวจงานและเพิ่มงานที่จำเป็น", $"{web}/cases/{c.Id}"),
                    $"fallback:{c.Id}:{h.EmployeeId}", c.Id, ct: ct);
            if (c.SupervisorMissing)
                await notifications.QueueAsync(h.Email, h.DisplayName, "SUPERVISOR_MISSING",
                    EmailTemplates.HrAlert($"หาหัวหน้างานของ {c.FullNameTh} ไม่เจอ", $"งานของหัวหน้างานถูกมอบให้ HR ชั่วคราว ({supervisorTasks.Count} งาน) จนกว่า Manpower จะส่งข้อมูลหัวหน้า", $"{web}/cases/{c.Id}"),
                    $"supervisor-missing:{c.Id}:{h.EmployeeId}", c.Id, ct: ct);
        }
    }

    public async Task ChangeStartDateAsync(OnboardingCase c, DateOnly newDate, CancellationToken ct)
    {
        var oldDate = c.StartDate;
        if (oldDate == newDate) return;

        c.ChangeStartDate(newDate, clock.Today, _opt.ProbationDays);
        generator.RecalculateDueDates(c);
        c.RecalculateProgress(clock.Now);

        var web = _opt.WebBaseUrl.TrimEnd('/');
        await notifications.QueueAsync(c.Email, c.FullNameTh, "START_DATE_CHANGED",
            EmailTemplates.StartDateChanged(c.FirstNameTh, "คุณ", oldDate, newDate, $"{web}/portal"),
            $"start-changed:{c.Id}:{newDate:yyyyMMdd}:newhire", c.Id, ct: ct);
        if (!c.SupervisorMissing)
            await notifications.QueueAsync(c.SupervisorEmail, c.SupervisorName, "START_DATE_CHANGED",
                EmailTemplates.StartDateChanged(c.SupervisorName ?? "หัวหน้างาน", c.FullNameTh, oldDate, newDate, $"{web}/cases/{c.Id}"),
                $"start-changed:{c.Id}:{newDate:yyyyMMdd}:supervisor", c.Id, ct: ct);
    }

    private async Task ApplyUpdateAsync(OnboardingCase c, ManpowerEvent evt, CancellationToken ct)
    {
        c.EnsureOpen();
        var e = evt.Employee!;
        var j = evt.Job;

        if (e.TitleTh is not null) c.TitleTh = e.TitleTh;
        if (!string.IsNullOrWhiteSpace(e.FirstNameTh)) c.FirstNameTh = e.FirstNameTh;
        if (e.LastNameTh is not null) c.LastNameTh = e.LastNameTh;
        if (e.FirstNameEn is not null) c.FirstNameEn = e.FirstNameEn;
        if (e.LastNameEn is not null) c.LastNameEn = e.LastNameEn;
        if (e.Gender is not null) c.Gender = e.Gender;
        if (!string.IsNullOrWhiteSpace(e.Email)) c.Email = e.Email;
        if (e.Phone is not null) c.Phone = e.Phone;
        if (e.BirthDate is not null) c.BirthDate = e.BirthDate;
        if (e.ProfileImageUrl is not null) c.ProfileImageUrl = e.ProfileImageUrl;

        if (j is null) return;
        if (!string.IsNullOrWhiteSpace(j.DepartmentCode)) c.DepartmentCode = j.DepartmentCode;
        if (j.DepartmentName is not null) c.DepartmentName = j.DepartmentName;
        if (!string.IsNullOrWhiteSpace(j.PositionName)) c.PositionName = j.PositionName;
        if (j.PositionCode is not null) c.PositionCode = j.PositionCode;
        if (Enum.TryParse<EmploymentType>(j.EmploymentType, true, out var et)) c.EmploymentType = et;
        if (Enum.TryParse<WorkLocationType>(j.WorkLocationType, true, out var wl)) c.WorkLocationType = wl;

        // Supervisor changed → move supervisor tasks to the new person
        var supervisorChanged = (j.SupervisorEmployeeId is not null && j.SupervisorEmployeeId != c.SupervisorEmployeeId)
                                || (c.SupervisorMissing && (j.SupervisorEmployeeId ?? j.SupervisorEmail) is not null);
        if (supervisorChanged)
        {
            await ResolveSupervisorAsync(c, j.SupervisorEmployeeId, j.SupervisorEmail, j.SupervisorName, ct);
            await generator.ReassignSupervisorTasksAsync(c, ct);
            if (!c.SupervisorMissing)
            {
                var web = _opt.WebBaseUrl.TrimEnd('/');
                var open = c.Tasks.Where(t => t.AssigneeRole == AssigneeRole.SUPERVISOR && t.IsOpen).Select(t => Line(t, c)).ToList();
                await notifications.QueueAsync(c.SupervisorEmail, c.SupervisorName, "SUPERVISOR_NEW_HIRE",
                    EmailTemplates.SupervisorNewHire(c.SupervisorName ?? "หัวหน้างาน", c.FullNameTh, c.PositionName, c.StartDate, open, $"{web}/cases/{c.Id}"),
                    $"supervisor-new-hire:{c.Id}:{c.SupervisorEmployeeId}", c.Id, ct: ct);
            }
        }

        if (j.StartDate is { } sd && sd != c.StartDate)
            await ChangeStartDateAsync(c, sd, ct);

        c.RecalculateProgress(clock.Now);
    }

    public async Task CancelAsync(OnboardingCase c, string reason, CancellationToken ct)
    {
        var cancelled = c.Cancel(reason, clock.Now);
        c.RecalculateProgress(clock.Now);

        // Tell everyone who still had work — without the reason.
        var recipients = cancelled
            .Where(t => t.AssigneeEmployeeId is not null && t.AssigneeRole != AssigneeRole.NEW_HIRE)
            .Select(t => t.AssigneeEmployeeId!)
            .Distinct();
        foreach (var emp in recipients)
        {
            var person = await people.FindAsync(emp, ct: ct);
            if (person is null) continue;
            await notifications.QueueAsync(person.Email, person.Name, "CASE_CANCELLED",
                EmailTemplates.CaseCancelled(person.Name, c.FullNameTh), $"cancelled:{c.Id}:{emp}", c.Id, ct: ct);
        }
    }

    internal static EmailTaskLine Line(OnboardingTask t, OnboardingCase c) => new(t.Title, c.FullNameTh, t.DueDate, false);
}
