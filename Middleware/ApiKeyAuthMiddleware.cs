namespace c2c_backend_onboarding.Middleware;

public class ApiKeyAuthMiddleware(RequestDelegate next, IConfiguration config)
{
    private const string ApiKeyHeaderName = "X-API-Key";

    public async Task InvokeAsync(HttpContext context)
    {
        // Only protect /api/integrations/* endpoints (excluding GET headcounts for demo dashboard convenience if needed)
        if (context.Request.Path.StartsWithSegments("/api/integrations") &&
            HttpMethods.IsPost(context.Request.Method))
        {
            var expectedKey = config["Integration:ManpowerApiKey"] ?? "c2c-manpower-demo-key";
            if (!context.Request.Headers.TryGetValue(ApiKeyHeaderName, out var providedKey) ||
                !string.Equals(providedKey.ToString(), expectedKey, StringComparison.Ordinal))
            {
                context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                await context.Response.WriteAsJsonAsync(new
                {
                    error = "Unauthorized",
                    message = "Missing or invalid X-API-Key header."
                });
                return;
            }
        }

        await next(context);
    }
}
