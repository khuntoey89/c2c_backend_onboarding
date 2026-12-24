using Onboarding.Application.Services;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;
using TaskStatus = Onboarding.Domain.Enums.TaskStatus;

namespace Onboarding.UnitTests;

public class DueDateCalculatorTests
{
    private static readonly DateOnly Monday = new(2027, 1, 4);

    [Theory]
    [InlineData(-7, "2026-12-28")]  // Monday → Monday
    [InlineData(-2, "2027-01-01")]  // Saturday → Friday
    [InlineData(-1, "2027-01-01")]  // Sunday → Friday
    [InlineData(0, "2027-01-04")]
    [InlineData(5, "2027-01-08")]   // Saturday → Friday
    [InlineData(30, "2027-02-03")]
    public void Adds_offset_and_moves_weekends_to_previous_workday(int offset, string expected)
    {
        var due = DueDateCalculator.Calculate(Monday, offset, today: new DateOnly(2026, 12, 1));
        Assert.Equal(DateOnly.Parse(expected), due.Date);
        Assert.False(due.IsUrgent);
    }

    [Fact]
    public void Due_date_in_the_past_becomes_today_and_urgent()
    {
        var today = new DateOnly(2027, 1, 3);
        var due = DueDateCalculator.Calculate(Monday, -7, today);
        Assert.Equal(today, due.Date);
        Assert.True(due.IsUrgent);
    }
}

public class CaseStateMachineTests
{
    private static OnboardingCase NewCase(DateOnly start, params OnboardingTask[] tasks)
    {
        var c = new OnboardingCase { StartDate = start, FirstNameTh = "ปาล์ม", PositionName = "Dev" };
        foreach (var t in tasks) { t.CaseId = c.Id; c.Tasks.Add(t); }
        return c;
    }

    private static OnboardingTask Task(int offset, TaskStatus status = TaskStatus.TODO, bool day1 = false) =>
        new() { Title = $"t{offset}", OffsetDays = offset, Status = status, IsDay1Critical = day1 };

    [Fact]
    public void New_case_starts_preboarding_before_start_date_and_in_progress_after()
    {
        var future = NewCase(new DateOnly(2027, 1, 4));
        future.InitialiseStatus(new DateOnly(2026, 12, 22));
        Assert.Equal(CaseStatus.PREBOARDING, future.Status);

        var late = NewCase(new DateOnly(2026, 12, 20));
        late.InitialiseStatus(new DateOnly(2026, 12, 22));
        Assert.Equal(CaseStatus.IN_PROGRESS, late.Status);
    }

    [Fact]
    public void Advances_on_start_date_and_completes_after_window_when_tasks_done()
    {
        var c = NewCase(new DateOnly(2027, 1, 4), Task(-3, TaskStatus.DONE), Task(30, TaskStatus.TODO), Task(118, TaskStatus.TODO));
        c.InitialiseStatus(new DateOnly(2027, 1, 1));

        Assert.False(c.Advance(new DateOnly(2027, 1, 3), 30, DateTimeOffset.UtcNow));
        Assert.True(c.Advance(new DateOnly(2027, 1, 4), 30, DateTimeOffset.UtcNow));
        Assert.Equal(CaseStatus.IN_PROGRESS, c.Status);

        // Day 30 passed but a 30-day task is still open → stays in progress
        Assert.False(c.Advance(new DateOnly(2027, 2, 10), 30, DateTimeOffset.UtcNow));

        c.Tasks.First(t => t.OffsetDays == 30).Status = TaskStatus.DONE;
        // The probation task (+118) is outside the onboarding window and does not block completion
        Assert.True(c.Advance(new DateOnly(2027, 2, 10), 30, DateTimeOffset.UtcNow));
        Assert.Equal(CaseStatus.COMPLETED, c.Status);
    }

    [Fact]
    public void Start_date_moved_later_after_start_goes_back_to_preboarding()
    {
        var c = NewCase(new DateOnly(2027, 1, 4));
        c.InitialiseStatus(new DateOnly(2027, 1, 5));
        Assert.Equal(CaseStatus.IN_PROGRESS, c.Status);

        c.ChangeStartDate(new DateOnly(2027, 1, 18), new DateOnly(2027, 1, 5), 119);
        Assert.Equal(CaseStatus.PREBOARDING, c.Status);
        Assert.Equal(new DateOnly(2027, 5, 16), c.ProbationEndDate);
    }

