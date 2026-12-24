using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;
using Onboarding.Domain.Rules;

namespace Onboarding.Application.Services;

/// <summary>HR manages checklist templates. Editing a template never changes tasks already copied into cases.</summary>
public class TemplateService(IAppDbContext db, IClock clock, AccessPolicy access)
{
    public async Task<IReadOnlyList<TemplateDto>> ListAsync(CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var templates = await db.Templates.AsNoTracking().Include(t => t.Items).OrderBy(t => t.IsFallback).ThenBy(t => t.Name).ToListAsync(ct);
        return templates.Select(Mapper.ToDto).ToList();
    }

    public async Task<TemplateDto> GetAsync(Guid id, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var t = await db.Templates.AsNoTracking().Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("ไม่พบแม่แบบ");
        return Mapper.ToDto(t);
    }

    public async Task<TemplateDto> CreateAsync(SaveTemplateRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var template = new TaskTemplate();
        Apply(template, req);
        db.Templates.Add(template);
        await db.SaveChangesAsync(ct);
        return Mapper.ToDto(template);
    }

    public async Task<TemplateDto> UpdateAsync(Guid id, SaveTemplateRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var template = await db.Templates.Include(t => t.Items).FirstOrDefaultAsync(t => t.Id == id, ct) ?? throw new NotFoundException("ไม่พบแม่แบบ");

        // Replace items; existing cases keep their own copies of tasks (template_item_id is just a reference).
        var existing = template.Items.ToDictionary(i => i.Id);
        var keep = req.Items.Where(i => i.Id is { } itemId && existing.ContainsKey(itemId)).Select(i => i.Id!.Value).ToHashSet();
        foreach (var removed in template.Items.Where(i => !keep.Contains(i.Id)).ToList())
        {
            template.Items.Remove(removed);
            db.TemplateItems.Remove(removed);
        }

        Apply(template, req, existing);
        template.Version++;
        await db.SaveChangesAsync(ct);
        return Mapper.ToDto(template);
    }

    private void Apply(TaskTemplate template, SaveTemplateRequest req, Dictionary<Guid, TemplateItem>? existing = null)
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(req.Name)) errors["name"] = ["ต้องระบุชื่อแม่แบบ"];
        if (req.Items is null || req.Items.Count == 0) errors["items"] = ["ต้องมีงานอย่างน้อย 1 งาน"];
        for (var i = 0; i < (req.Items?.Count ?? 0); i++)
        {
            if (string.IsNullOrWhiteSpace(req.Items![i].Title)) errors[$"items[{i}].title"] = ["ต้องระบุชื่องาน"];
            if (req.Items[i].OffsetDays is < -120 or > 365) errors[$"items[{i}].offsetDays"] = ["offset ต้องอยู่ระหว่าง -120 ถึง 365 วัน"];
        }
        if (errors.Count > 0) throw new ValidationException(errors);

        template.Name = req.Name.Trim();
        template.Description = req.Description;
        template.EmploymentTypes = req.EmploymentTypes ?? [];
        template.DepartmentCodes = (req.DepartmentCodes ?? []).Where(d => !string.IsNullOrWhiteSpace(d)).Select(d => d.Trim().ToUpperInvariant()).Distinct().ToList();
        template.WorkLocationTypes = req.WorkLocationTypes ?? [];
        template.IsActive = req.IsActive;

        // New items get their ids up front so dependencies can point at them inside the same save.
        var items = new List<TemplateItem>();
        for (var i = 0; i < req.Items!.Count; i++)
        {
            var dto = req.Items[i];
            var item = dto.Id is { } id && existing is not null && existing.TryGetValue(id, out var found) ? found : new TemplateItem { Id = dto.Id ?? Guid.NewGuid(), TemplateId = template.Id };
            item.Title = dto.Title.Trim();
            item.Description = dto.Description;
            item.AssigneeRole = dto.AssigneeRole;
            item.OffsetDays = dto.OffsetDays;
            item.RequiresAttachment = dto.RequiresAttachment;
            item.SortOrder = i; // order in the request = drag-and-drop order
            item.IsDay1Critical = dto.IsDay1Critical;
            item.IsSiteSafetyGate = dto.IsSiteSafetyGate;
            item.ActionType = dto.ActionType;
            items.Add(item);
        }

        var ids = items.Select(i => i.Id).ToHashSet();
        for (var i = 0; i < items.Count; i++)
            items[i].DependsOnItemIds = (req.Items[i].DependsOnItemIds ?? []).Where(d => ids.Contains(d) && d != items[i].Id).Distinct().ToList();

        // No item may (indirectly) wait for itself.
        DependencyGraph.EnsureAcyclic(items.ToDictionary(i => i.Id, i => (IReadOnlyCollection<Guid>)i.DependsOnItemIds));

        foreach (var item in items.Where(i => !template.Items.Contains(i)))
        {
            template.Items.Add(item);
            if (existing is not null) db.TemplateItems.Add(item);
        }
    }

    /// <summary>What a person starting on a given date would get from this template.</summary>
    public async Task<IReadOnlyList<PreviewItem>> PreviewAsync(Guid id, PreviewRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var t = await db.Templates.AsNoTracking().Include(x => x.Items).FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException("ไม่พบแม่แบบ");
        var titles = t.Items.ToDictionary(i => i.Id, i => i.Title);
        var today = clock.Today;
        return t.Items.OrderBy(i => i.OffsetDays).ThenBy(i => i.SortOrder).Select(i =>
        {
            var due = DueDateCalculator.Calculate(req.StartDate, i.OffsetDays, today);
            return new PreviewItem(i.Title, i.AssigneeRole, i.OffsetDays, due.Date, due.IsUrgent, JourneyStops.GroupForOffset(i.OffsetDays), i.IsDay1Critical,
                i.DependsOnItemIds.Where(titles.ContainsKey).Select(d => titles[d]).ToList());
        }).ToList();
    }
}

