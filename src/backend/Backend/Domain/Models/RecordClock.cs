namespace Backend.Domain.Models;

internal static class RecordClock
{
    public static DateTimeOffset UtcNow
    {
        get
        {
            var now = DateTimeOffset.UtcNow;
            // PostgreSQL хранит timestamp с точностью до микросекунд.
            return now.AddTicks(-(now.Ticks % TimeSpan.TicksPerMicrosecond));
        }
    }
}
