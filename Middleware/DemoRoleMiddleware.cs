namespace c2c_backend_onboarding.Middleware;

/// <summary>
/// Lightweight Demo Role middleware reading X-Demo-Role header (NEW_HIRE, HR, SUPERVISOR).
/// Designed to be swapped cleanly with Authentik SSO JWT validation in production.
/// </summary>
public class DemoRoleMiddleware(RequestDelegate next)
{
    public const string RoleItemKey = "DemoRole";
    public const string CaseIdItemKey = "DemoCaseId";

    public async Task InvokeAsync(HttpContext context)
    {
        var role = context.Request.Headers["X-Demo-Role"].FirstOrDefault()?.ToUpperInvariant() ?? "HR";
        var caseId = context.Request.Headers["X-Demo-Case-Id"].FirstOrDefault();

        context.Items[RoleItemKey] = role;
        if (!string.IsNullOrWhiteSpace(caseId))
        {
            context.Items[CaseIdItemKey] = caseId;
        }

        await next(context);
    }
}