public class TeamService(IAppDbContext db, AccessPolicy access)
{
    public async Task<IReadOnlyList<TeamMemberDto>> ListAsync(CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var open = await db.Tasks
            .Where(t => (t.Status == Domain.Enums.TaskStatus.TODO || t.Status == Domain.Enums.TaskStatus.IN_PROGRESS) && t.AssigneeEmployeeId != null)
            .GroupBy(t => t.AssigneeEmployeeId!).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var members = await db.TeamMembers.AsNoTracking().OrderBy(m => m.Team).ThenBy(m => m.DisplayName).ToListAsync(ct);
        return members.Select(m => new TeamMemberDto(m.Id, m.EmployeeId, m.Email, m.DisplayName, m.Team, m.IsActive, open.GetValueOrDefault(m.EmployeeId))).ToList();
    }

    public async Task<TeamMemberDto> AddAsync(AddTeamMemberRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(req.EmployeeId)) errors["employeeId"] = ["ต้องระบุรหัสพนักงาน"];
        if (string.IsNullOrWhiteSpace(req.Email) || !req.Email.Contains('@')) errors["email"] = ["อีเมลไม่ถูกต้อง"];
        if (string.IsNullOrWhiteSpace(req.DisplayName)) errors["displayName"] = ["ต้องระบุชื่อ"];
        if (errors.Count > 0) throw new ValidationException(errors);

        var existing = await db.TeamMembers.FirstOrDefaultAsync(m => m.EmployeeId == req.EmployeeId && m.Team == req.Team, ct);
        if (existing is not null)
        {
            existing.IsActive = true;
            existing.Email = req.Email.Trim();
            existing.DisplayName = req.DisplayName.Trim();
        }
        else
        {
            existing = new TeamMember { EmployeeId = req.EmployeeId.Trim(), Email = req.Email.Trim(), DisplayName = req.DisplayName.Trim(), Team = req.Team };
            db.TeamMembers.Add(existing);
        }
        await db.SaveChangesAsync(ct);
        return new TeamMemberDto(existing.Id, existing.EmployeeId, existing.Email, existing.DisplayName, existing.Team, existing.IsActive, 0);
    }

    public async Task RemoveAsync(Guid id, CancellationToken ct)
    {
        var ctx = await access.RequireHrAsync(ct);
        var m = await db.TeamMembers.FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw new NotFoundException();
        if (m.Team == Team.HR && m.EmployeeId == ctx.EmployeeId)
            throw new Domain.Rules.DomainException("cannot_remove_self", "ไม่สามารถลบสิทธิ์ HR ของตัวเองได้");
        m.IsActive = false; // soft delete keeps history of who did what
        await db.SaveChangesAsync(ct);
    }

    public async Task<IReadOnlyList<DirectoryEntryDto>> SearchDirectoryAsync(string? q, CancellationToken ct)
    {
        await access.RequireStaffAsync(ct);
        var query = db.StaffDirectory.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(q))
        {
            var term = $"%{q.Trim()}%";
            query = query.Where(d => EF.Functions.ILike(d.DisplayName, term) || EF.Functions.ILike(d.EmployeeId, term) || EF.Functions.ILike(d.Email, term)
                                     || (d.Nickname != null && EF.Functions.ILike(d.Nickname, term)));
        }
        return await query.OrderBy(d => d.DisplayName).Take(30)
            .Select(d => new DirectoryEntryDto(d.EmployeeId, d.DisplayName, d.Email, d.DepartmentCode, d.PositionName, d.Nickname)).ToListAsync(ct);
    }
}
