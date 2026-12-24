using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Application.Email;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;

namespace Onboarding.Application.Services;

/// <summary>The new-hire portal (magic-link session): only ever reads and writes the caller's own case.</summary>
public class NewHireService(
    IAppDbContext db,
    IClock clock,
    AccessPolicy access,
    TaskService tasks,
    PeopleDirectory people,
    NotificationService notifications,
    IOptions<OnboardingOptions> options)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static readonly (JourneyStop Stop, string Title, int Offset)[] Stops =
    [
        (JourneyStop.D14, "สัญญาและเอกสาร", -14),
        (JourneyStop.D7, "เตรียมตัวก่อนเริ่มงาน", -7),
        (JourneyStop.DAY1, "วันแรกของการทำงาน", 0),
        (JourneyStop.MONTH1, "อบรมและสวัสดิการ", 30),
        (JourneyStop.DAY119, "ประเมินผ่านทดลองงาน", 118),
    ];

    private async Task<OnboardingCase> LoadOwnCaseAsync(CancellationToken ct)
    {
        var ctx = await access.RequireNewHireAsync(ct);
        return await access.LoadVisibleCaseAsync(ctx.CaseId!.Value, includeTasks: true, ct);
    }

    public async Task<NewHireHomeDto> GetHomeAsync(CancellationToken ct)
    {
        var ctx = await access.RequireNewHireAsync(ct);
        var c = await LoadOwnCaseAsync(ct);
        var profile = await db.Profiles.AsNoTracking().FirstOrDefaultAsync(p => p.CaseId == c.Id, ct);
        var surveys = await db.Surveys.AsNoTracking().Where(s => s.CaseId == c.Id).OrderBy(s => s.CreatedAt).ToListAsync(ct);
        var supervisor = await people.FindAsync(c.SupervisorEmployeeId, ct: ct);
        var buddy = await people.FindAsync(c.BuddyEmployeeId, ct: ct);

        var today = clock.Today;
        var dayOffset = today.DayNumber - c.StartDate.DayNumber;
        var siblings = c.Tasks.ToList();
        var filter = Mapper.AttachmentFilter(ctx, c);
        var active = c.Tasks.Where(t => t.Status != Domain.Enums.TaskStatus.CANCELLED).ToList();

        var mine = active.Where(t => t.AssigneeRole == AssigneeRole.NEW_HIRE)
            .OrderBy(t => t.DueDate).ThenBy(t => t.SortOrder)
            .Select(t => Mapper.ToDto(t, siblings, today, !c.IsClosed, filter)).ToList();

        // What others are preparing for them — read-only, and without internal notes.
        var prepared = active.Where(t => t.AssigneeRole is AssigneeRole.IT or AssigneeRole.GA or AssigneeRole.HR or AssigneeRole.TRAINING or AssigneeRole.SAFETY or AssigneeRole.BUDDY)
            .Where(t => t.OffsetDays <= 7 && t.Status != Domain.Enums.TaskStatus.SKIPPED)
            .OrderBy(t => t.DueDate)
            .Select(t => new PreparedForYouDto(t.Id, t.Title, t.AssigneeRole, t.Status, t.DueDate, t.CompletedAt, JourneyStops.GroupForOffset(t.OffsetDays)))
            .ToList();

        var journey = Stops.Select(s =>
        {
            var stopTasks = active.Where(t => JourneyStops.ForDay(t.OffsetDays) == s.Stop).ToList();
            var mood = surveys.Where(x => x.Stop == s.Stop).OrderByDescending(x => x.CreatedAt).Select(x => (int?)x.MoodScore).FirstOrDefault();
            var current = c.CurrentStop(today) == s.Stop;
            var past = !current && JourneyStops.ForDay(dayOffset) > s.Stop;
            return new JourneyStopDto(s.Stop, s.Title, c.StartDate.AddDays(s.Offset), current, past, stopTasks.Count, stopTasks.Count(t => t.IsFinished), mood);
        }).ToList();

        return new NewHireHomeDto(
            c.Id, c.FullNameTh, profile?.Nickname, c.PositionName, c.DepartmentName, c.WorkLocationType, c.StartDate,
            Math.Max(0, -dayOffset), dayOffset >= 0 ? dayOffset + 1 : 0, c.Status, c.CurrentStop(today), c.ProgressPercent, c.Day1Ready, c.SiteReadyAt,
            c.FirstDayTime, c.FirstDayLocation, c.FirstDayMapUrl, c.DressCode,
            new PersonDto(c.SupervisorEmployeeId, c.SupervisorName, c.SupervisorEmail, supervisor?.Position, supervisor?.Nickname),
            c.BuddyEmployeeId is null ? null : new PersonDto(c.BuddyEmployeeId, c.BuddyName, c.BuddyEmail, buddy?.Position, buddy?.Nickname),
            Mapper.ToDto(profile), mine, prepared, journey, Benefits(c.StartDate, c.ProbationEndDate ?? c.StartDate.AddDays(options.Value.ProbationDays - 1), today),
            surveys.Select(Mapper.ToDto).ToList(), PendingSurveys(c, surveys, today), c.ProbationStatus, c.ProbationEndDate);
    }

    /// <summary>"สวัสดิการใช้ได้เมื่อไร?" — effective dates computed from the start date (sample policy; HR confirms the real one).</summary>
    public static IReadOnlyList<BenefitDto> Benefits(DateOnly start, DateOnly probationEnd, DateOnly today)
    {
        var monthEnd = new DateOnly(start.Year, start.Month, DateTime.DaysInMonth(start.Year, start.Month));
        var payday = DueDateCalculator.ShiftToPreviousWorkday(monthEnd);
        var afterProbation = probationEnd.AddDays(1);
        return new (string Code, string Title, string Desc, DateOnly Date)[]
        {
            ("SOCIAL_SECURITY", "ประกันสังคม", "ขึ้นทะเบียนตั้งแต่วันเริ่มงานตามกฎหมาย", start),
            ("FIRST_SALARY", "เงินเดือนรอบแรก", "โอนเข้าบัญชีในวันทำการสุดท้ายของเดือน (คิดตามสัดส่วนวันทำงาน)", payday),
            ("GROUP_INSURANCE", "ประกันสุขภาพกลุ่ม (OPD/IPD)", "คุ้มครองเมื่อผ่านทดลองงาน", afterProbation),
            ("PROVIDENT_FUND", "กองทุนสำรองเลี้ยงชีพ", "สมัครได้หลังผ่านทดลองงาน บริษัทสมทบตามอายุงาน", afterProbation),
            ("ANNUAL_LEAVE", "ลาพักร้อน", "เริ่มใช้สิทธิ์ตามสัดส่วนเมื่อผ่านทดลองงาน", afterProbation),
        }.Select(b => new BenefitDto(b.Code, b.Title, b.Desc, b.Date, today >= b.Date)).ToList();
    }

    private static List<string> PendingSurveys(OnboardingCase c, List<SurveyResponse> surveys, DateOnly today)
    {
        var result = new List<string>();
        if (c.IsClosed && c.Status == CaseStatus.CANCELLED) return result;
        var stop = c.CurrentStop(today);
        if (!surveys.Any(s => s.Kind == SurveyKind.PULSE && s.Stop == stop)) result.Add($"PULSE:{stop}");
        var day = today.DayNumber - c.StartDate.DayNumber;
        if (day >= 7 && !surveys.Any(s => s.Kind == SurveyKind.WEEK1)) result.Add("WEEK1");
        if (day >= 30 && !surveys.Any(s => s.Kind == SurveyKind.DAY30)) result.Add("DAY30");
        return result;
    }

    public async Task<ProfileDto> SaveProfileAsync(SaveProfileRequest req, CancellationToken ct)
    {
        var c = await LoadOwnCaseAsync(ct);
        c.EnsureOpen();

        var profile = await db.Profiles.FirstOrDefaultAsync(p => p.CaseId == c.Id, ct);
        if (profile is null)
        {
            profile = new NewHireProfile { CaseId = c.Id };
            db.Profiles.Add(profile);
        }

        if (req.AcceptPrivacy) profile.PrivacyAcceptedAt ??= clock.Now;
        if (profile.PrivacyAcceptedAt is null) throw ValidationException.For("acceptPrivacy", "กรุณาอ่านและยอมรับข้อความแจ้งความเป็นส่วนตัวก่อนกรอกข้อมูล");

        profile.Nickname = Clean(req.Nickname, 50);
        profile.Address = Clean(req.Address, 500);
        profile.EmergencyContactName = Clean(req.EmergencyContactName, 150);
        profile.EmergencyContactRelation = Clean(req.EmergencyContactRelation, 50);
        profile.EmergencyContactPhone = Clean(req.EmergencyContactPhone, 30);
        profile.ShirtSize = Clean(req.ShirtSize, 10);
        profile.ShoeSize = Clean(req.ShoeSize, 10);
        profile.DietaryNote = Clean(req.DietaryNote, 300);
        profile.NeedsParking = req.NeedsParking;
        profile.VehiclePlate = req.NeedsParking ? Clean(req.VehiclePlate, 20) : null;

        if (req.Submit)
        {
            var errors = new Dictionary<string, string[]>();
            if (string.IsNullOrWhiteSpace(profile.Nickname)) errors["nickname"] = ["กรอกชื่อเล่น"];
            if (string.IsNullOrWhiteSpace(profile.Address)) errors["address"] = ["กรอกที่อยู่ปัจจุบัน"];
            if (string.IsNullOrWhiteSpace(profile.EmergencyContactName)) errors["emergencyContactName"] = ["กรอกชื่อผู้ติดต่อฉุกเฉิน"];
            if (string.IsNullOrWhiteSpace(profile.EmergencyContactPhone)) errors["emergencyContactPhone"] = ["กรอกเบอร์ผู้ติดต่อฉุกเฉิน"];
            if (string.IsNullOrWhiteSpace(profile.ShirtSize)) errors["shirtSize"] = ["เลือกขนาดเสื้อ"];
            if (errors.Count > 0) throw new ValidationException(errors);

            profile.SubmittedAt = clock.Now;
            foreach (var t in c.Tasks.Where(t => t.ActionType == TaskActionType.PROFILE_FORM && t.IsOpen))
            {
                if (t.RequiresAttachment && !t.Attachments.Any(a => a.PurgedAt is null))
                    throw new DomainException("attachment_required", "กรุณาอัปโหลดรูปถ่ายและหน้าบัญชีธนาคารก่อนส่งข้อมูล");
                await tasks.CompleteByActionAsync(t, c, ct);
            }

            // Parking is only for people who asked for it.
            if (!profile.NeedsParking)
                foreach (var t in c.Tasks.Where(t => t.ActionType == TaskActionType.PARKING_REQUEST && t.IsOpen))
                {
                    t.Note = "พนักงานไม่ได้ขอที่จอดรถ (ข้ามอัตโนมัติ)";
                    await tasks.ChangeStatusAsync(t, c, Domain.Enums.TaskStatus.SKIPPED, ct);
                }
        }

        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return Mapper.ToDto(profile)!;
    }

    private static string? Clean(string? value, int max)
    {
        if (string.IsNullOrWhiteSpace(value)) return null;
        var v = value.Trim();
        return v.Length > max ? v[..max] : v;
    }

    public async Task<SurveyDto> SubmitSurveyAsync(SubmitSurveyRequest req, CancellationToken ct)
    {
        var c = await LoadOwnCaseAsync(ct);
        c.EnsureOpen();
        if (req.MoodScore is < 1 or > 5) throw ValidationException.For("moodScore", "คะแนน 1–5");

        var stop = c.CurrentStop(clock.Today);
        if (req.Kind != SurveyKind.PULSE && await db.Surveys.AnyAsync(s => s.CaseId == c.Id && s.Kind == req.Kind, ct))
            throw new DomainException("survey_done", "ตอบแบบสอบถามนี้แล้ว");

        var survey = new SurveyResponse
        {
            CaseId = c.Id,
            Kind = req.Kind,
            Stop = stop,
            MoodScore = req.MoodScore,
            AnswersJson = JsonSerializer.Serialize(req.Answers ?? [], Json),
            Comment = req.Comment?.Length > 1000 ? req.Comment[..1000] : req.Comment,
            IsAlert = req.MoodScore <= 2,
        };
        db.Surveys.Add(survey);

        var action = req.Kind switch { SurveyKind.WEEK1 => TaskActionType.SURVEY_WEEK1, SurveyKind.DAY30 => TaskActionType.SURVEY_DAY30, _ => TaskActionType.NONE };
        if (action != TaskActionType.NONE)
            foreach (var t in c.Tasks.Where(t => t.ActionType == action && t.IsOpen))
                await tasks.CompleteByActionAsync(t, c, ct);

        if (survey.IsAlert)
        {
            var web = options.Value.WebBaseUrl.TrimEnd('/');
            var message = $"{c.FullNameTh} ให้คะแนนความรู้สึก {req.MoodScore}/5 ในช่วง {stop}" + (string.IsNullOrWhiteSpace(req.Comment) ? string.Empty : $": \"{req.Comment}\"");
            var recipients = (await people.HrAsync(ct)).Select(h => (h.Email, h.DisplayName, h.EmployeeId)).ToList();
            if (!c.SupervisorMissing && c.SupervisorEmail is not null) recipients.Add((c.SupervisorEmail, c.SupervisorName ?? "หัวหน้างาน", c.SupervisorEmployeeId!));
            foreach (var (email, name, emp) in recipients)
                await notifications.QueueAsync(email, name, "SURVEY_ALERT", EmailTemplates.HrAlert("น้องใหม่อาจต้องการความช่วยเหลือ", message, $"{web}/cases/{c.Id}"),
                    $"survey-alert:{survey.Id}:{emp}", c.Id, ct: ct);
        }

        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return Mapper.ToDto(survey);
    }

    public async Task<IReadOnlyList<OrientationModuleDto>> OrientationAsync(CancellationToken ct)
    {
        var c = await LoadOwnCaseAsync(ct);
        var done = await db.OrientationProgress.Where(p => p.CaseId == c.Id).Select(p => p.ModuleId).ToListAsync(ct);
        return await db.OrientationModules.AsNoTracking().OrderBy(m => m.SortOrder)
            .Select(m => new OrientationModuleDto(m.Id, m.Code, m.Title, m.Summary, m.ContentMarkdown, m.DurationMinutes, done.Contains(m.Id)))
            .ToListAsync(ct);
    }

    public async Task CompleteOrientationAsync(Guid moduleId, CancellationToken ct)
    {
        var c = await LoadOwnCaseAsync(ct);
        if (!await db.OrientationModules.AnyAsync(m => m.Id == moduleId, ct)) throw new NotFoundException();
        if (await db.OrientationProgress.AnyAsync(p => p.CaseId == c.Id && p.ModuleId == moduleId, ct)) return;
        db.OrientationProgress.Add(new OrientationProgress { CaseId = c.Id, ModuleId = moduleId, CompletedAt = clock.Now });
        await db.SaveChangesAsync(ct);
    }
}
