using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Onboarding.Application.Abstractions;
using Onboarding.Infrastructure.Jobs;
using Onboarding.Infrastructure.Persistence;

namespace Onboarding.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config, bool runBackgroundJobs = true)
    {
        services.AddDbContext<OnboardingDbContext>(o => o
            .UseNpgsql(config.GetConnectionString("Onboarding")
                       ?? throw new InvalidOperationException("ConnectionStrings__Onboarding is not set"))
            .UseSnakeCaseNamingConvention());
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<OnboardingDbContext>());

        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IClock, BangkokClock>();
        services.AddSingleton<OutboxSignal>();
        services.AddSingleton<IOutboxSignal>(sp => sp.GetRequiredService<OutboxSignal>());

        services.Configure<SmtpOptions>(config.GetSection(SmtpOptions.Section));
        services.AddSingleton<IEmailSender, SmtpEmailSender>();

        services.Configure<StorageOptions>(config.GetSection(StorageOptions.Section));
        if (string.Equals(config["Storage:Provider"], "Minio", StringComparison.OrdinalIgnoreCase))
            services.AddSingleton<IFileStorage, MinioFileStorage>();
        else
            services.AddSingleton<IFileStorage, LocalFileStorage>();

        services.AddHttpClient("manpower", c => c.Timeout = TimeSpan.FromSeconds(15));
        services.AddSingleton<OutboxSender>();
        if (runBackgroundJobs)
        {
            services.AddHostedService(sp => sp.GetRequiredService<OutboxSender>());
            services.AddHostedService<DailyScheduler>();
            services.AddHostedService<OutboundEventDispatcher>();
        }
        return services;
    }
}

/// <summary>Lets `dotnet ef migrations add` build the context without starting the API.</summary>
public class DesignTimeDbContextFactory : IDesignTimeDbContextFactory<OnboardingDbContext>
{
    public OnboardingDbContext CreateDbContext(string[] args)
    {
        var options = new DbContextOptionsBuilder<OnboardingDbContext>()
            .UseNpgsql(Environment.GetEnvironmentVariable("ConnectionStrings__Onboarding") ?? "Host=localhost;Database=onboarding_design;Username=postgres;Password=postgres")
            .UseSnakeCaseNamingConvention()
            .Options;
        return new OnboardingDbContext(options);
    }
}
