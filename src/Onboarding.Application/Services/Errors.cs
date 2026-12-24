namespace Onboarding.Application.Services;

public class NotFoundException(string message = "ไม่พบข้อมูล") : Exception(message);

/// <summary>Caller is authenticated but not allowed. Case-level reads return 404 instead, to avoid leaking existence.</summary>
public class ForbiddenException(string message = "ไม่มีสิทธิ์ทำรายการนี้") : Exception(message);

public class ValidationException(IDictionary<string, string[]> errors) : Exception("ข้อมูลไม่ถูกต้อง")
{
    public IDictionary<string, string[]> Errors { get; } = errors;

    public static ValidationException For(string field, string message) => new(new Dictionary<string, string[]> { [field] = [message] });
}
