using Microsoft.EntityFrameworkCore;
using Onboarding.Domain.Entities;
using Onboarding.Domain.Enums;

namespace Onboarding.Infrastructure.Persistence;

/// <summary>
/// Master data: the first HR user, team members, a fictional staff directory, checklist templates and orientation modules.
/// All people and emails are fictional (PDPA: never use real employee data in demos).
/// </summary>
public static class SeedData
{
    public record Persona(string EmployeeId, string Name, string Nickname, string Email, string Position, string Department, Team[] Teams);

    public static readonly Persona[] Personas =
    [
        new("EMP-2010-0001", "อรวรรณ ศรีสุข", "อร", "orawan.hr@example.com", "ผู้จัดการฝ่ายทรัพยากรบุคคล", "HR-OPS", [Team.HR]),
        new("EMP-2014-0002", "นภัส วงศ์ทอง", "แนน", "napat.hr@example.com", "เจ้าหน้าที่สรรหาและ Onboarding", "HR-OPS", [Team.HR, Team.TRAINING]),
        new("EMP-2017-0010", "ธีรวัฒน์ มั่นคง", "ต้น", "teerawat.it@example.com", "IT Support", "IT-INFRA", [Team.IT]),
        new("EMP-2018-0011", "ศิริชัย ใจเย็น", "ชัย", "sirichai.it@example.com", "System Administrator", "IT-INFRA", [Team.IT]),
        new("EMP-2016-0020", "มาลี พรหมมา", "มาลี", "malee.ga@example.com", "เจ้าหน้าที่ธุรการ (GA)", "GA", [Team.GA]),
        new("EMP-2015-0030", "ประภา เงินดี", "ภา", "prapa.payroll@example.com", "เจ้าหน้าที่ Payroll", "FIN-PAY", [Team.FINANCE]),
        new("EMP-2013-0040", "สมศักดิ์ ปลอดภัย", "ศักดิ์", "somsak.safety@example.com", "เจ้าหน้าที่ความปลอดภัย (จป.)", "SAFETY", [Team.SAFETY]),
        new("EMP-2019-0050", "กานดา เรียนรู้", "ดา", "kanda.training@example.com", "เจ้าหน้าที่ฝึกอบรม", "HR-TRN", [Team.TRAINING]),
        new("EMP-2019-0033", "วีรพล เทคโนดี", "พล", "it.lead@example.com", "IT Development Lead", "IT-DEV", []),
        new("EMP-2015-0101", "ชาตรี สร้างสรรค์", "ตรี", "site.manager@example.com", "ผู้จัดการโครงการ (ไซต์)", "CON-SITE", []),
        new("EMP-2012-0001", "พิมพ์ชนก ดูแลดี", "พิมพ์", "hr.lead@example.com", "HR Operations Lead", "HR-OPS", []),
        new("EMP-2016-0055", "เกศินี ขายเก่ง", "เกด", "sales.lead@example.com", "ผู้จัดการฝ่ายขาย", "SALE-CONDO", []),
        new("EMP-2021-0077", "ภูมิ บีมวิชัย", "บีม", "beam.dev@example.com", "Senior Frontend Developer", "IT-DEV", []),
        new("EMP-2020-0078", "ฝนทิพย์ ออกแบบ", "ฝน", "fon.ux@example.com", "UX/UI Designer", "IT-DEV", []),
        new("EMP-2019-0079", "โอฬาร ไซต์งาน", "โอ๊ต", "oat.site@example.com", "วิศวกรสนาม", "CON-SITE", []),
    ];

    // Fixed ids so dependencies between template items are stable.
    private static Guid Id(int n) => Guid.Parse($"00000000-0000-4000-8000-{n:D12}");

