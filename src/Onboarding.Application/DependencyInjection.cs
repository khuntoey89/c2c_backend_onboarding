using Microsoft.Extensions.DependencyInjection;
using Onboarding.Application.Services;

namespace Onboarding.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddScoped<AccessPolicy>();
        services.AddScoped<NotificationService>();
        services.AddScoped<AuditWriter>();
        services.AddScoped<PeopleDirectory>();
        services.AddScoped<MagicLinkService>();
        services.AddScoped<TaskGenerator>();
        services.AddScoped<CaseEngine>();
        services.AddScoped<TaskService>();
        services.AddScoped<CaseService>();
        services.AddScoped<NewHireService>();
        services.AddScoped<TemplateService>();
        services.AddScoped<TeamService>();
        services.AddScoped<DashboardService>();
        services.AddScoped<JobsService>();
        services.AddScoped<ManpowerSimulator>();
        return services;
    }
}
