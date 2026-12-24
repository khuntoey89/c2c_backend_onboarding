"use client";
import Link from "next/link";
import { Avatar, Box, Button, Card, CardContent, Chip, Grid, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import Place from "@mui/icons-material/PlaceOutlined";
import Checkroom from "@mui/icons-material/CheckroomOutlined";
import CheckCircle from "@mui/icons-material/CheckCircleOutline";
import Mail from "@mui/icons-material/MailOutline";
import Chat from "@mui/icons-material/ChatBubbleOutline";
import Folder from "@mui/icons-material/FolderOutlined";
import Groups from "@mui/icons-material/GroupsOutlined";
import ArrowForward from "@mui/icons-material/ArrowForwardRounded";
import Flight from "@mui/icons-material/FlightTakeoffRounded";
import { useHome } from "@/components/portal";
import { JourneyStepper } from "@/components/JourneyStepper";
import { ErrorState, LoadingState, MoreSection, Section } from "@/components/States";
import { probationLabel, thDate, thDateLong } from "@/lib/format";
import type { NewHireHome, Person } from "@/lib/types";
import { brand } from "@/theme";

const firstName = (h: NewHireHome) => h.nickname ?? h.fullNameTh.replace(/^(นางสาว|นาย|นาง)\s*/, "").split(" ")[0];

/** A quiet row that leads to the page holding the full detail. */
function LinkRow({ href, icon, title, detail }: { href: string; icon: React.ReactNode; title: string; detail: string }) {
  return (
    <Box component={Link} href={href} sx={{ display: "flex", alignItems: "center", gap: 2, px: 2, py: 1.5, borderRadius: 3, border: `1px solid ${brand.line}`, "& > svg": { color: brand.gold }, "&:hover": { borderColor: brand.gold, bgcolor: brand.goldMist } }}>
      {icon}
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontWeight: 500, color: "text.primary" }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{detail}</Typography>
      </Box>
      <ArrowForward fontSize="small" />
    </Box>
  );
}

