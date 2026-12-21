using c2c_backend_onboarding.Data;
using c2c_backend_onboarding.Dtos;
using c2c_backend_onboarding.Entities;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Services;

public class OnboardingCaseService(OnboardingDbContext db)
{
    public async Task<ManpowerNewHireResponse> CreateFromManpowerAsync(ManpowerNewHireRequest req)
    {
        var caseId = Guid.NewGuid();
        var shortToken = caseId.ToString("N")[..8];
        var inviteToken = $"inv_{req.FirstNameEn.ToLowerInvariant()}_{shortToken}";
        var probationEndDate = req.StartDate.AddDays(118); // Day 119 inclusive

        var newCase = new OnboardingCase
        {
            Id = caseId,
            ManpowerRequestNo = req.ManpowerRequestNo,
            InviteToken = inviteToken,
            TitleTh = req.TitleTh,
            FirstNameTh = req.FirstNameTh,
            LastNameTh = req.LastNameTh,
            FirstNameEn = req.FirstNameEn,
            LastNameEn = req.LastNameEn,
            Gender = req.Gender,
            NationalId = req.NationalId,
            Phone = req.Phone,
            BirthDate = req.BirthDate,
            ProfileImageUrl = req.ProfileImageUrl,
            PersonalEmail = req.Email,
            Nickname = req.FirstNameTh,
            EmploymentType = req.EmploymentType,
            DepartmentName = req.DepartmentName,
            PositionTitle = req.PositionTitle,
            SupervisorName = req.SupervisorName,
            SupervisorEmail = req.SupervisorEmail,
            BuddyName = "พี่บีม (Senior Frontend Dev)",
            HireDate = req.HireDate,
            StartDate = req.StartDate,
            ProbationEndDate = probationEndDate,
            SimulatedDayOffset = -14,
            CurrentStage = "D14_DOCS",
            OverallStatus = "IN_PROGRESS",
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };

        // 1. Auto-seed 8 required documents (D-14)
        var docDefs = new (string Type, string Label)[]
        {
            ("CONTRACT", "สัญญาจ้างงาน (ลงนามแล้ว)"),
            ("NATIONAL_ID", "สำเนาบัตรประชาชน"),
            ("HOUSE_REG", "สำเนาทะเบียนบ้าน"),
            ("EDUCATION", "สำเนาวุฒิการศึกษา / Transcript"),
            ("BANK_BOOK", "สำเนาหน้าสมุดบัญชีธนาคาร"),
            ("MEDICAL_CERT", "ใบรับรองแพทย์"),
            ("PHOTO", "รูปถ่ายหน้าตรง 1 นิ้ว"),
            ("TAX_DEDUCTION", "แบบฟอร์มแจ้งลดหย่อนภาษี (ล.ย.01)")
        };

        foreach (var (type, label) in docDefs)
        {
            newCase.Documents.Add(new OnboardingDocument
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                DocType = type,
                DocLabelTh = label,
                IsRequired = true,
                Status = "PENDING"
            });
        }

        // 2. Auto-seed Readiness Tasks (IT / ADMIN / HR / BUDDY)
        var taskDefs = new (string Team, string Title, string Desc, int DueOffset)[]
        {
            ("IT", "เปิดบัญชีอีเมลบริษัทและ Authentik SSO", "สร้างบัญชี @supalai.com และสิทธิ์เข้าระบบภายใน", -3),
            ("IT", "จัดเตรียมและติดตั้งโปรแกรมโน้ตบุ๊ก", "ลง OS, VPN, Git, IDE สำหรับตำแหน่ง " + req.PositionTitle, -2),
            ("ADMIN", "จัดทำบัตรพนักงานและสิทธิ์เข้าอาคาร", "ออกบัตรประจำตัวและเปิดสิทธิ์สแกนเข้าชั้น", -2),
            ("ADMIN", "จัดเตรียมโต๊ะทำงานและอุปกรณ์สำนักงาน", "เตรียมโต๊ะทำงาน จอเสริม และ Welcome Kit", -1),
            ("HR", "ตรวจเอกสาร 8 รายการและขึ้นทะเบียนประกันสังคม", "ตรวจสอบเอกสารครบถ้วนก่อนวันเริ่มงาน", -5),
            ("BUDDY", "ส่งข้อความต้อนรับและนัดหมายวันแรก", "ทักทายน้องใหม่ช่วง D-7 และพาเดินแนะนำทีมวันแรก", -7)
        };

