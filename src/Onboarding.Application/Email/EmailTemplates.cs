using System.Globalization;
using System.Net;
using System.Text;

namespace Onboarding.Application.Email;

public record EmailContent(string Subject, string Html);

public record EmailTaskLine(string Title, string CaseName, DateOnly DueDate, bool Overdue);

/// <summary>HTML emails in Supalai's gold/ivory identity. Table layout + inline styles for mail clients.</summary>
public static class EmailTemplates
{
    private const string Gold = "#C3893F";
    private const string GoldDark = "#8A5F28";
    private const string Ink = "#2B2118";
    private static readonly CultureInfo Th = CultureInfo.GetCultureInfo("th-TH");

    public static string ThaiDate(DateOnly d) => d.ToDateTime(TimeOnly.MinValue).ToString("d MMMM yyyy", Th);
    private static string E(string? s) => WebUtility.HtmlEncode(s ?? string.Empty);

    private static string Layout(string preheader, string title, string body, string? ctaText = null, string? ctaUrl = null)
    {
        var cta = ctaUrl is null ? string.Empty : $"""
            <tr><td style="padding:8px 32px 28px">
              <a href="{E(ctaUrl)}" style="display:inline-block;background:{Gold};color:#fff;text-decoration:none;font-weight:600;padding:12px 28px;border-radius:999px;font-size:15px">{E(ctaText)}</a>
            </td></tr>
            """;
        return $"""
            <!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
            <body style="margin:0;background:#F6F1E9;font-family:'Noto Sans Thai','IBM Plex Sans Thai',Tahoma,Arial,sans-serif;color:{Ink}">
            <span style="display:none;max-height:0;overflow:hidden">{E(preheader)}</span>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F6F1E9;padding:24px 12px"><tr><td align="center">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 2px 12px rgba(43,33,24,.08)">
                <tr><td style="background:{Gold};padding:22px 32px">
                  <span style="font-family:'Cinzel','Playfair Display',Georgia,serif;font-size:26px;letter-spacing:4px;color:#fff">SUPALAI</span>
                  <span style="float:right;color:#FBEFD9;font-size:12px;letter-spacing:2px;padding-top:10px">C2C ONBOARDING</span>
                </td></tr>
                <tr><td style="padding:28px 32px 8px"><h1 style="margin:0 0 12px;font-family:'Noto Serif Thai',Georgia,serif;font-size:22px;color:{GoldDark}">{E(title)}</h1>{body}</td></tr>
                {cta}
                <tr><td style="padding:18px 32px;background:#FBF7F0;color:#8C7B68;font-size:12px;line-height:1.6">
                  อีเมลนี้ส่งอัตโนมัติจากระบบ C2C Onboarding · บริษัท ศุภาลัย จำกัด (มหาชน)<br>หากมีคำถาม ติดต่อฝ่ายทรัพยากรบุคคล
                </td></tr>
              </table>
            </td></tr></table></body></html>
            """;
    }

    private static string P(string html) => $"<p style=\"margin:0 0 14px;font-size:15px;line-height:1.7\">{html}</p>";

    private static string InfoTable(params (string Label, string? Value)[] rows)
    {
        var sb = new StringBuilder("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;margin:6px 0 18px;border:1px solid #EFE4D3;border-radius:12px\">");
        foreach (var (label, value) in rows.Where(r => !string.IsNullOrWhiteSpace(r.Value)))
            sb.Append($"<tr><td style=\"padding:10px 14px;color:#8C7B68;font-size:13px;width:38%\">{E(label)}</td><td style=\"padding:10px 14px;font-size:14px;font-weight:600\">{E(value)}</td></tr>");
        return sb.Append("</table>").ToString();
    }

