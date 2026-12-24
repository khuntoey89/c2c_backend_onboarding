using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Onboarding.Application.Dtos;
using Onboarding.Application.Services;
using Onboarding.Domain.Enums;

namespace Onboarding.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/cases")]
public class CasesController(CaseService cases) : ControllerBase
{
    /// <summary>Cases the caller may see (HR: all, supervisor: own team, buddy: own buddies).</summary>
    [HttpGet]
    public Task<PagedResult<CaseListItem>> List([FromQuery] CaseStatus? status, [FromQuery] DateOnly? startFrom, [FromQuery] DateOnly? startTo,
        [FromQuery] string? dept, [FromQuery] string? q, [FromQuery] int page = 1, [FromQuery] int pageSize = 20, CancellationToken ct = default) =>
        cases.ListAsync(new CaseQuery(status, startFrom, startTo, dept, q, page, pageSize), ct);

    [HttpGet("{id:guid}")]
    public Task<CaseDetailDto> Get(Guid id, CancellationToken ct) => cases.GetAsync(id, ct);

    /// <summary>HR: buddy, note, first-day info, work location type.</summary>
    [HttpPatch("{id:guid}")]
    public Task<CaseDetailDto> Update(Guid id, UpdateCaseRequest req, CancellationToken ct) => cases.UpdateAsync(id, req, ct);

    [HttpPost("{id:guid}/cancel")]
    public Task<CaseDetailDto> Cancel(Guid id, CancelCaseRequest req, CancellationToken ct) => cases.CancelAsync(id, req, ct);

    /// <summary>HR adds a task that is not in the template.</summary>
    [HttpPost("{id:guid}/tasks")]
    public async Task<IActionResult> AddTask(Guid id, AddTaskRequest req, CancellationToken ct)
    {
        var task = await cases.AddTaskAsync(id, req, ct);
        return Created($"/api/tasks/{task.Id}", task);
    }

    /// <summary>History built from the audit log.</summary>
    [HttpGet("{id:guid}/timeline")]
    public Task<IReadOnlyList<TimelineEntry>> Timeline(Guid id, CancellationToken ct) => cases.TimelineAsync(id, ct);

    [HttpPut("{id:guid}/buddy")]
    public Task<CaseDetailDto> SetBuddy(Guid id, SetBuddyRequest req, CancellationToken ct) => cases.SetBuddyAsync(id, req, ct);

    /// <summary>Day-119 probation evaluation (4 areas). PASS sends hire.probation_passed back to Manpower.</summary>
    [HttpPost("{id:guid}/probation-evaluation")]
    public Task<CaseDetailDto> Evaluate(Guid id, ProbationEvaluationRequest req, CancellationToken ct) => cases.EvaluateProbationAsync(id, req, ct);
}

[ApiController]
[Authorize]
[Route("api")]
public class TasksController(TaskService tasks, CaseService cases) : ControllerBase
{
    /// <summary>My tasks, including tasks of the teams I belong to.</summary>
    [HttpGet("tasks/mine")]
    public Task<IReadOnlyList<MyTaskDto>> Mine([FromQuery] string? status, [FromQuery] string? due, CancellationToken ct) => tasks.MineAsync(status, due, ct);

    /// <summary>Change status / note (owner or HR); assignee and due date (HR only).</summary>
    [HttpPatch("tasks/{id:guid}")]
    public Task<TaskDto> Update(Guid id, UpdateTaskRequest req, CancellationToken ct) => tasks.UpdateAsync(id, req, ct);

    /// <summary>Upload PDF/JPG/PNG up to 10 MB. The type is checked from the file content.</summary>
    [HttpPost("tasks/{id:guid}/attachments")]
    [RequestSizeLimit(11 * 1024 * 1024)]
    public async Task<IActionResult> Upload(Guid id, IFormFile file, [FromForm] AttachmentCategory category = AttachmentCategory.GENERAL, CancellationToken ct = default)
    {
        await using var stream = file.OpenReadStream();
        var dto = await tasks.UploadAsync(id, new UploadFile(file.FileName, file.Length, stream), category, ct);
        return Created($"/api/attachments/{dto.Id}", dto);
    }