    public static async Task EnsureSeededAsync(OnboardingDbContext db, CancellationToken ct = default)
    {
        if (!await db.StaffDirectory.AnyAsync(ct))
        {
            foreach (var p in Personas)
                db.StaffDirectory.Add(new StaffDirectoryEntry { EmployeeId = p.EmployeeId, DisplayName = p.Name, Nickname = p.Nickname, Email = p.Email, PositionName = p.Position, DepartmentCode = p.Department });
        }

        if (!await db.TeamMembers.AnyAsync(ct))
        {
            foreach (var p in Personas)
                foreach (var team in p.Teams)
                    db.TeamMembers.Add(new TeamMember { EmployeeId = p.EmployeeId, DisplayName = p.Name, Email = p.Email, Team = team });
        }

        if (!await db.Templates.AnyAsync(ct))
        {
            db.Templates.AddRange(PermanentTemplate(), SiteTemplate(), InternTemplate(), FallbackTemplate());
        }

        if (!await db.OrientationModules.AnyAsync(ct))
        {
            db.OrientationModules.AddRange(
                Module("ORI_CULTURE", 1, "รู้จักศุภาลัยใน 10 นาที", "วิสัยทัศน์ ค่านิยม และธุรกิจอสังหาริมทรัพย์ของเรา", 10,
                    "### ศุภาลัยคือใคร\n- ผู้พัฒนาอสังหาริมทรัพย์ครบวงจร ทั้งบ้านเดี่ยว ทาวน์โฮม และคอนโดมิเนียม\n- ค่านิยม: คุณภาพ ซื่อสัตย์ ใส่ใจลูกค้า\n\n### สิ่งที่อยากให้จำ\n- ทุกคนมีส่วนกับคุณภาพบ้านที่ส่งมอบให้ลูกค้า"),
                Module("ORI_WORK", 2, "เวลาทำงาน การลา และการเบิกจ่าย", "เรื่องที่ต้องรู้ในสัปดาห์แรก", 8,
                    "### เวลาทำงาน\n- สำนักงาน 08:30–17:30 น. · ไซต์ตามตารางโครงการ\n\n### การลา\n- ลาป่วย ลากิจ ลาพักร้อน ยื่นผ่านระบบ HR ล่วงหน้า\n\n### การเบิกจ่าย\n- เก็บใบเสร็จและเบิกภายในเดือน"),
                Module("ORI_TOOLS", 3, "ระบบงานและบัญชีของคุณ", "อีเมลบริษัท SSO และช่องทางแจ้ง IT", 7,
                    "### บัญชีของคุณ\n- เข้าระบบภายในทั้งหมดด้วย SSO\n- แจ้งปัญหาอุปกรณ์ผ่าน IT Service Desk"),
                Module("ORI_SAFETY", 4, "ความปลอดภัยและ PDPA", "ความปลอดภัยในไซต์และการดูแลข้อมูลลูกค้า", 10,
                    "### ความปลอดภัย\n- เข้าไซต์ต้องสวม PPE ครบทุกครั้ง\n\n### PDPA\n- ห้ามส่งข้อมูลลูกค้าผ่านช่องทางส่วนตัว ล็อกหน้าจอทุกครั้งที่ลุกจากโต๊ะ"));
        }

        await db.SaveChangesAsync(ct);
    }

    private static OrientationModule Module(string code, int order, string title, string summary, int minutes, string md) =>
        new() { Code = code, SortOrder = order, Title = title, Summary = summary, DurationMinutes = minutes, ContentMarkdown = md };

    private static TemplateItem Item(int id, string title, AssigneeRole role, int offset, string? description = null,
        bool attachment = false, bool day1 = false, bool siteGate = false, TaskActionType action = TaskActionType.NONE, params int[] dependsOn) =>
        new()
        {
            Id = Id(id), Title = title, Description = description, AssigneeRole = role, OffsetDays = offset, RequiresAttachment = attachment,
            IsDay1Critical = day1, IsSiteSafetyGate = siteGate, ActionType = action, DependsOnItemIds = dependsOn.Select(Id).ToList(),
        };

    private const string ProfileTitle = "กรอกข้อมูลส่วนตัว ขนาดเสื้อและรองเท้า อัปโหลดรูปถ่ายและหน้าบัญชีธนาคาร";

