using System.Text.Json.Serialization;
using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Middleware;
using c2c_backend_onboarding.Services;
using Microsoft.EntityFrameworkCore;
using Scalar.AspNetCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.ReferenceHandler = ReferenceHandler.IgnoreCycles;
    });

builder.Services.AddOpenApi();

builder.Services.AddDbContext<OnboardingDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
           .UseSnakeCaseNamingConvention());

builder.Services.AddScoped<OnboardingCaseService>();

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowFrontend", policy =>
        policy.WithOrigins("http://localhost:3000", "http://127.0.0.1:3000")
              .AllowAnyHeader()
              .AllowAnyMethod());
});

var app = builder.Build();

// Auto-apply migrations & seed master data on startup in Development
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.MapScalarApiReference();

    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<OnboardingDbContext>();
    try
    {
        if ((await db.Database.GetPendingMigrationsAsync()).Any())
        {
            await db.Database.MigrateAsync();
        }
        else
        {
            await db.Database.EnsureCreatedAsync();
        }
        await SeedData.EnsureSeededAsync(db);
    }
    catch (Exception ex)
    {
        app.Logger.LogWarning(ex, "Database migration/seeding skipped on startup (ensure PostgreSQL is running).");
    }
}

app.UseCors("AllowFrontend");
app.UseMiddleware<ApiKeyAuthMiddleware>();
app.UseMiddleware<DemoRoleMiddleware>();

app.MapControllers();

app.Run();
