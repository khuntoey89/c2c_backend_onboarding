using System.Security.Cryptography;
using System.Text;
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

public record UploadFile(string FileName, long Length, Stream Content);

public record AttachmentLink(string Url, DateTimeOffset ExpiresAt);

public class TaskService(
    IAppDbContext db,
    IClock clock,
    AccessPolicy access,
    ICurrentUser user,
    IFileStorage storage,
    NotificationService notifications,
    PeopleDirectory people,
    IOptions<AttachmentOptions> attachmentOptions,
    IOptions<OnboardingOptions> onboardingOptions)
{
    private readonly AttachmentOptions _files = attachmentOptions.Value;
    private string Web => onboardingOptions.Value.WebBaseUrl.TrimEnd('/');

    // ---------------- My tasks ----------------

    public async Task<IReadOnlyList<MyTaskDto>> MineAsync(string? status, string? due, CancellationToken ct)
    {
        var ctx = await access.RequireStaffAsync(ct);
        var emp = ctx.EmployeeId ?? "-";
        var teamRoles = ctx.Teams.Select(AccessContext.RoleFor).ToList();

        var q = db.Tasks.AsNoTracking()
            .Include(t => t.Case)
            .Include(t => t.Attachments)
            .Where(t => t.AssigneeRole != AssigneeRole.NEW_HIRE && t.Status != TaskStatus.CANCELLED)
            .Where(t => t.AssigneeEmployeeId == emp
                        || teamRoles.Contains(t.AssigneeRole)
                        || (t.AssigneeRole == AssigneeRole.SUPERVISOR && t.Case!.SupervisorEmployeeId == emp)
                        || (t.AssigneeRole == AssigneeRole.BUDDY && (t.Case!.BuddyEmployeeId == emp || (t.Case.BuddyEmployeeId == null && t.Case.SupervisorEmployeeId == emp)))
                        || (t.RoutedToHr && ctx.IsHr));

        var today = clock.Today;
        q = (status ?? "open").ToLowerInvariant() switch
        {
            "done" => q.Where(t => t.Status == TaskStatus.DONE || t.Status == TaskStatus.SKIPPED),
            "all" => q,
            _ => q.Where(t => t.Status == TaskStatus.TODO || t.Status == TaskStatus.IN_PROGRESS),
        };
        q = (due ?? string.Empty).ToLowerInvariant() switch
        {
            "overdue" => q.Where(t => t.DueDate < today),
            "today" => q.Where(t => t.DueDate == today),
            "week" => q.Where(t => t.DueDate <= today.AddDays(7)),
            _ => q,
        };

        var rows = await q.OrderBy(t => t.DueDate).ThenBy(t => t.SortOrder).Take(500).ToListAsync(ct);

        // Sibling tasks are needed to know whether a task is still waiting for a previous one.
        var caseIds = rows.Select(r => r.CaseId).Distinct().ToList();
        var siblings = await db.Tasks.AsNoTracking().Where(t => caseIds.Contains(t.CaseId)).ToListAsync(ct);
        var byCase = siblings.GroupBy(s => s.CaseId).ToDictionary(g => g.Key, g => (IReadOnlyCollection<OnboardingTask>)g.ToList());

        return rows.Select(t =>
        {
            var c = t.Case!;
            var dto = Mapper.ToDto(t, byCase[t.CaseId], today, ctx.CanWorkOnTask(t, c) && !c.IsClosed, Mapper.AttachmentFilter(ctx, c));
            return new MyTaskDto(dto, c.FullNameTh, c.PositionName, c.DepartmentName, c.StartDate, c.WorkLocationType, Bucket(t, today));
        }).ToList();
    }

    private static string Bucket(OnboardingTask t, DateOnly today)
    {
        if (t.IsFinished) return "DONE";
        if (t.DueDate < today) return "OVERDUE";
        if (t.DueDate == today) return "TODAY";
        if (t.DueDate <= today.AddDays(7)) return "NEXT_7_DAYS";
        return "LATER";
    }

    // ---------------- Update ----------------

    public async Task<TaskDto> UpdateAsync(Guid taskId, UpdateTaskRequest req, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var (task, c) = await LoadTaskAsync(taskId, ct);
        if (!ctx.CanWorkOnTask(task, c)) throw ctx.CanViewTask(task, c) ? new ForbiddenException("ไม่ใช่งานของคุณ") : new NotFoundException("ไม่พบงาน");
        c.EnsureOpen();

        var managerFields = req.AssigneeEmployeeId is not null || req.DueDate is not null;
        if (managerFields && !ctx.IsHr) throw new ForbiddenException("เปลี่ยนผู้รับผิดชอบหรือวันครบกำหนดได้เฉพาะ HR");

        if (req.Note is not null) task.Note = req.Note.Length > 2000 ? req.Note[..2000] : req.Note;

        if (req.AssigneeEmployeeId is not null)
        {
            var person = await people.FindAsync(req.AssigneeEmployeeId, ct: ct) ?? throw ValidationException.For("assigneeEmployeeId", "ไม่พบพนักงาน");
            task.AssigneeEmployeeId = person.EmployeeId;
            task.AssigneeName = person.Name;
            task.RoutedToHr = false;
            await NotifyAssignedAsync(task, c, ct);
        }

        if (req.DueDate is { } dueDate)
        {
            task.DueDate = dueDate;
            task.IsUrgent = false;
        }

        if (req.Status is { } status && status != task.Status)
        {
            if (task.ActionType == TaskActionType.PROFILE_FORM && status == TaskStatus.DONE && !ctx.IsHr)
                throw new DomainException("use_profile_form", "งานนี้จะเสร็จเมื่อส่งแบบฟอร์มข้อมูลส่วนตัวครบ");
            await ChangeStatusAsync(task, c, status, ct);
        }

        await db.SaveChangesAsync(ct);
        notifications.Flush();
        return Mapper.ToDto(task, c.Tasks.ToList(), clock.Today, ctx.CanWorkOnTask(task, c), Mapper.AttachmentFilter(ctx, c));
    }

    /// <summary>Status change with all side effects: progress, Day-1/site readiness, unlocking waiting tasks, payroll file purge.</summary>
    internal async Task ChangeStatusAsync(OnboardingTask task, OnboardingCase c, TaskStatus status, CancellationToken ct)
    {
        var wasFinished = task.IsFinished;
        var blockedBefore = c.Tasks.Where(t => t.IsOpen && t.IsBlocked(c.Tasks.ToList())).Select(t => t.Id).ToHashSet();

        task.ChangeStatus(status, c.Tasks.ToList(), user.Actor, clock.Now, task.Attachments.Any(a => a.PurgedAt is null));
        c.RecalculateProgress(clock.Now);

        if (!wasFinished && task.IsFinished)
        {
            // Tasks that were waiting and are now free → tell their owners right away.
            var siblings = c.Tasks.ToList();
            foreach (var unblocked in siblings.Where(t => blockedBefore.Contains(t.Id) && !t.IsBlocked(siblings)))
            {
                var person = unblocked.AssigneeRole == AssigneeRole.NEW_HIRE
                    ? new Person(c.EmployeeId, c.FirstNameTh, c.Email, null, null)
                    : await people.FindAsync(unblocked.AssigneeEmployeeId, ct: ct);
                if (person is null) continue;
                var url = unblocked.AssigneeRole == AssigneeRole.NEW_HIRE ? $"{Web}/portal/checklist" : $"{Web}/my-tasks";
                await notifications.QueueAsync(person.Email, person.Name, "TASK_UNBLOCKED",
                    EmailTemplates.TaskUnblocked(person.Name, unblocked.Title, c.FullNameTh, unblocked.DueDate, url),
                    $"unblocked:{unblocked.Id}", c.Id, unblocked.Id, ct);
            }

            // PDPA: once payroll has checked the bank book, the file is removed automatically.
            if (task.ActionType == TaskActionType.PAYROLL_REVIEW)
                await PurgeCategoryAsync(c.Id, AttachmentCategory.BANK_BOOK, ct);
        }
    }

    /// <summary>Complete a task because its action happened (profile submitted, buddy chosen, survey answered...).</summary>
    internal async Task CompleteByActionAsync(OnboardingTask task, OnboardingCase c, CancellationToken ct)
    {
        if (!task.IsOpen || task.IsBlocked(c.Tasks.ToList())) return;
        if (task.RequiresAttachment && !task.Attachments.Any(a => a.PurgedAt is null)) return;
        await ChangeStatusAsync(task, c, TaskStatus.DONE, ct);
    }

    internal async Task NotifyAssignedAsync(OnboardingTask task, OnboardingCase c, CancellationToken ct)
    {
        if (task.AssigneeRole == AssigneeRole.NEW_HIRE || task.AssigneeEmployeeId is null) return;
        var person = await people.FindAsync(task.AssigneeEmployeeId, ct: ct);
        if (person is null) return;
        await notifications.QueueAsync(person.Email, person.Name, "TASK_ASSIGNED",
            EmailTemplates.TasksAssigned(person.Name, c.FullNameTh, c.StartDate, [CaseEngine.Line(task, c)], $"{Web}/my-tasks"),
            $"assigned-task:{task.Id}:{person.EmployeeId}", c.Id, task.Id, ct);
    }

    public async Task PurgeCategoryAsync(Guid caseId, AttachmentCategory category, CancellationToken ct)
    {
        var files = await db.Attachments.Where(a => a.CaseId == caseId && a.Category == category && a.PurgedAt == null).ToListAsync(ct);
        foreach (var f in files)
        {
            await storage.DeleteAsync(f.FileKey, ct);
            f.PurgedAt = clock.Now;
        }
    }

    // ---------------- Attachments ----------------

    public static readonly IReadOnlyDictionary<string, string> AllowedTypes = new Dictionary<string, string>
    {
        ["application/pdf"] = ".pdf", ["image/jpeg"] = ".jpg", ["image/png"] = ".png",
    };

    /// <summary>Detects the real type from the file's first bytes — the extension and the browser's content type are not trusted.</summary>
    public static string? DetectContentType(ReadOnlySpan<byte> head)
    {
        if (head.Length >= 4 && head[0] == 0x25 && head[1] == 0x50 && head[2] == 0x44 && head[3] == 0x46) return "application/pdf"; // %PDF
        if (head.Length >= 8 && head[0] == 0x89 && head[1] == 0x50 && head[2] == 0x4E && head[3] == 0x47 && head[4] == 0x0D && head[5] == 0x0A && head[6] == 0x1A && head[7] == 0x0A) return "image/png";
        if (head.Length >= 3 && head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF) return "image/jpeg";
        return null;
    }

    public async Task<AttachmentDto> UploadAsync(Guid taskId, UploadFile file, AttachmentCategory category, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var (task, c) = await LoadTaskAsync(taskId, ct);
        if (!ctx.CanWorkOnTask(task, c)) throw ctx.CanViewTask(task, c) ? new ForbiddenException("อัปโหลดได้เฉพาะผู้รับผิดชอบงาน") : new NotFoundException("ไม่พบงาน");
        c.EnsureOpen();

        if (file.Length <= 0) throw ValidationException.For("file", "ไฟล์ว่าง");
        if (file.Length > _files.MaxBytes) throw ValidationException.For("file", $"ไฟล์ใหญ่เกิน {_files.MaxBytes / 1024 / 1024} MB");

        await using var buffer = new MemoryStream();
        await file.Content.CopyToAsync(buffer, ct);
        if (buffer.Length > _files.MaxBytes) throw ValidationException.For("file", "ไฟล์ใหญ่เกินกำหนด");
        var contentType = DetectContentType(buffer.GetBuffer().AsSpan(0, (int)Math.Min(16, buffer.Length)))
            ?? throw ValidationException.For("file", "รองรับเฉพาะ PDF, JPG, PNG (ตรวจจากเนื้อไฟล์)");

        // Stored under a UUID key — never the original file name.
        var key = $"cases/{c.Id:N}/{Guid.NewGuid():N}{AllowedTypes[contentType]}";
        buffer.Position = 0;
        await storage.PutAsync(key, buffer, contentType, ct);

        var safeName = Path.GetFileName(file.FileName);
        if (safeName.Length > 200) safeName = safeName[^200..];
        var attachment = new TaskAttachment
        {
            TaskId = task.Id,
            CaseId = c.Id,
            FileKey = key,
            FileName = string.IsNullOrWhiteSpace(safeName) ? $"file{AllowedTypes[contentType]}" : safeName,
            ContentType = contentType,
            SizeBytes = buffer.Length,
            UploadedBy = user.Actor,
            Category = category,
        };
        task.Attachments.Add(attachment);
        db.Attachments.Add(attachment);
        await db.SaveChangesAsync(ct);
        return new AttachmentDto(attachment.Id, attachment.FileName, attachment.ContentType, attachment.SizeBytes, attachment.Category, attachment.UploadedBy, attachment.CreatedAt, false);
    }

    /// <summary>Returns a signed download link that expires in 5 minutes.</summary>
    public async Task<AttachmentLink> GetLinkAsync(Guid attachmentId, CancellationToken ct)
    {
        var ctx = await access.GetAsync(ct);
        var a = await db.Attachments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == attachmentId, ct) ?? throw new NotFoundException("ไม่พบไฟล์");
        var (task, c) = await LoadTaskAsync(a.TaskId, ct);
        if (!ctx.CanViewTask(task, c) || !Mapper.AttachmentFilter(ctx, c)(a)) throw new NotFoundException("ไม่พบไฟล์");
        if (a.PurgedAt is not null) throw new DomainException("file_purged", "ไฟล์นี้ถูกลบตามนโยบายคุ้มครองข้อมูลแล้ว");

        var expires = clock.Now.AddMinutes(_files.LinkMinutes);
        var exp = expires.ToUnixTimeSeconds();
        return new AttachmentLink($"/api/attachments/{a.Id}/download?exp={exp}&sig={Sign(a.Id, exp)}", expires);
    }

    public async Task<(Stream Content, string ContentType, string FileName)> DownloadAsync(Guid attachmentId, long exp, string sig, CancellationToken ct)
    {
        if (DateTimeOffset.FromUnixTimeSeconds(exp) < clock.Now) throw new ForbiddenException("ลิงก์หมดอายุแล้ว");
        var expected = Sign(attachmentId, exp);
        if (!CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(expected), Encoding.ASCII.GetBytes(sig ?? string.Empty)))
            throw new ForbiddenException("ลิงก์ไม่ถูกต้อง");

        var a = await db.Attachments.AsNoTracking().FirstOrDefaultAsync(x => x.Id == attachmentId, ct) ?? throw new NotFoundException();
        if (a.PurgedAt is not null) throw new NotFoundException();
        return (await storage.GetAsync(a.FileKey, ct), a.ContentType, a.FileName);
    }

    private string Sign(Guid id, long exp)
    {
        var key = Encoding.UTF8.GetBytes(_files.SigningKey);
        var mac = HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{id:N}:{exp}"));
        return Convert.ToBase64String(mac).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    internal async Task<(OnboardingTask Task, OnboardingCase Case)> LoadTaskAsync(Guid taskId, CancellationToken ct)
    {
        var task = await db.Tasks.FirstOrDefaultAsync(t => t.Id == taskId, ct) ?? throw new NotFoundException("ไม่พบงาน");
        var c = await db.Cases.Include(x => x.Tasks).ThenInclude(t => t.Attachments).FirstAsync(x => x.Id == task.CaseId, ct);
        return (c.Tasks.First(t => t.Id == taskId), c);
    }
}
