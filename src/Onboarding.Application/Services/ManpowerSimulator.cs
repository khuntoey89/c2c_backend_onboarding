using System.Text.Json;
using Onboarding.Application.Abstractions;
using Onboarding.Application.Dtos;

namespace Onboarding.Application.Services;

public record SimulateRequest(
    string Scenario,
    string EventType,
    string? EmployeeId = null,
    DateOnly? StartDate = null,
    string? Reason = null,
    string? SupervisorEmployeeId = null,
    string? Email = null,
    DateTimeOffset? OccurredAt = null,
    Guid? EventId = null);

public record SimulateResult(ManpowerEvent Event, EventResult Result);

/// <summary>Dev-only stand-in for Manpower while its outbound integration is being built. Uses fictional people only.</summary>
public class ManpowerSimulator(CaseEngine engine, IClock clock, AccessPolicy access)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static readonly IReadOnlyList<object> Scenarios =
    [
        new { key = "office", label = "ปาล์ม · Frontend Developer (สำนักงาน)", employeeId = "EMP-2027-0001" },
        new { key = "site", label = "ธนกร · วิศวกรโครงการ (ประจำไซต์)", employeeId = "EMP-2027-0002" },
        new { key = "intern", label = "มินตรา · นักศึกษาฝึกงาน HR", employeeId = "EMP-2027-0003" },
        new { key = "no-supervisor", label = "กิตติ · ไม่มีข้อมูลหัวหน้า", employeeId = "EMP-2027-0004" },
        new { key = "late", label = "วรรณา · ได้รับหลังวันเริ่มงานแล้ว", employeeId = "EMP-2027-0005" },
    ];

    public ManpowerEvent Build(SimulateRequest req)
    {
        var today = clock.Today;
        var (employee, job) = req.Scenario switch
        {
            "site" => (new ManpowerEmployee("EMP-2027-0002", "นาย", "ธนกร", "ก่อสร้างดี", "Thanakorn", "Korsangdee", "M", "thanakorn.demo@example.com", "0890000002", new DateOnly(1998, 3, 2), null),
                       new ManpowerJob("PERMANENT", "CON-SITE", "ฝ่ายก่อสร้าง", "ENG-SITE", "วิศวกรโครงการ", "EMP-2015-0101", "site.manager@example.com", NextWorkday(today, 10), today, "MPR-2027-0102", "SITE")),
            "intern" => (new ManpowerEmployee("EMP-2027-0003", "นางสาว", "มินตรา", "ฝึกงานดี", "Mintra", "Fukngandee", "F", "mintra.demo@example.com", "0890000003", new DateOnly(2004, 8, 9), null),
                       new ManpowerJob("INTERN", "HR-OPS", "ฝ่ายทรัพยากรบุคคล", "HR-INT", "นักศึกษาฝึกงาน HR", "EMP-2012-0001", "hr.lead@example.com", NextWorkday(today, 14), today, "MPR-2027-0103")),
            "no-supervisor" => (new ManpowerEmployee("EMP-2027-0004", "นาย", "กิตติ", "รอหัวหน้า", "Kitti", "Rorhuana", "M", "kitti.demo@example.com", "0890000004", new DateOnly(1997, 1, 20), null),
                       new ManpowerJob("CONTRACT", "FIN-ACC", "ฝ่ายบัญชี", "ACC", "เจ้าหน้าที่บัญชี", null, null, NextWorkday(today, 12), today, "MPR-2027-0104")),
            "late" => (new ManpowerEmployee("EMP-2027-0005", "นางสาว", "วรรณา", "มาช้า", "Wanna", "Machar", "F", "wanna.demo@example.com", "0890000005", new DateOnly(1999, 11, 11), null),
                       new ManpowerJob("PERMANENT", "SALE-CONDO", "ฝ่ายขายคอนโดมิเนียม", "SALE", "เจ้าหน้าที่ขาย", "EMP-2016-0055", "sales.lead@example.com", today.AddDays(-2), today.AddDays(-20), "MPR-2027-0105")),
            _ => (new ManpowerEmployee("EMP-2027-0001", "นาย", "ปาล์ม", "ใจดี", "Palm", "Jaidee", "M", "palm.demo@example.com", "0890000001", new DateOnly(2002, 5, 14), null),
                       new ManpowerJob("PERMANENT", "IT-DEV", "ฝ่ายเทคโนโลยีสารสนเทศ", "DEV-FE", "Frontend Developer", "EMP-2019-0033", "it.lead@example.com", NextWorkday(today, 14), today, "MPR-2027-0101", "OFFICE")),
        };

        if (req.EmployeeId is not null) employee = employee with { EmployeeId = req.EmployeeId };
        if (req.Email is not null) employee = employee with { Email = req.Email };
        if (req.StartDate is { } sd) job = job with { StartDate = sd };
        if (req.SupervisorEmployeeId is not null) job = job with { SupervisorEmployeeId = req.SupervisorEmployeeId, SupervisorEmail = null };

        return new ManpowerEvent(req.EventId ?? Guid.NewGuid(), req.EventType, req.OccurredAt ?? clock.Now, employee, job, req.Reason);
    }

    public async Task<SimulateResult> SendAsync(SimulateRequest req, CancellationToken ct)
    {
        await access.RequireHrAsync(ct);
        var evt = Build(req);
        var raw = JsonSerializer.Serialize(evt, Json);
        var result = await engine.HandleAsync(evt, raw, ct);
        return new SimulateResult(evt, result);
    }

    private static DateOnly NextWorkday(DateOnly today, int days)
    {
        var d = today.AddDays(days);
        while (d.DayOfWeek is DayOfWeek.Saturday or DayOfWeek.Sunday) d = d.AddDays(1);
        return d;
    }
}