    /// <summary>Returns a download link valid for 5 minutes.</summary>
    [HttpGet("attachments/{id:guid}")]
    public Task<AttachmentLink> Link(Guid id, CancellationToken ct) => tasks.GetLinkAsync(id, ct);

    [AllowAnonymous]
    [HttpGet("attachments/{id:guid}/download")]
    public async Task<IActionResult> Download(Guid id, [FromQuery] long exp, [FromQuery] string sig, CancellationToken ct)
    {
        var (content, type, name) = await tasks.DownloadAsync(id, exp, sig, ct);
        Response.Headers.CacheControl = "private, no-store";
        return File(content, type, name);
    }

    [HttpPost("surveys/{id:guid}/acknowledge")]
    public async Task<IActionResult> Acknowledge(Guid id, CancellationToken ct)
    {
        await cases.AcknowledgeSurveyAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/newhire/me")]
public class NewHireController(NewHireService portal) : ControllerBase
{
    /// <summary>First-day info, supervisor, buddy, own tasks and what others are preparing.</summary>
    [HttpGet]
    public Task<NewHireHomeDto> Get(CancellationToken ct) => portal.GetHomeAsync(ct);

    /// <summary>Save the missing information. submit=false saves a draft.</summary>
    [HttpPut("profile")]
    public Task<ProfileDto> SaveProfile(SaveProfileRequest req, CancellationToken ct) => portal.SaveProfileAsync(req, ct);

    [HttpPost("surveys")]
    public Task<SurveyDto> Survey(SubmitSurveyRequest req, CancellationToken ct) => portal.SubmitSurveyAsync(req, ct);

    [HttpGet("orientation")]
    public Task<IReadOnlyList<OrientationModuleDto>> Orientation(CancellationToken ct) => portal.OrientationAsync(ct);

    [HttpPost("orientation/{moduleId:guid}/complete")]
    public async Task<IActionResult> CompleteModule(Guid moduleId, CancellationToken ct)
    {
        await portal.CompleteOrientationAsync(moduleId, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api")]
public class AdminController(TemplateService templates, TeamService team, DashboardService dashboard) : ControllerBase
{
    [HttpGet("templates")]
    public Task<IReadOnlyList<TemplateDto>> Templates(CancellationToken ct) => templates.ListAsync(ct);

    [HttpGet("templates/{id:guid}")]
    public Task<TemplateDto> Template(Guid id, CancellationToken ct) => templates.GetAsync(id, ct);

    [HttpPost("templates")]
    public async Task<IActionResult> CreateTemplate(SaveTemplateRequest req, CancellationToken ct)
    {
        var t = await templates.CreateAsync(req, ct);
        return Created($"/api/templates/{t.Id}", t);
    }

    /// <summary>Edit a template. Existing cases keep their own task copies.</summary>
    [HttpPut("templates/{id:guid}")]
    public Task<TemplateDto> UpdateTemplate(Guid id, SaveTemplateRequest req, CancellationToken ct) => templates.UpdateAsync(id, req, ct);

    /// <summary>Which tasks (and due dates) someone starting on a given date would get.</summary>
    [HttpPost("templates/{id:guid}/preview")]
    public Task<IReadOnlyList<PreviewItem>> Preview(Guid id, PreviewRequest req, CancellationToken ct) => templates.PreviewAsync(id, req, ct);

    [HttpGet("dashboard/summary")]
    public Task<DashboardSummary> Summary(CancellationToken ct) => dashboard.SummaryAsync(ct);

    [HttpGet("team-members")]
    public Task<IReadOnlyList<TeamMemberDto>> Members(CancellationToken ct) => team.ListAsync(ct);

    [HttpPost("team-members")]
    public Task<TeamMemberDto> AddMember(AddTeamMemberRequest req, CancellationToken ct) => team.AddAsync(req, ct);

    [HttpDelete("team-members/{id:guid}")]
    public async Task<IActionResult> RemoveMember(Guid id, CancellationToken ct)
    {
        await team.RemoveAsync(id, ct);
        return NoContent();
    }

    /// <summary>Search company staff (supervisor / buddy / team member picker).</summary>
    [HttpGet("directory")]
    public Task<IReadOnlyList<DirectoryEntryDto>> Directory([FromQuery] string? q, CancellationToken ct) => team.SearchDirectoryAsync(q, ct);
}
