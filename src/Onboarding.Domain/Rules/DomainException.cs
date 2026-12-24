namespace Onboarding.Domain.Rules;

/// <summary>A business rule was violated. Mapped to HTTP 409/422 by the API.</summary>
public class DomainException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}
