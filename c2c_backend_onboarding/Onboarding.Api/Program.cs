using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Onboarding.Api.Auth;
using Onboarding.Api.Data;
using Onboarding.Api.Domain;
using Onboarding.Api.Endpoints;
using Onboarding.Api.Services;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
if (builder.Environment.IsProduction() && config.GetValue<bool>("Demo:Enabled"))
    throw new InvalidOperationException("ห้ามเปิดโหมดสาธิตใน Production เพราะใครก็เลือกบทบาทเข้าได้");

builder.WebHost.ConfigureKestrel(k => k.Limits.MaxRequestBodySize = FileStorage.MaxBytes + 1024 * 1024);
builder.Services.Configure<DemoOptions>(config.GetSection("Demo"));
builder.Services.Configure<AppOptions>(config.GetSection("App"));
builder.Services.ConfigureHttpJsonOptions(o => JsonDefaults.Apply(o.SerializerOptions));
builder.Services.AddSingleton<Cipher>().AddSingleton<FileStorage>().AddHttpContextAccessor();
builder.Services.AddDbContext<OnboardingDb>(o => o.UseNpgsql(config.GetConnectionString("Default")));
builder.Services.AddScoped<Clock>().AddScoped<AuthService>().AddScoped<CaseCommands>().AddScoped<ContentService>().AddScoped<ManpowerService>().AddScoped<Seeder>().AddScoped<DigestService>();
builder.Services.AddScoped(sp => sp.GetRequiredService<IHttpContextAccessor>().HttpContext?.Items[typeof(Actor)] as Actor ?? throw new RuleException("กรุณาเข้าสู่ระบบอีกครั้ง", 401));
if (!string.IsNullOrEmpty(config["Smtp:Host"])) builder.Services.AddHostedService<MailWorker>();
builder.Services.AddAuthentication(SessionHandler.SchemeName).AddScheme<AuthenticationSchemeOptions, SessionHandler>(SessionHandler.SchemeName, null);
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(o =>
{
    // หน้าเว็บส่งคำขอต่อมาจากเครื่องเดียว จึงนับรวมทุกคน การจำกัดรายบัญชีอยู่ใน AuthService
    var perMinute = config.GetValue("App:AuthRequestsPerMinute", 300);
    foreach (var name in new[] { "auth", "integration" })
        o.AddPolicy(name, c => RateLimitPartition.GetFixedWindowLimiter($"{name}:{c.Connection.RemoteIpAddress}", _ => new FixedWindowRateLimiterOptions { PermitLimit = perMinute, Window = TimeSpan.FromMinutes(1) }));
    o.OnRejected = async (c, stop) => { c.HttpContext.Response.StatusCode = 429; await c.HttpContext.Response.WriteAsJsonAsync(new { message = "มีคำขอมากเกินไป รอสักครู่แล้วลองใหม่" }, stop); };
});

var app = builder.Build();

app.Use(async (context, next) =>
{
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers.CacheControl = "no-store";
    try { await next(); }
    catch (RuleException e) { await Fail(e.Status, e.Message); }
    catch (BadHttpRequestException e) { await Fail(e.StatusCode, e.StatusCode == 413 ? "ไฟล์ต้องไม่เกิน 10 MB" : "ข้อมูลที่ส่งมาไม่ครบหรือไม่ถูกต้อง"); }
    catch (Exception e) when (!context.Response.HasStarted)
    {
        app.Logger.LogError(e, "คำขอ {Path} ไม่สำเร็จ", context.Request.Path);
        await Fail(500, "ระบบขัดข้อง ลองอีกครั้งในอีกสักครู่");
    }
    Task Fail(int status, string message) { context.Response.StatusCode = status; return context.Response.WriteAsJsonAsync(new { message }); }
});

// กันเว็บอื่นสั่งงานแทนผู้ใช้ที่เข้าระบบค้างไว้ (CSRF)
var origins = config["App:WebOrigins"]?.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries) ?? [app.Services.GetRequiredService<IOptions<AppOptions>>().Value.WebUrl];
app.Use((context, next) =>
{
    var r = context.Request;
    if (HttpMethods.IsGet(r.Method) || HttpMethods.IsHead(r.Method) || r.Path.StartsWithSegments("/api/integration") || origins.Contains(r.Headers.Origin.ToString())) return next();
    throw new RuleException("คำขอนี้ไม่ได้มาจากหน้าเว็บของระบบ", 403);
});
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapApi();

await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<OnboardingDb>().Database.MigrateAsync();
    await scope.ServiceProvider.GetRequiredService<Seeder>().Run();
}
app.Run();

public partial class Program;