        foreach (var (team, title, desc, dueOffset) in taskDefs)
        {
            newCase.ReadinessTasks.Add(new ReadinessTask
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                OwnerTeam = team,
                Title = title,
                Description = desc,
                DueDayOffset = dueOffset,
                Status = "NOT_STARTED"
            });
        }

        // 3. Auto-seed Orientation Progress from master OrientationModules
        var modules = await db.OrientationModules.OrderBy(m => m.SortOrder).ToListAsync();
        foreach (var module in modules)
        {
            newCase.OrientationProgresses.Add(new OrientationProgress
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                ModuleId = module.Id,
                Status = "NOT_STARTED"
            });
        }

        // 4. Auto-seed 5 Benefits with clear Effective Dates
        var firstMonthEnd = new DateOnly(req.StartDate.Year, req.StartDate.Month, DateTime.DaysInMonth(req.StartDate.Year, req.StartDate.Month));
        var postProbationDate = probationEndDate.AddDays(1);

        newCase.Benefits.AddRange([
            new EmployeeBenefit
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                BenefitCode = "FIRST_SALARY",
                TitleTh = "เงินเดือนรอบแรก",
                Description = "โอนเข้าบัญชีธนาคารทุกวันทำการสุดท้ายของเดือน",
                EffectiveDate = firstMonthEnd,
                Status = "UPCOMING"
            },
            new EmployeeBenefit
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                BenefitCode = "SOCIAL_SECURITY",
                TitleTh = "ประกันสังคม",
                Description = "ขึ้นทะเบียนตั้งแต่วันเริ่มงานวันแรกตามกฎหมาย",
                EffectiveDate = req.StartDate,
                Status = "UPCOMING"
            },
            new EmployeeBenefit
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                BenefitCode = "GROUP_INSURANCE",
                TitleTh = "ประกันสุขภาพกลุ่ม (OPD / IPD)",
                Description = "คุ้มครองค่ารักษาพยาบาลผู้ป่วยนอกและผู้ป่วยในทันทีเมื่อผ่านทดลองงาน",
                EffectiveDate = postProbationDate,
                Status = "UPCOMING"
            },
            new EmployeeBenefit
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                BenefitCode = "PROVIDENT_FUND",
                TitleTh = "กองทุนสำรองเลี้ยงชีพ (PVD)",
                Description = "สมัครเข้าร่วมกองทุนพร้อมเงินสมทบจากบริษัทหลังผ่านทดลองงาน",
                EffectiveDate = postProbationDate,
                Status = "UPCOMING"
            },
            new EmployeeBenefit
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                BenefitCode = "ANNUAL_LEAVE",
                TitleTh = "สิทธิ์ลาพักร้อนประจำปี",
                Description = "เริ่มใช้สิทธิ์ลาพักร้อนได้ตามสัดส่วนเมื่อผ่านทดลองงาน",
                EffectiveDate = postProbationDate,
                Status = "UPCOMING"
            }
        ]);

        // 5. Initial notification for HR
        newCase.Notifications.Add(new OnboardingNotification
        {
            Id = Guid.NewGuid(),
            CaseId = caseId,
            TargetRole = "HR",
            Type = "MANPOWER_NEW_HIRE",
            Title = $"รับตัวพนักงานใหม่จาก Manpower: {req.FirstNameTh} {req.LastNameTh}",
            Message = $"ตำแหน่ง {req.PositionTitle} ({req.DepartmentName}) วันเริ่มงาน {req.StartDate:yyyy-MM-dd} พร้อมส่งลิงก์เชิญ D-14 แล้ว",
            IsRead = false,
            CreatedAt = DateTimeOffset.UtcNow
        });

        db.OnboardingCases.Add(newCase);

        // Update mock manpower headcount status if matching request exists
        var headcount = await db.MockManpowerHeadcounts
            .FirstOrDefaultAsync(h => h.ManpowerRequestNo == req.ManpowerRequestNo);
        if (headcount is not null && headcount.Status == "VACANT")
        {
            headcount.Status = "IN_ONBOARDING";
            headcount.UpdatedAt = DateTimeOffset.UtcNow;
        }

        await db.SaveChangesAsync();

        return new ManpowerNewHireResponse(
            CaseId: newCase.Id,
            InviteToken: newCase.InviteToken,
            InviteUrl: $"/invite/{newCase.InviteToken}",
            CurrentStage: newCase.CurrentStage
        );
    }

    public static string MapDayOffsetToStage(int dayOffset, string overallStatus)
    {
        if (overallStatus == "PASSED_PROBATION") return "COMPLETED";
        return dayOffset switch
        {
            <= -10 => "D14_DOCS",
            <= -1 => "D7_PREBOARD",
            <= 3 => "DAY1_ARRIVAL",
            <= 90 => "MONTH1_LEARN",
            _ => "DAY119_EVAL"
        };
    }

    public async Task<OnboardingCase?> TimeTravelAsync(Guid caseId, int dayOffset)
    {
        var entity = await db.OnboardingCases
            .Include(c => c.Benefits)
            .FirstOrDefaultAsync(c => c.Id == caseId);

        if (entity is null) return null;

        entity.SimulatedDayOffset = dayOffset;
        entity.CurrentStage = MapDayOffsetToStage(dayOffset, entity.OverallStatus);
        entity.UpdatedAt = DateTimeOffset.UtcNow;

        // Recompute benefit statuses relative to simulated date
        var simulatedDate = entity.StartDate.AddDays(dayOffset >= 1 ? dayOffset - 1 : dayOffset);
        foreach (var b in entity.Benefits)
        {
            b.Status = simulatedDate >= b.EffectiveDate ? "ACTIVE" : "UPCOMING";
        }

        // Trigger helpful stage notifications for Demo storytelling
        if (dayOffset == -7)
        {
            db.OnboardingNotifications.Add(new OnboardingNotification
            {
                Id = Guid.NewGuid(),
                CaseId = entity.Id,
                TargetRole = "NEW_HIRE",
                Type = "INFO",
                Title = "อีก 7 วันจะถึงวันเริ่มงานแล้ว!",
                Message = $"พี่บีม (Buddy) และทีม {entity.DepartmentName} รอต้อนรับคุณอยู่ ดูตารางวันแรกได้เลย",
                CreatedAt = DateTimeOffset.UtcNow
            });
        }
        else if (dayOffset >= 112 && entity.OverallStatus == "IN_PROGRESS")
        {
            var alreadyReminded = await db.OnboardingNotifications.AnyAsync(n =>
                n.CaseId == entity.Id && n.Type == "EVAL_REMINDER");
            if (!alreadyReminded)
            {
                db.OnboardingNotifications.Add(new OnboardingNotification
                {
                    Id = Guid.NewGuid(),
                    CaseId = entity.Id,
                    TargetRole = "SUPERVISOR",
                    Type = "EVAL_REMINDER",
                    Title = $"ครบกำหนดประเมินทดลองงานในอีก {Math.Max(0, 119 - dayOffset)} วัน",
                    Message = $"กรุณาประเมินผลทดลองงานของ {entity.FirstNameTh} {entity.LastNameTh} ({entity.PositionTitle})",
                    CreatedAt = DateTimeOffset.UtcNow
                });
            }
        }

        await db.SaveChangesAsync();
        return entity;
    }
}

internal static class CollectionExtensions
{
    public static void AddRange<T>(this ICollection<T> collection, IEnumerable<T> items)
    {
        foreach (var item in items) collection.Add(item);
    }
}