    private static string TaskList(IEnumerable<EmailTaskLine> tasks)
    {
        var sb = new StringBuilder("<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" style=\"width:100%;margin:4px 0 18px\">");
        foreach (var t in tasks)
        {
            var badge = t.Overdue
                ? "<span style=\"background:#FDECEA;color:#B3261E;border-radius:999px;padding:2px 10px;font-size:12px\">เลยกำหนด</span>"
                : $"<span style=\"background:#FBEFD9;color:{GoldDark};border-radius:999px;padding:2px 10px;font-size:12px\">{E(ThaiDate(t.DueDate))}</span>";
            sb.Append($"<tr><td style=\"padding:10px 0;border-bottom:1px solid #F1E8DA;font-size:14px\"><b>{E(t.Title)}</b><br><span style=\"color:#8C7B68;font-size:13px\">{E(t.CaseName)}</span></td><td align=\"right\" style=\"border-bottom:1px solid #F1E8DA\">{badge}</td></tr>");
        }
        return sb.Append("</table>").ToString();
    }

    public static EmailContent Welcome(string name, string position, string? department, DateOnly startDate, string? time, string? location, string magicLinkUrl, int linkMinutes) => new(
        $"ยินดีต้อนรับสู่ศุภาลัย คุณ{name} — ข้อมูลก่อนเริ่มงาน",
        Layout("เตรียมตัวก่อนวันแรก กรอกข้อมูลและดูว่าทีมเตรียมอะไรให้คุณแล้วบ้าง",
            $"ยินดีต้อนรับ คุณ{name} 🎉",
            P($"ขอแสดงความยินดีที่ได้ร่วมงานกับ <b>ศุภาลัย</b> ทีมของเรากำลังเตรียมทุกอย่างให้พร้อมสำหรับวันแรกของคุณ")
            + InfoTable(("ตำแหน่ง", position), ("หน่วยงาน", department), ("วันเริ่มงาน", ThaiDate(startDate)), ("เวลา", time), ("สถานที่", location))
            + P("กดปุ่มด้านล่างเพื่อเข้าพอร์ทัลพนักงานใหม่ กรอกข้อมูลที่ยังขาด อัปโหลดเอกสาร และติดตามว่าทีม IT ธุรการ และหัวหน้างานเตรียมอะไรให้คุณแล้วบ้าง")
            + P($"<span style=\"color:#8C7B68;font-size:13px\">ลิงก์ใช้ได้ครั้งเดียวภายใน {linkMinutes} นาที หากหมดอายุ ขอลิงก์ใหม่ได้ที่หน้าเข้าสู่ระบบด้วยอีเมลนี้</span>"),
            "เข้าสู่พอร์ทัลพนักงานใหม่", magicLinkUrl));

    public static EmailContent MagicLink(string name, string url, int minutes) => new(
        "ลิงก์เข้าสู่พอร์ทัลพนักงานใหม่ ศุภาลัย",
        Layout("ลิงก์เข้าสู่ระบบของคุณ", $"สวัสดี คุณ{name}",
            P("กดปุ่มด้านล่างเพื่อเข้าสู่พอร์ทัลพนักงานใหม่")
            + P($"<span style=\"color:#8C7B68;font-size:13px\">ลิงก์ใช้ได้ครั้งเดียว และหมดอายุใน {minutes} นาที ถ้าคุณไม่ได้ขอลิงก์นี้ ไม่ต้องทำอะไร</span>"),
            "เข้าสู่ระบบ", url));

    public static EmailContent SupervisorNewHire(string supervisorName, string hireName, string position, DateOnly startDate, IEnumerable<EmailTaskLine> tasks, string url) => new(
        $"ลูกทีมใหม่: {hireName} เริ่มงาน {ThaiDate(startDate)}",
        Layout("มีลูกทีมใหม่และงานที่คุณต้องเตรียม", $"คุณ{supervisorName} มีลูกทีมใหม่",
            P($"<b>{E(hireName)}</b> ตำแหน่ง {E(position)} จะเริ่มงานวันที่ <b>{E(ThaiDate(startDate))}</b>")
            + P("งานที่คุณต้องทำ:") + TaskList(tasks)
            + P("อย่าลืมเลือกบัดดี้และวางแผนสัปดาห์แรก เพื่อให้น้องใหม่มีคนดูแลตั้งแต่วันแรก"),
            "เปิดรายละเอียด", url));