    /// <summary>"พนักงานประจำ" — the template from the spec (responsibilities confirmed with the mentor on 21 Dec).</summary>
    private static TaskTemplate PermanentTemplate()
    {
        var t = new TaskTemplate
        {
            Id = Id(100), Name = "พนักงานประจำ (มาตรฐาน)", Description = "ใช้กับพนักงานประจำและสัญญาจ้างทุกหน่วยงาน",
            EmploymentTypes = [EmploymentType.PERMANENT, EmploymentType.CONTRACT],
        };
        var items = new[]
        {
            Item(101, "ส่งอีเมลต้อนรับ วันเวลาและสถานที่วันแรก", AssigneeRole.HR, -10, "ตรวจว่าพนักงานได้รับอีเมลต้อนรับและเข้าพอร์ทัลได้"),
            Item(102, ProfileTitle, AssigneeRole.NEW_HIRE, -7, "กรอกในพอร์ทัลพนักงานใหม่ ข้อมูลใช้ทำบัตรพนักงาน ยูนิฟอร์ม และบัญชีเงินเดือน", attachment: true, action: TaskActionType.PROFILE_FORM),
            Item(103, "สร้างอีเมลบริษัทและบัญชี SSO", AssigneeRole.IT, -7, "สร้างบัญชี @supalai และลงทะเบียน Authentik", day1: true),
            Item(104, "เตรียม Notebook", AssigneeRole.IT, -5, "ลง OS โปรแกรมตามตำแหน่ง และทดสอบเข้า VPN", day1: true),
            Item(105, "ตรวจหน้าบัญชีเงินเดือนและตั้งค่าสิทธิประโยชน์", AssigneeRole.FINANCE, -5, "เมื่อกดเสร็จ ระบบลบไฟล์หน้าบัญชีอัตโนมัติ (PDPA)", action: TaskActionType.PAYROLL_REVIEW, dependsOn: 102),
            Item(106, "ทำบัตรพนักงานจากรูปที่อัปโหลด", AssigneeRole.GA, -3, "ใช้รูปถ่ายจากงานกรอกข้อมูลของพนักงานใหม่", day1: true, dependsOn: 102),
            Item(107, "จัดที่จอดรถ", AssigneeRole.GA, -3, "เฉพาะผู้ที่ขอที่จอดรถ ระบบข้ามให้อัตโนมัติถ้าไม่ได้ขอ", action: TaskActionType.PARKING_REQUEST, dependsOn: 102),
            Item(108, "เลือกบัดดี้และวางแผนสัปดาห์แรก", AssigneeRole.SUPERVISOR, -3, "เลือกบัดดี้ในหน้ารายละเอียด case แล้วงานนี้จะเสร็จเอง", action: TaskActionType.SELECT_BUDDY),
            Item(109, "ทักทายน้องใหม่และนัดพาเดินแนะนำทีมวันแรก", AssigneeRole.BUDDY, -2, "ส่งข้อความแนะนำตัว ลดความกังวลช่วงรอเริ่มงาน", dependsOn: 108),
            Item(110, "เปิดสิทธิ์ระบบภายในตามตำแหน่ง", AssigneeRole.IT, -1, "ต้องมีอีเมลบริษัทก่อน", day1: true, dependsOn: 103),
            Item(111, "ปฐมนิเทศ", AssigneeRole.HR, 0, "ปฐมนิเทศแบบย่อย 4 โมดูลสั้น + ทัวร์สำนักงาน"),
            Item(112, "หลักสูตรพื้นฐานตามตำแหน่ง", AssigneeRole.TRAINING, 7, "วันที่ +1 ถึง +7"),
            Item(113, "ตอบแบบสอบถามสัปดาห์แรก", AssigneeRole.NEW_HIRE, 7, action: TaskActionType.SURVEY_WEEK1),
            Item(114, "คุยติดตามผล 1:1", AssigneeRole.SUPERVISOR, 30, "คุยเป้าหมาย 90 วันและสิ่งที่ต้องการความช่วยเหลือ"),
            Item(115, "ตอบแบบสอบถาม 30 วัน", AssigneeRole.NEW_HIRE, 30, action: TaskActionType.SURVEY_DAY30),
            Item(116, "ประเมินผลทดลองงาน 4 ด้าน (วันที่ 119)", AssigneeRole.SUPERVISOR, 118, "ทำงานได้ตามเป้าหมาย · เรียนรู้ระบบงาน · ทำงานร่วมกับทีม · วินัย", action: TaskActionType.PROBATION_EVAL),
        };
        for (var i = 0; i < items.Length; i++) { items[i].SortOrder = i; t.Items.Add(items[i]); }
        return t;
    }