    [Fact]
    public void Cancel_closes_unfinished_tasks_only()
    {
        var c = NewCase(new DateOnly(2027, 1, 4), Task(-5, TaskStatus.DONE), Task(-3), Task(0, TaskStatus.IN_PROGRESS));
        var cancelled = c.Cancel("ไม่มาเริ่มงาน", DateTimeOffset.UtcNow);
        Assert.Equal(2, cancelled.Count);
        Assert.Equal(CaseStatus.CANCELLED, c.Status);
        Assert.Equal(TaskStatus.DONE, c.Tasks.First().Status);
        Assert.Throws<DomainException>(() => c.Cancel("again", DateTimeOffset.UtcNow));
    }

    [Fact]
    public void Progress_counts_done_and_skipped_over_non_cancelled_and_tracks_day1_ready()
    {
        var c = NewCase(new DateOnly(2027, 1, 4),
            Task(-5, TaskStatus.DONE, day1: true), Task(-3, TaskStatus.SKIPPED), Task(-1, TaskStatus.TODO, day1: true), Task(0, TaskStatus.CANCELLED));
        c.RecalculateProgress(DateTimeOffset.UtcNow);
        Assert.Equal(67, c.ProgressPercent);
        Assert.False(c.Day1Ready);

        c.Tasks.First(t => t.OffsetDays == -1).Status = TaskStatus.DONE;
        c.RecalculateProgress(DateTimeOffset.UtcNow);
        Assert.Equal(100, c.ProgressPercent);
        Assert.True(c.Day1Ready);
    }

    [Fact]
    public void Site_ready_only_when_all_safety_gates_done()
    {
        var training = new OnboardingTask { Title = "safety", IsSiteSafetyGate = true };
        var ppe = new OnboardingTask { Title = "ppe", IsSiteSafetyGate = true, Status = TaskStatus.DONE };
        var c = NewCase(new DateOnly(2027, 1, 4), training, ppe);
        c.WorkLocationType = WorkLocationType.SITE;
        c.RecalculateProgress(DateTimeOffset.UtcNow);
        Assert.Null(c.SiteReadyAt);

        training.Status = TaskStatus.DONE;
        c.RecalculateProgress(DateTimeOffset.UtcNow);
        Assert.NotNull(c.SiteReadyAt);
    }
}

public class TaskRuleTests
{
    [Fact]
    public void Blocked_task_cannot_start_until_dependency_done()
    {
        var photo = new OnboardingTask { Title = "upload photo" };
        var card = new OnboardingTask { Title = "staff card", BlockedByTaskIds = [photo.Id] };
        var all = new[] { photo, card };

        var ex = Assert.Throws<DomainException>(() => card.ChangeStatus(TaskStatus.DONE, all, "GA", DateTimeOffset.UtcNow, false));
        Assert.Equal("task_blocked", ex.Code);

        photo.ChangeStatus(TaskStatus.DONE, all, "new hire", DateTimeOffset.UtcNow, false);
        card.ChangeStatus(TaskStatus.DONE, all, "GA", DateTimeOffset.UtcNow, false);
        Assert.Equal(TaskStatus.DONE, card.Status);
        Assert.Equal("GA", card.CompletedBy);
    }

    [Fact]
    public void Attachment_required_before_done()
    {
        var t = new OnboardingTask { Title = "docs", RequiresAttachment = true };
        Assert.Equal("attachment_required", Assert.Throws<DomainException>(() => t.ChangeStatus(TaskStatus.DONE, [t], "x", DateTimeOffset.UtcNow, false)).Code);
        t.ChangeStatus(TaskStatus.DONE, [t], "x", DateTimeOffset.UtcNow, true);
        Assert.True(t.IsFinished);
    }

    [Fact]
    public void Reopening_clears_completion()
    {
        var t = new OnboardingTask { Title = "x" };
        t.ChangeStatus(TaskStatus.DONE, [t], "a", DateTimeOffset.UtcNow, false);
        t.ChangeStatus(TaskStatus.TODO, [t], "a", DateTimeOffset.UtcNow, false);
        Assert.Null(t.CompletedAt);
    }
}

