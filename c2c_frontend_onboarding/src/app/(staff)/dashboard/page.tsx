"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, Button, Card, CardContent, Chip, Grid, LinearProgress, Stack, Typography } from "@mui/material";
import Warning from "@mui/icons-material/WarningAmberRounded";
import Overdue from "@mui/icons-material/EventBusyOutlined";
import Sentiment from "@mui/icons-material/SentimentDissatisfied";
import { get, post } from "@/lib/api";
import type { DashboardSummary } from "@/lib/types";
import { caseStatusLabel, moodEmoji, roleLabel, stopLabel, surveyLabel, thDate } from "@/lib/format";
import { ErrorState, LoadingState, PageHeader, EmptyState, MoreSection, Section } from "@/components/States";
import { Day1Chip, RoleChip, SiteChip } from "@/components/Chips";
import { useToast } from "@/components/Toast";
import { brand } from "@/theme";

function Kpi({ label, value, hint, tone = "default", href }: { label: string; value: number | string; hint?: string; tone?: "default" | "warn" | "bad" | "good"; href?: string }) {
  const color = tone === "bad" ? "error.main" : tone === "warn" ? "warning.main" : tone === "good" ? "success.main" : "secondary.main";
  const body = (
    <Card sx={{ height: "100%", transition: ".2s", "&:hover": href ? { borderColor: "primary.main" } : {} }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        <Typography sx={{ fontSize: 36, fontWeight: 700, color, fontFamily: "var(--font-sans)", lineHeight: 1.2, mt: .5 }}>{value}</Typography>
        {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

/** Simple SVG line of average mood (1–5) across the five journey stops. */
function MoodLine({ points }: { points: DashboardSummary["moodByStop"] }) {
  const W = 520, H = 170, pad = 44;
  const xs = points.map((_, i) => pad + i * ((W - pad * 2) / Math.max(1, points.length - 1)));
  const y = (v: number) => H - pad - ((v - 1) / 4) * (H - pad * 2);
  const valid = points.map((p, i) => p.averageMood != null ? `${xs[i]},${y(p.averageMood)}` : null).filter(Boolean);
  return (
    <Box component="svg" viewBox={`0 0 ${W} ${H + 24}`} sx={{ width: "100%", height: "auto" }} role="img" aria-label="กราฟความรู้สึกน้องใหม่ตามจุดแวะ">
      {[1, 2, 3, 4, 5].map(v => <line key={v} x1={pad} x2={W - pad} y1={y(v)} y2={y(v)} stroke={brand.line} strokeDasharray={v === 3 ? "4 4" : undefined} />)}
      <polyline fill="none" stroke={brand.gold} strokeWidth={3} points={valid.join(" ")} strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={p.stop}>
          {p.averageMood != null && <><circle cx={xs[i]} cy={y(p.averageMood)} r={6} fill="#fff" stroke={p.averageMood < 3 ? "#C0453A" : brand.goldDark} strokeWidth={3} />
            <text x={xs[i]} y={y(p.averageMood) - 12} textAnchor="middle" fontSize={13} fill={brand.ink}>{moodEmoji[Math.round(p.averageMood)]} {p.averageMood.toFixed(1)}</text></>}
          <text x={xs[i]} y={H + 4} textAnchor="middle" fontSize={12} fill={brand.muted}>{stopLabel[p.stop]}</text>
          <text x={xs[i]} y={H + 20} textAnchor="middle" fontSize={11} fill={brand.muted}>{p.responses} คำตอบ</text>
        </g>
      ))}
    </Box>
  );
}

/** One thing HR should act on: what happened, to whom, and the button that moves it forward. */
function ActionRow({ icon, title, detail, actions }: { icon: React.ReactNode; title: React.ReactNode; detail: React.ReactNode; actions: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center", px: 2, py: 1.5, borderRadius: 3, border: `1px solid ${brand.line}` }}>
      {icon}
      <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{title}</Typography>
        <Typography variant="body2" color="text.secondary">{detail}</Typography>
      </Box>
      <Stack direction="row" spacing={1}>{actions}</Stack>
    </Box>
  );
}

const FIRST = 5;

export default function DashboardPage() {
  const [showAll, setShowAll] = useState(false);
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["dashboard"], queryFn: () => get<DashboardSummary>("/dashboard/summary"), refetchInterval: 30_000 });
  const ack = useMutation({
    mutationFn: (id: string) => post(`/surveys/${id}/acknowledge`),
    onSuccess: () => { toast("รับทราบแล้ว"); qc.invalidateQueries({ queryKey: ["dashboard"] }); },
    onError: e => toast(e.message, "error"),
  });

  if (q.isLoading) return <><PageHeader title="ภาพรวม" /><LoadingState rows={5} height={90} /></>;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;
  const active = (d.countsByStatus.PREBOARDING ?? 0) + (d.countsByStatus.IN_PROGRESS ?? 0);

  const openCase = (id: string) => <Button size="small" variant="outlined" component={Link} href={`/cases/${id}`}>เปิดเคส</Button>;
  const actions = [
    ...d.surveyAlerts.map(s => (
      <ActionRow key={`s-${s.surveyId}`} icon={<Sentiment color="error" />} title={`${s.caseName} ต้องการคนรับฟัง`}
        detail={<>{moodEmoji[s.moodScore]} {surveyLabel[s.kind]} · {stopLabel[s.stop]}{s.comment ? ` · “${s.comment}”` : ""}</>}
        actions={<><Button size="small" variant="contained" onClick={() => ack.mutate(s.surveyId)} disabled={ack.isPending}>รับเรื่อง</Button>{openCase(s.caseId)}</>} />
    )),
    ...d.alerts.map((a, i) => (
      <ActionRow key={`a-${i}`} icon={<Warning color="warning" />} title={a.caseName} detail={a.message} actions={openCase(a.caseId)} />
    )),
    ...d.overdueByTeam.flatMap(t => t.items.map(i => ({ ...i, team: t.team }))).sort((a, b) => b.daysOverdue - a.daysOverdue).map(i => (
      <ActionRow key={`t-${i.taskId}`} icon={<Overdue color="error" />} title={i.title} detail={<>{i.caseName} · {roleLabel[i.team]} · เลย {i.daysOverdue} วัน</>} actions={openCase(i.caseId)} />
    )),
  ];

  return (
    <>
      <PageHeader title="ภาพรวม" subtitle="ดูว่ามีอะไรต้องจัดการ และใครกำลังจะเริ่มงาน"
        actions={<Button component={Link} href="/cases" variant="contained">ดูพนักงานใหม่ทั้งหมด</Button>} />

      <Stack spacing={3}>
        <Grid container spacing={{ xs: 2, md: 3 }}>
          <Grid size={{ xs: 6, md: 3 }}><Kpi label="กำลัง Onboard" value={active} hint={`${caseStatusLabel.PREBOARDING} ${d.countsByStatus.PREBOARDING ?? 0} · ${caseStatusLabel.IN_PROGRESS} ${d.countsByStatus.IN_PROGRESS ?? 0}`} href="/cases" /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><Kpi label="งานเลยกำหนด" value={d.overdueTasks} tone={d.overdueTasks ? "bad" : "good"} hint="รวมทุกทีม" /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><Kpi label="Day-1 ยังไม่พร้อม" value={d.day1NotReady} tone={d.day1NotReady ? "warn" : "good"} hint="งานสำคัญวันแรกยังไม่ครบ" /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><Kpi label="เสร็จสิ้นแล้ว" value={d.countsByStatus.COMPLETED ?? 0} tone="good" hint={`ยกเลิก ${d.countsByStatus.CANCELLED ?? 0}`} /></Grid>
        </Grid>

        <Section title="ต้องจัดการตอนนี้" hint={actions.length ? `${actions.length} รายการ` : undefined}>
          {actions.length === 0 ? <Typography color="success.main">ไม่มีเรื่องค้าง ทุกอย่างเป็นไปตามกำหนด</Typography> : (
            <Stack spacing={1.5}>
              {showAll ? actions : actions.slice(0, FIRST)}
              {actions.length > FIRST && <Button onClick={() => setShowAll(v => !v)} sx={{ alignSelf: "center" }}>{showAll ? "แสดงน้อยลง" : `ดูอีก ${actions.length - FIRST} รายการ`}</Button>}
            </Stack>
          )}
        </Section>

        <Section title="ใกล้เริ่มงาน" hint="กดที่ชื่อเพื่อดูความคืบหน้าและรายการงาน">
          {d.startingSoon.length === 0 ? <EmptyState title="ยังไม่มีพนักงานใหม่ที่ใกล้เริ่มงาน" hint="เมื่อ Manpower ยืนยันการจ้าง เคสจะปรากฏที่นี่อัตโนมัติ" /> : (
            <Stack spacing={1.5}>
              {d.startingSoon.map(c => (
                <Box key={c.id} component={Link} href={`/cases/${c.id}`} sx={{ px: 2, py: 1.5, borderRadius: 3, border: `1px solid ${brand.line}`, display: "flex", flexWrap: "wrap", columnGap: 3, rowGap: 1.5, alignItems: "center", "&:hover": { bgcolor: brand.goldMist, borderColor: brand.gold } }}>
                  <Box sx={{ width: 88, flexShrink: 0 }}>
                    <Typography sx={{ fontSize: 18, fontWeight: 700, color: c.daysToStart <= 2 ? "error.main" : "secondary.main" }}>{c.daysToStart > 0 ? `อีก ${c.daysToStart} วัน` : c.daysToStart === 0 ? "วันนี้" : `วันที่ ${-c.daysToStart + 1}`}</Typography>
                    <Typography variant="caption" color="text.secondary">{thDate(c.startDate)}</Typography>
                  </Box>
                  <Box sx={{ flex: "1 1 160px", minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, color: "text.primary" }} noWrap>{c.fullNameTh}</Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>{c.positionName} · {c.departmentName ?? c.departmentCode}</Typography>
                  </Box>
                  <Box sx={{ width: 140 }}>
                    <Typography variant="caption" color="text.secondary">คืบหน้า {c.progressPercent}%</Typography>
                    <LinearProgress variant="determinate" value={c.progressPercent} sx={{ height: 6 }} />
                  </Box>
                  <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", width: { md: 300 }, justifyContent: { md: "flex-end" } }}>
                    <Day1Chip ready={c.day1Ready} />
                    <SiteChip ready={c.siteReady} />
                    {c.overdueTasks > 0 && <Chip size="small" color="error" label={`เลยกำหนด ${c.overdueTasks}`} />}
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </Section>

        <MoreSection title="สถิติเพิ่มเติม" hint="ความรู้สึกของน้องใหม่ งานค้าง และความเร็วของแต่ละทีม">
          <Grid container spacing={4}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Typography variant="subtitle1">ความรู้สึกน้องใหม่ตลอดเส้นทาง</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>คะแนนเฉลี่ย 1–5 · จุดที่ต่ำกว่า 3 ควรเข้าไปดูแล</Typography>
              <MoodLine points={d.moodByStop} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <Typography variant="subtitle1">งานค้างและความเร็วของแต่ละทีม</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>เวลาปิดงานเฉลี่ยนับตั้งแต่ทีมได้รับงาน</Typography>
              <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontSize: 14, "& th": { fontWeight: 500, color: "text.secondary", textAlign: "right", pb: 1 }, "& td": { textAlign: "right", py: 1, borderTop: `1px solid ${brand.line}` }, "& th:first-of-type, & td:first-of-type": { textAlign: "left" } }}>
                <thead><tr><th>ทีม</th><th>งานค้าง</th><th>เลยกำหนด</th><th>ปิดงานเฉลี่ย</th></tr></thead>
                <tbody>
                  {[...new Set([...d.overdueByTeam.map(t => t.team), ...d.teamSpeed.map(t => t.team)])].map(team => {
                    const o = d.overdueByTeam.find(t => t.team === team), v = d.teamSpeed.find(t => t.team === team);
                    return (
                      <tr key={team}>
                        <td><RoleChip role={team} small /></td><td>{o?.open ?? 0}</td>
                        <Box component="td" sx={{ color: o?.overdue ? "error.main" : undefined, fontWeight: o?.overdue ? 600 : 400 }}>{o?.overdue ?? 0}</Box>
                        <td>{v?.averageDaysToClose != null ? `${v.averageDaysToClose.toFixed(1)} วัน (${v.closed} งาน)` : "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </Box>
            </Grid>
          </Grid>
        </MoreSection>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 3 }}>อัปเดตล่าสุด {new Date(q.dataUpdatedAt).toLocaleTimeString("th-TH")} · รีเฟรชเองทุก 30 วินาที</Typography>
    </>
  );
}
