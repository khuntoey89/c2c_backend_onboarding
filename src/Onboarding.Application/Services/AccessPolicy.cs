using Microsoft.EntityFrameworkCore;
using Onboarding.Application.Abstractions;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Application.Services;

public sealed record AccessContext(UserKind Kind, string? EmployeeId, string? Name, Guid? CaseId, bool IsHr, IReadOnlySet<Team> Teams)
{
    public bool IsStaff => Kind == UserKind.Staff;
    public bool IsNewHire => Kind == UserKind.NewHire;

    public bool IsSupervisorOf(OnboardingCase c) => IsStaff && EmployeeId is not null && c.SupervisorEmployeeId == EmployeeId;
    public bool IsBuddyOf(OnboardingCase c) => IsStaff && EmployeeId is not null && c.BuddyEmployeeId == EmployeeId;
    public bool IsOwnerOf(OnboardingCase c) => IsNewHire && CaseId == c.Id;

    /// <summary>GET /cases/{id}: HR, the supervisor, the buddy, or the new hire who owns the case.</summary>
    public bool CanViewCase(OnboardingCase c) => IsHr || IsSupervisorOf(c) || IsBuddyOf(c) || IsOwnerOf(c);

    public bool InTeamFor(AssigneeRole role) => TeamFor(role) is { } team && Teams.Contains(team);

    public bool IsAssignee(OnboardingTask t) => EmployeeId is not null && t.AssigneeEmployeeId == EmployeeId;

    public bool CanViewTask(OnboardingTask t, OnboardingCase c) =>
        CanViewCase(c) || (IsStaff && (IsAssignee(t) || InTeamFor(t.AssigneeRole)));

    /// <summary>Who may change a task's status / note.</summary>
    public bool CanWorkOnTask(OnboardingTask t, OnboardingCase c)
    {
        if (IsHr) return true;
        if (IsNewHire) return IsOwnerOf(c) && t.AssigneeRole == AssigneeRole.NEW_HIRE;
        if (!IsStaff) return false;
        return IsAssignee(t)
            || InTeamFor(t.AssigneeRole)
            || (t.AssigneeRole == AssigneeRole.SUPERVISOR && IsSupervisorOf(c))
            || (t.AssigneeRole == AssigneeRole.BUDDY && (IsBuddyOf(c) || IsSupervisorOf(c)));
    }

    public static Team? TeamFor(AssigneeRole role) => role switch
    {
        AssigneeRole.HR => Team.HR,
        AssigneeRole.IT => Team.IT,
        AssigneeRole.GA => Team.GA,
        AssigneeRole.FINANCE => Team.FINANCE,
        AssigneeRole.SAFETY => Team.SAFETY,
        AssigneeRole.TRAINING => Team.TRAINING,
        _ => null,
    };

    public static AssigneeRole RoleFor(Team team) => Enum.Parse<AssigneeRole>(team.ToString());
}

/// <summary>Resolves who the caller is (HR? which teams?) once per request and filters every query by it.</summary>
public class AccessPolicy(IAppDbContext db, ICurrentUser user)
{
    private AccessContext? _ctx;

    public async Task<AccessContext> GetAsync(CancellationToken ct = default)
    {
        if (_ctx is not null) return _ctx;

        var teams = new HashSet<Team>();
        if (user.Kind == UserKind.Staff && user.EmployeeId is not null)
        {
            var memberTeams = await db.TeamMembers
                .Where(m => m.IsActive && m.EmployeeId == user.EmployeeId)
                .Select(m => m.Team)
                .ToListAsync(ct);
            teams.UnionWith(memberTeams);
        }

        return _ctx = new AccessContext(user.Kind, user.EmployeeId, user.Name, user.CaseId,
            user.Kind == UserKind.System || teams.Contains(Team.HR), teams);
    }

    /// <summary>Row-level filter for case lists: HR sees all, supervisors their team, buddies their buddies, new hires only themselves.</summary>
    public IQueryable<OnboardingCase> FilterCases(IQueryable<OnboardingCase> query, AccessContext ctx)
    {
        if (ctx.IsHr) return query;
        if (ctx.IsNewHire && ctx.CaseId is { } caseId) return query.Where(c => c.Id == caseId);
        if (ctx.IsStaff && ctx.EmployeeId is { } emp)
            return query.Where(c => c.SupervisorEmployeeId == emp || c.BuddyEmployeeId == emp);
        return query.Where(_ => false);
    }

    public async Task<AccessContext> RequireHrAsync(CancellationToken ct = default)
    {
        var ctx = await GetAsync(ct);
        if (!ctx.IsHr) throw new ForbiddenException("เฉพาะ HR เท่านั้น");
        return ctx;
    }

    public async Task<AccessContext> RequireStaffAsync(CancellationToken ct = default)
    {
        var ctx = await GetAsync(ct);
        if (!ctx.IsStaff && ctx.Kind != UserKind.System) throw new ForbiddenException("เฉพาะพนักงานบริษัท");
        return ctx;
    }

    public async Task<AccessContext> RequireNewHireAsync(CancellationToken ct = default)
    {
        var ctx = await GetAsync(ct);
        if (!ctx.IsNewHire || ctx.CaseId is null) throw new ForbiddenException("เฉพาะพนักงานใหม่");
        return ctx;
    }

    /// <summary>Loads a case the caller may see; otherwise 404 (no existence leak).</summary>
    public async Task<OnboardingCase> LoadVisibleCaseAsync(Guid caseId, bool includeTasks, CancellationToken ct = default)
    {
        var ctx = await GetAsync(ct);
        IQueryable<OnboardingCase> q = db.Cases;
        if (includeTasks) q = q.Include(c => c.Tasks).ThenInclude(t => t.Attachments);
        var c = await q.FirstOrDefaultAsync(x => x.Id == caseId, ct);
        if (c is null || !ctx.CanViewCase(c)) throw new NotFoundException("ไม่พบ case");
        return c;
    }
}