    public static EmailContent TasksAssigned(string recipientName, string hireName, DateOnly startDate, IEnumerable<EmailTaskLine> tasks, string url) => new(
        $"งานใหม่สำหรับพนักงานใหม่ {hireName}",
        Layout("คุณได้รับงานเตรียมรับพนักงานใหม่", $"คุณ{recipientName} ได้รับงานใหม่",
            P($"เตรียมรับ <b>{E(hireName)}</b> ที่จะเริ่มงาน {E(ThaiDate(startDate))}") + TaskList(tasks),
            "ไปที่งานของฉัน", url));

    public static EmailContent DailyDigest(string recipientName, IReadOnlyCollection<EmailTaskLine> tasks, string url) => new(
        $"สรุปงาน onboarding วันนี้: {tasks.Count} งานที่ต้องดู",
        Layout("งานที่ใกล้ครบกำหนดหรือเลยกำหนด", $"สวัสดีตอนเช้า คุณ{recipientName}",
            P("งานที่ครบกำหนดภายใน 2 วัน หรือเลยกำหนดแล้ว:") + TaskList(tasks),
            "ไปที่งานของฉัน", url));

    public static EmailContent HrOverdue(IEnumerable<(string CaseName, IReadOnlyCollection<EmailTaskLine> Tasks)> cases, string url)
    {
        var body = new StringBuilder(P("งานต่อไปนี้เลยกำหนดเกิน 3 วัน แยกตามพนักงานใหม่:"));
        foreach (var (caseName, tasks) in cases)
            body.Append($"<h3 style=\"margin:14px 0 4px;font-size:15px;color:{GoldDark}\">{E(caseName)}</h3>").Append(TaskList(tasks));
        return new("งานเลยกำหนดเกิน 3 วัน", Layout("งานค้างที่ต้องติดตาม", "งานค้างที่ต้องติดตาม", body.ToString(), "เปิด Dashboard", url));
    }

    public static EmailContent StartDateChanged(string recipientName, string hireName, DateOnly oldDate, DateOnly newDate, string url) => new(
        $"วันเริ่มงานของ {hireName} เปลี่ยนเป็น {ThaiDate(newDate)}",
        Layout("วันเริ่มงานเปลี่ยน", $"เรียน คุณ{recipientName}",
            P($"วันเริ่มงานของ <b>{E(hireName)}</b> เปลี่ยนจาก <s>{E(ThaiDate(oldDate))}</s> เป็น <b>{E(ThaiDate(newDate))}</b>")
            + P("ระบบเลื่อนวันครบกำหนดของงานที่ยังไม่เสร็จให้อัตโนมัติแล้ว"),
            "ดูรายละเอียด", url));

    public static EmailContent CaseCancelled(string recipientName, string hireName) => new(
        $"ไม่ต้องเตรียมรับ {hireName} ต่อ",
        Layout("งานเตรียมรับพนักงานใหม่ถูกยกเลิก", $"เรียน คุณ{recipientName}",
            P($"การรับ <b>{E(hireName)}</b> ถูกยกเลิก งานที่ค้างของคุณสำหรับพนักงานคนนี้ถูกปิดแล้ว ไม่ต้องเตรียมต่อ")
            + P("ขอบคุณสำหรับความร่วมมือ")));