function Countdown({ h }: { h: NewHireHome }) {
  const before = h.daysToStart > 0;
  return (
    <Card sx={{ overflow: "hidden" }}>
      <Box sx={{ p: 3, background: `linear-gradient(120deg, ${brand.goldDark} 0%, ${brand.gold} 55%, #D9AF74 100%)`, color: "#fff", display: "flex", alignItems: "center", gap: 3 }}>
        <Box sx={{ textAlign: "center", minWidth: 96 }}>
          <Typography sx={{ fontSize: 54, fontWeight: 600, lineHeight: 1, color: "#fff" }}>{before ? h.daysToStart : h.daysToStart === 0 ? "D-Day" : h.dayNumber}</Typography>
          <Typography sx={{ fontSize: 13, opacity: .9 }}>{before ? "วันก่อนเริ่มงาน" : h.daysToStart === 0 ? "วันแรกของคุณ" : "วันทำงานที่"}</Typography>
        </Box>
        <Box sx={{ flex: 1, borderLeft: "1px solid rgba(255,255,255,.35)", pl: 3 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", opacity: .9 }}><Flight fontSize="small" /><Typography variant="overline" sx={{ lineHeight: 1 }}>BOARDING PASS</Typography></Stack>
          <Typography sx={{ fontSize: 17, fontWeight: 500, mt: .5, color: "#fff" }}>{thDateLong(h.startDate)}</Typography>
          <Typography sx={{ fontSize: 14, opacity: .92 }}>{h.firstDayTime ? `เวลา ${h.firstDayTime} น.` : "HR จะแจ้งเวลาให้ทราบ"}</Typography>
        </Box>
      </Box>
      <CardContent sx={{ display: "grid", gap: 1.5 }}>
        <Stack direction="row" spacing={1.5}><Place sx={{ color: brand.gold }} /><Typography variant="body2">{h.firstDayLocation ?? "HR จะแจ้งสถานที่ให้ทราบ"}</Typography></Stack>
        {h.dressCode && <Stack direction="row" spacing={1.5}><Checkroom sx={{ color: brand.gold }} /><Typography variant="body2">{h.dressCode}</Typography></Stack>}
        {h.workLocationType === "SITE" && <Chip color={h.siteReadyAt ? "success" : "warning"} label={h.siteReadyAt ? "ผ่านด่านความปลอดภัย ลงไซต์ได้แล้ว" : "ก่อนลงไซต์: อบรม จป. และรับ PPE ให้ครบ"} sx={{ justifySelf: "start" }} />}
        {h.firstDayMapUrl && <Button variant="outlined" startIcon={<Place />} href={h.firstDayMapUrl} target="_blank" rel="noopener" sx={{ justifySelf: "start" }}>เปิดแผนที่</Button>}
      </CardContent>
    </Card>
  );
}

function PersonRow({ title, p, hint }: { title: string; p?: Person; hint: string }) {
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", py: 1 }}>
      <Avatar sx={{ bgcolor: brand.goldSoft, color: brand.goldDeep, width: 44, height: 44 }}>{p?.name ? (p.nickname ?? p.name)[0] : "?"}</Avatar>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary">{title}</Typography>
        {p?.name ? <>
          <Typography sx={{ fontWeight: 500, color: "text.primary" }} noWrap>{p.nickname ? `พี่${p.nickname} · ` : ""}{p.name}</Typography>
          {p.position && <Typography variant="caption" color="text.secondary" noWrap component="div">{p.position}</Typography>}
        </> : <Typography variant="body2" color="text.secondary">{hint}</Typography>}
      </Box>
      {p?.email && <Tooltip title="ส่งอีเมล"><IconButton href={`mailto:${p.email}`}><Mail fontSize="small" /></IconButton></Tooltip>}
    </Stack>
  );
}

export default function PortalHome() {
  const q = useHome();
  if (q.isLoading) return <LoadingState rows={4} height={120} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const h = q.data;
  const soon = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const todo = h.myTasks.filter(t => (t.status === "TODO" || t.status === "IN_PROGRESS") && t.dueDate <= soon);
  const pulse = h.pendingSurveys.find(s => s.startsWith("PULSE"));
  const longSurvey = h.pendingSurveys.find(s => s === "WEEK1" || s === "DAY30");
  const profileTask = h.myTasks.find(t => t.actionType === "PROFILE_FORM");
  const docs = profileTask?.attachments ?? [];
  const ready = h.preparedForYou.filter(x => x.status === "DONE").length;
  const linkFor = (a: string) => a === "PROFILE_FORM" ? "/portal/profile" : a === "ORIENTATION" ? "/portal/learn" : a === "SURVEY_WEEK1" ? "/portal/survey?kind=WEEK1" : a === "SURVEY_DAY30" ? "/portal/survey?kind=DAY30" : "/portal/checklist";

  return (
    <Stack spacing={3}>
      <JourneyStepper stops={h.journey} />

      <Stack direction={{ xs: "column", sm: "row" }} sx={{ justifyContent: "space-between", alignItems: { sm: "center" }, gap: 1 }}>
        <Box>
          <Typography sx={{ fontSize: { xs: 22, md: 26 }, fontWeight: 600, color: "text.primary" }}>ยินดีต้อนรับคุณ {firstName(h)}</Typography>
          <Typography variant="body2" color="text.secondary">{h.positionName}{h.departmentName ? ` · ${h.departmentName}` : ""}</Typography>
        </Box>
      </Stack>

      {(pulse || longSurvey) && (
        <Card sx={{ bgcolor: brand.goldMist, borderColor: "#E3C99F" }}><CardContent sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}>
          <Chat sx={{ color: brand.gold }} />
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography sx={{ fontWeight: 500, color: "text.primary" }}>{longSurvey ? (longSurvey === "WEEK1" ? "ครบ 1 สัปดาห์แล้ว เล่าให้เราฟังหน่อย" : "ครบ 30 วันแล้ว เป็นอย่างไรบ้าง") : "ตอนนี้รู้สึกอย่างไร?"}</Typography>
            <Typography variant="body2" color="text.secondary">ใช้เวลาไม่ถึง 1 นาที · ถ้ามีอะไรติดขัด HR และหัวหน้าจะช่วยดูแลทันที</Typography>
          </Box>
          <Button variant="contained" component={Link} href={`/portal/survey?kind=${longSurvey ?? "PULSE"}`} endIcon={<ArrowForward />}>ตอบแบบสอบถาม</Button>
        </CardContent></Card>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={3}>
            <Countdown h={h} />

            <Section title="สิ่งที่ต้องทำ" hint={todo.length ? "กดที่รายการเพื่อเริ่มทำ" : undefined} action={<Button component={Link} href="/portal/checklist" size="small" sx={{ color: brand.goldDark }}>ดูทั้งหมด</Button>}>
              {todo.length === 0 ? (
                <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", color: "success.main" }}><CheckCircle /><Typography variant="body2">ไม่มีงานค้างในตอนนี้ เยี่ยมมาก!</Typography></Stack>
              ) : (
                <Stack spacing={1.5}>
                  {todo.map(t => (
                    <Box key={t.id} component={Link} href={linkFor(t.actionType)} sx={{ display: "flex", alignItems: "center", gap: 2, px: 2, py: 1.5, borderRadius: 3, border: `1px solid ${t.isOverdue ? "#EBC3BD" : brand.line}`, bgcolor: t.isOverdue ? "#FDF4F3" : "#fff", transition: ".15s", "&:hover": { borderColor: brand.gold, bgcolor: brand.goldMist } }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 500, color: "text.primary" }}>{t.title}</Typography>
                        <Typography variant="body2" color={t.isOverdue ? "error" : "text.secondary"}>ภายใน {thDate(t.dueDate)}</Typography>
                      </Box>
                      <ArrowForward fontSize="small" sx={{ color: brand.gold }} />
                    </Box>
                  ))}
                </Stack>
              )}
            </Section>
          </Stack>
        </Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={3}>
            <Section title="คนที่จะดูแลคุณ">
              <PersonRow title="หัวหน้างาน" p={h.supervisor} hint="HR กำลังยืนยันข้อมูล" />
              <PersonRow title="บัดดี้ของคุณ" p={h.buddy} hint="หัวหน้ากำลังเลือกบัดดี้ให้คุณ" />
            </Section>
            <Stack spacing={1.5}>
              <LinkRow href="/portal/checklist" icon={<Groups />} title="ทีมกำลังเตรียมรับคุณ"
                detail={h.day1Ready ? "ทุกอย่างสำหรับวันแรกพร้อมแล้ว" : h.preparedForYou.length ? `พร้อมแล้ว ${ready} จาก ${h.preparedForYou.length} รายการ` : "กำลังเริ่มเตรียมการ"} />
              <LinkRow href="/portal/profile" icon={<Folder />} title="ข้อมูลและเอกสารของฉัน"
                detail={`${h.profile?.submittedAt ? "ส่งข้อมูลแล้ว" : "ยังไม่ได้ส่งข้อมูล"} · เอกสาร ${docs.length} ไฟล์`} />
            </Stack>
          </Stack>
        </Grid>
      </Grid>

      <MoreSection title="สวัสดิการ เริ่มใช้ได้เมื่อไร" hint={`ใช้ได้แล้ว ${h.benefits.filter(b => b.isActive).length} จาก ${h.benefits.length} รายการ`}>
              <Stack spacing={0}>
                {h.benefits.map((b, i) => (
                  <Box key={b.code} sx={{ display: "flex", gap: 2, pb: i === h.benefits.length - 1 ? 0 : 2, position: "relative" }}>
                    {i < h.benefits.length - 1 && <Box sx={{ position: "absolute", left: 6, top: 18, bottom: 0, width: 2, bgcolor: brand.line }} />}
                    <Box sx={{ width: 14, height: 14, mt: .6, borderRadius: "50%", bgcolor: b.isActive ? "success.main" : "#fff", border: `2px solid ${b.isActive ? "#3F8F63" : brand.gold}`, flexShrink: 0 }} />
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" sx={{ justifyContent: "space-between", gap: 1 }}>
                        <Typography sx={{ fontWeight: 500, color: "text.primary", fontSize: 14.5 }}>{b.title}</Typography>
                        <Typography variant="body2" sx={{ color: b.isActive ? "success.main" : brand.goldDark, fontWeight: 500, flexShrink: 0 }}>{b.isActive ? "ใช้ได้แล้ว" : thDate(b.effectiveDate)}</Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary">{b.description}</Typography>
                    </Box>
                  </Box>
                ))}
              </Stack>
      </MoreSection>

      {h.probationEndDate && (
        <MoreSection title="ทดลองงาน 119 วัน" hint={`ครบกำหนด ${thDate(h.probationEndDate)} · ${probationLabel[h.probationStatus]}`}>
          <Typography variant="body2">หัวหน้าจะประเมิน 4 ด้าน: ผลงานตามเป้าหมาย การเรียนรู้ระบบงาน การทำงานเป็นทีม วินัยและความรับผิดชอบ</Typography>
        </MoreSection>
      )}
    </Stack>
  );
}