public class DependencyGraphTests
{
    [Fact]
    public void Detects_cycles()
    {
        Guid a = Guid.NewGuid(), b = Guid.NewGuid(), c = Guid.NewGuid();
        var acyclic = new Dictionary<Guid, IReadOnlyCollection<Guid>> { [a] = [], [b] = [a], [c] = [a, b] };
        Assert.Empty(DependencyGraph.FindCycle(acyclic));

        var cyclic = new Dictionary<Guid, IReadOnlyCollection<Guid>> { [a] = [c], [b] = [a], [c] = [b] };
        Assert.NotEmpty(DependencyGraph.FindCycle(cyclic));
        Assert.Throws<DomainException>(() => DependencyGraph.EnsureAcyclic(cyclic));
    }
}

public class TemplateMatchingTests
{
    [Fact]
    public void Empty_condition_matches_everything_and_fallback_never_matches()
    {
        var any = new TaskTemplate { Name = "any" };
        var site = new TaskTemplate { Name = "site", WorkLocationTypes = [WorkLocationType.SITE] };
        var fallback = new TaskTemplate { Name = "fb", IsFallback = true };

        Assert.True(any.Matches(EmploymentType.DAILY, "X", WorkLocationType.OFFICE));
        Assert.False(site.Matches(EmploymentType.PERMANENT, "X", WorkLocationType.OFFICE));
        Assert.True(site.Matches(EmploymentType.PERMANENT, "X", WorkLocationType.SITE));
        Assert.False(fallback.Matches(EmploymentType.PERMANENT, "X", WorkLocationType.OFFICE));
    }

    [Fact]
    public void Merging_templates_dedupes_same_task_and_keeps_alias_for_dependencies()
    {
        var a = new TaskTemplate { Name = "a" };
        var formA = new TemplateItem { Title = "กรอกข้อมูล", AssigneeRole = AssigneeRole.NEW_HIRE, OffsetDays = -7 };
        a.Items.Add(formA);
        var b = new TaskTemplate { Name = "b" };
        var formB = new TemplateItem { Title = "กรอกข้อมูล", AssigneeRole = AssigneeRole.NEW_HIRE, OffsetDays = -7 };
        var ppe = new TemplateItem { Title = "PPE", AssigneeRole = AssigneeRole.GA, OffsetDays = -3, DependsOnItemIds = [formB.Id] };
        b.Items.Add(formB);
        b.Items.Add(ppe);

        var merged = TaskGenerator.MergeItems([a, b], out var aliases);
        Assert.Equal(2, merged.Count);
        var keptForm = merged.Single(i => i.AssigneeRole == AssigneeRole.NEW_HIRE);
        var dropped = keptForm.Id == formA.Id ? formB.Id : formA.Id;
        Assert.Equal(keptForm.Id, aliases[dropped]);
    }
}

public class SecurityHelperTests
{
    [Fact]
    public void Magic_link_tokens_are_random_and_only_hash_is_comparable()
    {
        var t1 = MagicLinkService.NewToken();
        var t2 = MagicLinkService.NewToken();
        Assert.NotEqual(t1, t2);
        Assert.True(t1.Length >= 40);
        Assert.Equal(64, MagicLinkService.Hash(t1).Length);
        Assert.Equal(MagicLinkService.Hash(t1), MagicLinkService.Hash(t1));
        Assert.DoesNotContain(t1, MagicLinkService.Hash(t1));
    }

    [Fact]
    public void File_type_is_detected_from_content_not_extension()
    {
        Assert.Equal("application/pdf", TaskService.DetectContentType("%PDF-1.7"u8));
        Assert.Equal("image/png", TaskService.DetectContentType(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }));
        Assert.Equal("image/jpeg", TaskService.DetectContentType(new byte[] { 0xFF, 0xD8, 0xFF, 0xE0 }));
        Assert.Null(TaskService.DetectContentType("MZ\x90\0"u8)); // an .exe renamed to .pdf
    }

    [Fact]
    public void Journey_stops_map_day_offsets()
    {
        Assert.Equal(JourneyStop.D14, JourneyStops.ForDay(-14));
        Assert.Equal(JourneyStop.D7, JourneyStops.ForDay(-3));
        Assert.Equal(JourneyStop.DAY1, JourneyStops.ForDay(0));
        Assert.Equal(JourneyStop.MONTH1, JourneyStops.ForDay(20));
        Assert.Equal(JourneyStop.DAY119, JourneyStops.ForDay(118));
    }
}