    public static EmailContent TaskUnblocked(string recipientName, string taskTitle, string hireName, DateOnly due, string url) => new(
        $"ทำต่อได้แล้ว: {taskTitle}",
        Layout("งานก่อนหน้าเสร็จแล้ว คุณเริ่มทำได้ทันที", $"คุณ{recipientName} เริ่มงานได้แล้ว",
            P($"งาน <b>{E(taskTitle)}</b> ของ {E(hireName)} ปลดล็อกแล้ว เพราะงานที่ต้องรอเสร็จครบ")
            + InfoTable(("ครบกำหนด", ThaiDate(due))),
            "ไปที่งานของฉัน", url));

    public static EmailContent Day1AtRisk(string recipientName, string hireName, DateOnly startDate, IEnumerable<EmailTaskLine> pending, string url) => new(
        $"⚠ {hireName} ยังไม่พร้อมสำหรับวันแรก ({ThaiDate(startDate)})",
        Layout("งานสำคัญก่อนวันแรกยังไม่ครบ", "ยังไม่พร้อมวันแรก",
            P($"<b>{E(hireName)}</b> จะเริ่มงานใน 2 วัน แต่งานสำคัญสำหรับวันแรกยังไม่เสร็จ:") + TaskList(pending),
            "ดูรายละเอียด", url));

    public static EmailContent Countdown(string name, int days, DateOnly startDate, IEnumerable<string> readyItems, string? buddyName, string url)
    {
        var ready = string.Join("", readyItems.Select(i => $"<li style=\"margin:4px 0\">✅ {E(i)}</li>"));
        return new($"อีก {days} วันเริ่มงานแล้ว คุณ{name}!",
            Layout("ทีมของเราเตรียมพร้อมรอคุณอยู่", $"อีก {days} วัน เจอกันนะ!",
                P($"วันที่ {E(ThaiDate(startDate))} คือวันแรกของคุณที่ศุภาลัย เราไม่ได้ลืมคุณ ทีมกำลังเตรียมทุกอย่างอยู่")
                + (ready.Length > 0 ? P("สิ่งที่เตรียมเสร็จแล้ว:") + $"<ul style=\"padding-left:18px;margin:0 0 14px\">{ready}</ul>" : string.Empty)
                + (buddyName is null ? string.Empty : P($"บัดดี้ของคุณคือ <b>{E(buddyName)}</b> จะคอยดูแลตั้งแต่วันแรก")),
                "ดูข้อมูลวันแรก", url));
    }

    public static EmailContent HrAlert(string title, string message, string url) => new(
        title, Layout(message, title, P(E(message)), "เปิด Dashboard", url));

    public static EmailContent BuddyAssigned(string buddyName, string hireName, DateOnly startDate, string url) => new(
        $"คุณได้รับเลือกเป็นบัดดี้ของ {hireName}",
        Layout("ช่วยดูแลน้องใหม่ในสัปดาห์แรก", $"คุณ{buddyName} เป็นบัดดี้แล้ว",
            P($"หัวหน้างานเลือกคุณเป็นบัดดี้ของ <b>{E(hireName)}</b> ซึ่งจะเริ่มงาน {E(ThaiDate(startDate))}")
            + P("ทักทายน้องก่อนวันเริ่มงาน และพาเดินแนะนำทีมในวันแรก ช่วยให้น้องไม่รู้สึกโดดเดี่ยว"),
            "ดูรายละเอียด", url));

    public static EmailContent ProbationReminder(string supervisorName, string hireName, DateOnly due, string url) => new(
        $"ใกล้ครบกำหนดประเมินทดลองงาน: {hireName}",
        Layout("ประเมิน 4 ด้านก่อนครบ 119 วัน", $"เรียน คุณ{supervisorName}",
            P($"<b>{E(hireName)}</b> จะครบกำหนดทดลองงานวันที่ <b>{E(ThaiDate(due))}</b>")
            + P("กรุณาประเมิน 4 ด้าน: ทำงานได้ตามเป้าหมาย · เรียนรู้ระบบงาน · ทำงานร่วมกับทีม · วินัยและการมาทำงาน"),
            "ประเมินผลทดลองงาน", url));
}
