using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Onboarding.Api.Auth;
using Onboarding.Api.Infrastructure;
using Onboarding.Application;
using Onboarding.Application.Abstractions;
using Onboarding.Infrastructure;
using Onboarding.Infrastructure.Persistence;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// ---------- Options (secrets come from environment variables, never from committed files) ----------
builder.Services.Configure<OnboardingOptions>(config.GetSection(OnboardingOptions.Section));
builder.Services.Configure<MagicLinkOptions>(config.GetSection(MagicLinkOptions.Section));
builder.Services.Configure<RetentionOptions>(config.GetSection(RetentionOptions.Section));
builder.Services.Configure<AttachmentOptions>(config.GetSection(AttachmentOptions.Section));
builder.Services.Configure<AuthOptions>(config.GetSection(AuthOptions.Section));

var auth = config.GetSection(AuthOptions.Section).Get<AuthOptions>() ?? new AuthOptions();
if (auth.JwtSigningKey.Length < 32)
    throw new InvalidOperationException("Auth__JwtSigningKey must be set (at least 32 characters). See .env.example.");
if (string.IsNullOrEmpty(config["Attachments:SigningKey"]))
    throw new InvalidOperationException("Attachments__SigningKey must be set. See .env.example.");

// ---------- Layers ----------
builder.Services.AddApplication();
builder.Services.AddInfrastructure(config, runBackgroundJobs: config.GetValue("Features:BackgroundJobs", true));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
builder.Services.AddScoped<TokenService>();

// ---------- Auth: session JWT in an httpOnly cookie (or Bearer), optional Authentik OIDC for staff ----------
var authBuilder = builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;
        o.TokenValidationParameters = new TokenValidationParameters
        {
            ValidIssuer = auth.Issuer,
            ValidAudience = auth.Issuer,
            IssuerSigningKey = TokenService.Key(auth.JwtSigningKey),
            ValidateIssuerSigningKey = true,
            ClockSkew = TimeSpan.FromMinutes(1),
            NameClaimType = System.Security.Claims.ClaimTypes.Name,
        };
        o.Events = new JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (string.IsNullOrEmpty(ctx.Token) && ctx.Request.Cookies.TryGetValue(Claims.CookieName, out var cookie)) ctx.Token = cookie;
                return Task.CompletedTask;
            },
        };
    });
if (auth.Authentik.Enabled)
{
    authBuilder.AddCookie("external", o => o.Cookie.Name = "onb_external")
        .AddOpenIdConnect("authentik", o =>
        {
            o.SignInScheme = "external";
            o.Authority = auth.Authentik.Authority;
            o.ClientId = auth.Authentik.ClientId;
            o.ClientSecret = auth.Authentik.ClientSecret;
            o.ResponseType = "code";
            o.UsePkce = true;
            o.CallbackPath = "/api/auth/sso/callback";
            o.Scope.Add("email");
            o.Scope.Add("profile");
            o.GetClaimsFromUserInfoEndpoint = true;
        });
}
builder.Services.AddAuthorization();

// ---------- API plumbing ----------
builder.Services.AddControllers().AddJsonOptions(o =>
{
    o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    o.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.Never;
});
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ProblemExceptionHandler>();
builder.Services.AddOpenApi(o => o.AddDocumentTransformer((doc, _, _) =>
{
    doc.Info.Title = "C2C Onboarding API";
    doc.Info.Description = "รับพนักงานใหม่ต่อจาก Manpower และพาไปจนครบช่วงแรกของการทำงาน · Supalai C2C TechX";
    return Task.CompletedTask;
}));
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddPolicy("magic-link", http => RateLimitPartition.GetFixedWindowLimiter(
        http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(10) }));
});
builder.Services.AddHealthChecks();

var app = builder.Build();

app.UseForwardedHeaders(new ForwardedHeadersOptions { ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto });
app.UseExceptionHandler();
app.UseStatusCodePages();

app.MapOpenApi();
app.UseSwaggerUI(o =>
{
    o.SwaggerEndpoint("/openapi/v1.json", "C2C Onboarding API v1");
    o.RoutePrefix = "swagger";
    o.DocumentTitle = "C2C Onboarding API";
});
app.MapScalarApiReference();

app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapHealthChecks("/health");

// ---------- Database: migrate + seed master data ----------
if (config.GetValue("Database:AutoMigrate", true))
{
    for (var attempt = 1; ; attempt++)
    {
        // A fresh context per attempt: a failed attempt leaves tracked entities behind.
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
        try
        {
            await db.Database.MigrateAsync();
            await SeedData.EnsureSeededAsync(db);
            break;
        }
        catch (Exception ex) when (attempt < 10)
        {
            app.Logger.LogWarning(ex, "Database not ready (attempt {Attempt}), retrying in 3s...", attempt);
            await Task.Delay(3000);
        }
    }
}

app.Run();

public partial class Program;
