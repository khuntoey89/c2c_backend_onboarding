using c2c_backend_onboarding.Entities;
using Microsoft.EntityFrameworkCore;

namespace c2c_backend_onboarding.Data;

public static class SeedData
{
    public static async Task EnsureSeededAsync(OnboardingDbContext db)
    {
        if (!await db.OrientationModules.AnyAsync())
        {
            db.OrientationModules.AddRange(
                new OrientationModule
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111101"),
                    Code = "ORI_CULTURE",
                    Title = "วัฒนธรรมและค่านิยมองค์กรศุภาลัย",
                    Summary = "ทำความรู้จักวิสัยทัศน์ พันธกิจ และวัฒนธรรมการทำงานร่วมกันในองค์กรแบบย่อยง่าย",
                    ContentMarkdown = "### ยินดีต้อนรับสู่ศุภาลัย\n- มุ่งเน้นคุณภาพ ความซื่อสัตย์ และนวัตกรรม\n- สื่อสารตรงไปตรงมาและช่วยเหลือกันในทีม",
                    DurationMinutes = 10,
                    SortOrder = 1
                },
                new OrientationModule
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111102"),
                    Code = "ORI_IT_TOOLS",
                    Title = "ระบบงานและเครื่องมือ IT ประจำวัน",
                    Summary = "คู่มือใช้งาน SSO (Authentik), อีเมลบริษัท, Git/Repo และช่องทางแจ้งซ่อม IT",
                    ContentMarkdown = "### เครื่องมือที่ต้องใช้ทุกวัน\n- Login ระบบภายในทั้งหมดด้วย **Authentik SSO**\n- แจ้งปัญหาอุปกรณ์/สิทธิ์เข้าถึงผ่าน IT Service Desk",
                    DurationMinutes = 15,
                    SortOrder = 2
                },
                new OrientationModule
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111103"),
                    Code = "ORI_POLICIES",
                    Title = "กฎระเบียบ เวลาทำงาน และการลางาน",
                    Summary = "เวลาเข้า-ออกงาน การลาป่วย ลากิจ ลาพักร้อน และการเบิกจ่ายพื้นฐาน",
                    ContentMarkdown = "### กฎระเบียบพื้นฐาน\n- เวลาทำงานปกติ 08:30 – 17:30 น.\n- ยื่นใบลาผ่านระบบ HR Online ล่วงหน้าตามประเภทการลา",
                    DurationMinutes = 10,
                    SortOrder = 3
                },
                new OrientationModule
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111104"),
                    Code = "ORI_SECURITY",
                    Title = "ความปลอดภัยข้อมูลและ PDPA",
                    Summary = "แนวทางรักษาความลับข้อมูลลูกค้าและซอร์สโค้ดของบริษัท",
                    ContentMarkdown = "### ความปลอดภัยข้อมูล\n- ห้ามแชร์รหัสผ่านหรือ API Key ในช่องทางสาธารณะ\n- ล็อกหน้าจอทุกครั้งเมื่อลุกจากโต๊ะ",
                    DurationMinutes = 10,
                    SortOrder = 4
                }
            );
        }

        if (!await db.MockManpowerHeadcounts.AnyAsync())
        {
            db.MockManpowerHeadcounts.Add(new MockManpowerHeadcount
            {
                Id = Guid.Parse("22222222-2222-2222-2222-222222222201"),
                DepartmentName = "ฝ่ายเทคโนโลยีสารสนเทศ",
                PositionTitle = "Frontend Developer",
                ManpowerRequestNo = "MP-2026-IT-001",
                QuotaTotal = 6,
                HeadcountFilled = 5,
                Status = "VACANT",
                UpdatedAt = DateTimeOffset.UtcNow
            });
        }

        await db.SaveChangesAsync();
    }
}
