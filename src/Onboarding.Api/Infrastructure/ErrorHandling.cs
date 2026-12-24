using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using Onboarding.Application.Services;
using Onboarding.Domain.Rules;

namespace Onboarding.Api.Infrastructure;

/// <summary>Maps exceptions to RFC 7807 ProblemDetails (the .NET standard error shape).</summary>
public class ProblemExceptionHandler(IProblemDetailsService problems, ILogger<ProblemExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken ct)
    {
        ProblemDetails problem = exception switch
        {
            ValidationException v => new ValidationProblemDetails(v.Errors) { Status = 400, Title = "ข้อมูลไม่ถูกต้อง" },
            NotFoundException n => new ProblemDetails { Status = 404, Title = n.Message },
            ForbiddenException f => new ProblemDetails { Status = 403, Title = f.Message },
            DomainException d => new ProblemDetails { Status = 409, Title = d.Message, Extensions = { ["code"] = d.Code } },
            DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } } =>
                new ProblemDetails { Status = 409, Title = "ข้อมูลซ้ำกับที่มีอยู่แล้ว" },
            BadHttpRequestException b => new ProblemDetails { Status = b.StatusCode, Title = "คำขอไม่ถูกต้อง" },
            _ => new ProblemDetails { Status = 500, Title = "เกิดข้อผิดพลาดในระบบ กรุณาลองใหม่" },
        };

        if (problem.Status >= 500) logger.LogError(exception, "Unhandled error on {Path}", http.Request.Path);
        http.Response.StatusCode = problem.Status ?? 500;
        return await problems.TryWriteAsync(new ProblemDetailsContext { HttpContext = http, ProblemDetails = problem, Exception = exception });
    }
}