    /// <summary>Extra work for staff stationed at a project site: the pre-site safety gate.</summary>
    private static TaskTemplate SiteTemplate()
    {
        var t = new TaskTemplate
        {
            Id = Id(200), Name = "ประจำไซต์โครงการ (ด่านความปลอดภัย)", Description = "เพิ่มเติมสำหรับพนักงานประจำไซต์ ต้องผ่านด่านความปลอดภัยก่อนลงไซต์",
            WorkLocationTypes = [WorkLocationType.SITE],
        };
        var items = new[]
        {
            // Same title as the permanent template → merged into one task; PPE still waits for it.
            Item(201, ProfileTitle, AssigneeRole.NEW_HIRE, -7, attachment: true, action: TaskActionType.PROFILE_FORM),
            Item(202, "เบิกยูนิฟอร์มและอุปกรณ์ PPE ตามขนาดที่กรอก", AssigneeRole.GA, -3, "หมวกนิรภัย รองเท้าเซฟตี้ เสื้อสะท้อนแสง ตามไซซ์ที่พนักงานกรอก", siteGate: true, dependsOn: 201),
            Item(203, "อบรมความปลอดภัยก่อนเข้าไซต์", AssigneeRole.SAFETY, 0, "จป. ยืนยันผลอบรมแล้วจึงลงไซต์ได้", siteGate: true),
            Item(204, "พาเดินสำรวจไซต์และแนะนำจุดอันตราย", AssigneeRole.SUPERVISOR, 1, dependsOn: 203),
        };
        for (var i = 0; i < items.Length; i++) { items[i].SortOrder = i; t.Items.Add(items[i]); }
        return t;
    }

    private static TaskTemplate InternTemplate()
    {
        var t = new TaskTemplate { Id = Id(300), Name = "นักศึกษาฝึกงาน", Description = "งานที่จำเป็นสำหรับนักศึกษาฝึกงาน ไม่มีงานเงินเดือนและประเมินทดลองงาน", EmploymentTypes = [EmploymentType.INTERN] };
        var items = new[]
        {
            Item(301, "ส่งอีเมลต้อนรับ วันเวลาและสถานที่วันแรก", AssigneeRole.HR, -7),
            Item(302, "กรอกข้อมูลส่วนตัวและอัปโหลดรูปถ่าย", AssigneeRole.NEW_HIRE, -5, attachment: true, action: TaskActionType.PROFILE_FORM),
            Item(303, "สร้างอีเมลบริษัทและบัญชี SSO", AssigneeRole.IT, -3, day1: true),
            Item(304, "ทำบัตรนักศึกษาฝึกงาน", AssigneeRole.GA, -2, day1: true, dependsOn: 302),
            Item(305, "เลือกพี่เลี้ยงและแผนการฝึกงาน", AssigneeRole.SUPERVISOR, -2, action: TaskActionType.SELECT_BUDDY),
            Item(306, "ปฐมนิเทศ", AssigneeRole.HR, 0),
            Item(307, "ตอบแบบสอบถามสัปดาห์แรก", AssigneeRole.NEW_HIRE, 7, action: TaskActionType.SURVEY_WEEK1),
            Item(308, "คุยติดตามผล 1:1", AssigneeRole.SUPERVISOR, 30),
        };
        for (var i = 0; i < items.Length; i++) { items[i].SortOrder = i; t.Items.Add(items[i]); }
        return t;
    }

    /// <summary>Used when nothing matches; HR is notified to review the case.</summary>
    private static TaskTemplate FallbackTemplate()
    {
        var t = new TaskTemplate { Id = Id(900), Name = "แม่แบบกลาง (สำรอง)", Description = "ใช้เมื่อไม่มีแม่แบบที่ตรง ระบบจะแจ้ง HR ให้ตรวจ", IsFallback = true };
        var items = new[]
        {
            Item(901, "ตรวจงานของ case นี้ (ไม่มีแม่แบบที่ตรง)", AssigneeRole.HR, -10, "เพิ่มงานที่จำเป็นด้วยปุ่ม เพิ่มงาน"),
            Item(902, "กรอกข้อมูลส่วนตัวและอัปโหลดรูปถ่าย", AssigneeRole.NEW_HIRE, -7, attachment: true, action: TaskActionType.PROFILE_FORM),
            Item(903, "ทำบัตรพนักงาน", AssigneeRole.GA, -3, day1: true, dependsOn: 902),
            Item(904, "ปฐมนิเทศ", AssigneeRole.HR, 0),
            Item(905, "คุยติดตามผล 1:1", AssigneeRole.SUPERVISOR, 30),
        };
        for (var i = 0; i < items.Length; i++) { items[i].SortOrder = i; t.Items.Add(items[i]); }
        return t;
    }
}
