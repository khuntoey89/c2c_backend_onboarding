namespace Onboarding.Domain.Rules;

public readonly record struct DueDate(DateOnly Date, bool IsUrgent);

/// <summary>
/// due_date = start_date + offset_days. Saturday/Sunday move back to the previous working day
/// (public holidays are a later phase). A due date already in the past becomes today and is flagged urgent.
/// </summary>
public static class DueDateCalculator
{
    public static DateOnly ShiftToPreviousWorkday(DateOnly date) => date.DayOfWeek switch
    {
        DayOfWeek.Saturday => date.AddDays(-1),
        DayOfWeek.Sunday => date.AddDays(-2),
        _ => date,
    };

    public static DueDate Calculate(DateOnly startDate, int offsetDays, DateOnly today)
    {
        var due = ShiftToPreviousWorkday(startDate.AddDays(offsetDays));
        return due < today ? new DueDate(today, true) : new DueDate(due, false);
    }
}
