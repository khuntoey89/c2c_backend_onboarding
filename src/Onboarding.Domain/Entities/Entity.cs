namespace Onboarding.Domain.Entities;

public interface IHasTimestamps
{
    DateTimeOffset CreatedAt { get; set; }
    DateTimeOffset UpdatedAt { get; set; }
}

/// <summary>Entities whose changes are written to audit_logs automatically.</summary>
public interface IAudited
{
    /// <summary>The case this row belongs to, so the case timeline can be built from audit_logs.</summary>
    Guid? AuditCaseId { get; }
}

public abstract class Entity : IHasTimestamps
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}
