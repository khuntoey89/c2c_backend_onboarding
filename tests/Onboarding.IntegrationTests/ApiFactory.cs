using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Onboarding.Infrastructure.Persistence;

namespace Onboarding.IntegrationTests;

/// <summary>
/// Runs the real API against a throwaway PostgreSQL database (TEST_DB_HOST, default "localhost").
/// Started by `docker compose --profile test run --rm api-tests`.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string ApiKey = "test-manpower-key";
    private readonly string _dbName = $"onboarding_test_{Guid.NewGuid():N}";
    private string Host => Environment.GetEnvironmentVariable("TEST_DB_HOST") ?? "localhost";
    private string Port => Environment.GetEnvironmentVariable("TEST_DB_PORT") ?? "5432";
    public string ConnectionString => $"Host={Host};Port={Port};Database={_dbName};Username=postgres;Password={Environment.GetEnvironmentVariable("TEST_DB_PASSWORD") ?? "postgres"}";

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:Onboarding", ConnectionString);
        builder.UseSetting("Auth:JwtSigningKey", "integration-test-signing-key-0123456789abcdef");
        builder.UseSetting("Auth:DevLoginEnabled", "true");
        builder.UseSetting("Auth:SecureCookies", "false");
        builder.UseSetting("Attachments:SigningKey", "integration-test-attachment-key");
        builder.UseSetting("Integration:ManpowerApiKey", ApiKey);
        builder.UseSetting("Features:DevTools", "true");
        builder.UseSetting("Features:BackgroundJobs", "false");
        builder.UseSetting("Storage:Provider", "Local");
        builder.UseSetting("Storage:LocalPath", Path.Combine(Path.GetTempPath(), _dbName));
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public new async Task DisposeAsync()
    {
        using (var scope = Services.CreateScope())
            await scope.ServiceProvider.GetRequiredService<OnboardingDbContext>().Database.EnsureDeletedAsync();
        await base.DisposeAsync();
    }
}
