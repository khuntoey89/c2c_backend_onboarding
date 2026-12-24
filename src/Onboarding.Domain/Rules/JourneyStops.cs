using Onboarding.Domain.Enums;

namespace Onboarding.Domain.Rules;

/// <summary>Maps a day offset (relative to the start date) to the five journey stops: D-14, D-7, Day 1, Month 1, Day 119.</summary>
public static class JourneyStops
{
    public static JourneyStop ForDay(int dayOffset) => dayOffset switch
    {
        <= -8 => JourneyStop.D14,
        < 0 => JourneyStop.D7,
        <= 6 => JourneyStop.DAY1,
        <= 90 => JourneyStop.MONTH1,
        _ => JourneyStop.DAY119,
    };

    /// <summary>Task grouping shown in case detail: before start / first day / first week / 30 days / probation.</summary>
    public static string GroupForOffset(int offsetDays) => offsetDays switch
    {
        < 0 => "BEFORE_START",
        0 => "DAY1",
        <= 7 => "WEEK1",
        <= 30 => "DAY30",
        _ => "PROBATION",
    };
}
