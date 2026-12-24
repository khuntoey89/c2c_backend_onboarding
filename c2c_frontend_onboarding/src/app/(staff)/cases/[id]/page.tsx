"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Alert, Box, Breadcrumbs, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
  Grid, LinearProgress, ListItemIcon, Menu, MenuItem, Rating, Stack, Switch, Tab, Tabs, TextField, Typography,
} from "@mui/material";
import Add from "@mui/icons-material/Add";
import Cancel from "@mui/icons-material/CancelOutlined";
import Handshake from "@mui/icons-material/Handshake";
import Edit from "@mui/icons-material/EditOutlined";
import Place from "@mui/icons-material/PlaceOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import Warning from "@mui/icons-material/WarningAmber";
import { get, patch, post, put } from "@/lib/api";
import type { AssigneeRole, CaseDetail, DirectoryEntry, TimelineEntry } from "@/lib/types";
import { employmentLabel, groupLabel, groupOrder, locationLabel, moodEmoji, probationLabel, roleLabel, stopLabel, surveyLabel, teamOptions, thDate, thDateLong, thDateTime } from "@/lib/format";
import { CaseStatusChip, Day1Chip, SiteChip } from "@/components/Chips";
import { ErrorState, LoadingState, EmptyState, MoreSection } from "@/components/States";
import { TaskItem } from "@/components/TaskItem";
import { PersonPicker } from "@/components/PersonPicker";
import { useToast } from "@/components/Toast";
import { useMe, isHr } from "@/lib/auth";
import { brand } from "@/theme";

function InfoRow({ label, value }: { label: string; value?: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", py: .75, gap: 2 }}>
      <Typography variant="body2" color="text.secondary" sx={{ width: { xs: 116, sm: 150 }, flexShrink: 0 }}>{label}</Typography>
      <Typography variant="body2" component="div" sx={{ fontWeight: 500, minWidth: 0, overflowWrap: "anywhere" }}>{value || "-"}</Typography>
    </Box>
  );
}

export default function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [tab, setTab] = useState(0);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<null | "cancel" | "task" | "buddy" | "edit" | "probation">(null);

  const q = useQuery({ queryKey: ["case", id], queryFn: () => get<CaseDetail>(`/cases/${id}`) });
  const timeline = useQuery({ queryKey: ["timeline", id], queryFn: () => get<TimelineEntry[]>(`/cases/${id}/timeline`), enabled: tab === 2 });
  const invalidate = () => { qc.invalidateQueries({ queryKey: ["case", id] }); qc.invalidateQueries({ queryKey: ["timeline", id] }); };

  const grouped = useMemo(() => {
    const g: Record<string, CaseDetail["tasks"]> = {};
    (q.data?.tasks ?? []).forEach(t => (g[t.group] ??= []).push(t));
    return groupOrder.filter(k => g[k]).map(k => ({ key: k, tasks: g[k] }));
  }, [q.data]);

  if (q.isLoading) return <LoadingState rows={6} height={80} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const c = q.data;
  const hr = isHr(me);
  const fullName = `${c.titleTh ?? ""}${c.firstNameTh} ${c.lastNameTh}`;
  const open = c.status !== "CANCELLED" && c.status !== "COMPLETED";
  const canEvaluate = c.permissions.canEvaluateProbation && c.probationStatus === "PENDING" && c.stop === "DAY119" && c.status !== "CANCELLED";
  // The one next step for this person and this case; everything else lives in the menu.
  const next = canEvaluate ? { label: "ประเมินผลทดลองงาน", go: "probation" as const }
    : open && c.permissions.canSetBuddy && !c.buddy ? { label: "เลือกบัดดี้", go: "buddy" as const } : null;
  const more = open ? [
    c.permissions.canSetBuddy && c.buddy && { label: "เปลี่ยนบัดดี้", icon: <Handshake fontSize="small" />, go: "buddy" as const },
    c.permissions.canEdit && { label: "แก้ไขข้อมูลวันแรก", icon: <Edit fontSize="small" />, go: "edit" as const },
    c.permissions.canAddTask && { label: "เพิ่มงาน", icon: <Add fontSize="small" />, go: "task" as const },
    c.permissions.canCancel && { label: "ยกเลิกเคส", icon: <Cancel fontSize="small" color="error" />, go: "cancel" as const },
  ].filter(x => !!x) : [];
  const countdown = c.daysToStart > 0 ? `อีก ${c.daysToStart} วัน` : c.daysToStart === 0 ? "วันนี้" : `วันทำงานที่ ${-c.daysToStart + 1}`;

  return (
    <>
      <Breadcrumbs sx={{ mb: 2 }}><Link href="/cases">พนักงานใหม่</Link><Typography color="text.primary">{c.firstNameTh} {c.lastNameTh}</Typography></Breadcrumbs>

      <Card sx={{ mb: 3 }}><CardContent>
        <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, justifyContent: "space-between", alignItems: "flex-start", gap: 2 }}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap" }}>
              <Typography variant="h5" component="h1" sx={{ color: "text.primary" }}>{fullName}</Typography>
              <CaseStatusChip status={c.status} />
            </Stack>
            <Typography color="text.secondary" sx={{ mt: .5 }}>{c.positionName} · {c.departmentName ?? c.departmentCode}</Typography>
            <Typography sx={{ mt: 1.5 }}>เริ่มงาน <b>{thDateLong(c.startDate)}</b> · {countdown}</Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
            {next && <Button variant="contained" onClick={() => setDialog(next.go)}>{next.label}</Button>}
            {more.length > 0 && <Button variant="outlined" startIcon={<MoreHoriz />} onClick={e => setMenu(e.currentTarget)} aria-haspopup="menu" aria-expanded={!!menu}>เพิ่มเติม</Button>}
          </Stack>
          <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
            {more.map(m => (
              <MenuItem key={m.go} onClick={() => { setMenu(null); setDialog(m.go); }} sx={{ py: 1.25, color: m.go === "cancel" ? "error.main" : undefined }}>
                <ListItemIcon>{m.icon}</ListItemIcon>{m.label}
              </MenuItem>
            ))}
          </Menu>
        </Box>
        <Box sx={{ mt: 3 }}>
          <Stack direction="row" sx={{ justifyContent: "space-between", mb: .75 }}><Typography variant="body2" color="text.secondary">ความคืบหน้า 30 วันแรก</Typography><Typography variant="body2" sx={{ fontWeight: 600 }}>{c.progressPercent}%</Typography></Stack>
          <LinearProgress variant="determinate" value={c.progressPercent} sx={{ height: 8 }} />
        </Box>
      </CardContent></Card>

      {c.supervisorMissing && <Alert severity="warning" icon={<Warning />} sx={{ mb: 3 }}>ไม่พบข้อมูลหัวหน้างานจาก Manpower — งานของหัวหน้าถูกส่งให้ HR ชั่วคราว</Alert>}
      {c.usedFallbackTemplate && <Alert severity="info" sx={{ mb: 3 }}>ไม่มีแม่แบบที่ตรงกับตำแหน่งนี้ ระบบใช้แม่แบบกลาง — HR ควรตรวจรายการงาน</Alert>}
      {c.status === "CANCELLED" && <Alert severity="error" sx={{ mb: 3 }}>เคสถูกยกเลิก: {c.cancelledReason ?? "-"}</Alert>}

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: `1px solid ${brand.line}` }} variant="scrollable" allowScrollButtonsMobile>
        <Tab label={`งาน (${c.tasks.filter(t => t.status === "DONE").length}/${c.tasks.filter(t => t.status !== "CANCELLED" && t.status !== "SKIPPED").length})`} />
        <Tab label="ข้อมูลพนักงาน" />
        <Tab label="ประวัติ" />
        <Tab label={`ความรู้สึกและผลประเมิน${c.surveys.some(s => s.isAlert && !s.acknowledgedAt) ? " •" : ""}`} />
      </Tabs>

      {tab === 0 && (
        <Stack spacing={3}>
          {grouped.length === 0 && <EmptyState title="ยังไม่มีงาน" />}
          {grouped.map(g => {
            const done = g.tasks.filter(t => t.status === "DONE").length;
            const rows = <Stack spacing={1.5}>{g.tasks.map(t => <TaskItem key={t.id} task={t} invalidate={invalidate} hrTools={hr} />)}</Stack>;
            if (g.tasks.every(t => ["DONE", "SKIPPED", "CANCELLED"].includes(t.status)))
              return <MoreSection key={g.key} title={groupLabel[g.key]} hint={`ไม่มีงานค้าง · เสร็จ ${done}/${g.tasks.length}`}>{rows}</MoreSection>;
            return (
              <Box key={g.key}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", mb: 1.5 }}>
                  <Typography variant="h6">{groupLabel[g.key]}</Typography>
                  <Typography variant="body2" color="text.secondary">เสร็จ {done}/{g.tasks.length}</Typography>
                </Stack>
                {rows}
              </Box>
            );
          })}
        </Stack>
      )}

      {tab === 1 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}><Card><CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>ข้อมูลจาก Manpower</Typography>
            <InfoRow label="รหัสพนักงาน" value={c.employeeId} />
            <InfoRow label="ชื่อภาษาอังกฤษ" value={[c.firstNameEn, c.lastNameEn].filter(Boolean).join(" ")} />
            <InfoRow label="อีเมล" value={c.email} />
            <InfoRow label="โทรศัพท์" value={c.phone} />
            <InfoRow label="ตำแหน่ง" value={`${c.positionName}${c.positionCode ? ` (${c.positionCode})` : ""}`} />
            <InfoRow label="หน่วยงาน" value={`${c.departmentName ?? ""} (${c.departmentCode})`} />
            <InfoRow label="การจ้าง" value={`${employmentLabel[c.employmentType]} · ${locationLabel[c.workLocationType]}`} />
            <InfoRow label="คำขออัตรากำลัง" value={c.manpowerRequestId} />
            <InfoRow label="วันที่จ้าง" value={thDate(c.hiredAt)} />
            <Divider sx={{ my: 1.5 }} />
            <InfoRow label="หัวหน้างาน" value={c.supervisor.name ? `${c.supervisor.name}${c.supervisor.position ? ` · ${c.supervisor.position}` : ""}` : "ไม่พบข้อมูล"} />
            <InfoRow label="บัดดี้" value={c.buddy?.name ? `${c.buddy.name}${c.buddy.nickname ? ` (${c.buddy.nickname})` : ""}` : "ยังไม่ได้เลือก"} />
          </CardContent></Card></Grid>
          <Grid size={{ xs: 12, md: 6 }}><Stack spacing={3}>
            <Card><CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>ความพร้อม</Typography>
              <InfoRow label="วันแรก" value={<Day1Chip ready={c.day1Ready} />} />
              {c.workLocationType === "SITE" && <InfoRow label="ลงไซต์" value={<SiteChip ready={!!c.siteReadyAt} />} />}
              <InfoRow label="ช่วงปัจจุบัน" value={stopLabel[c.stop]} />
              {c.employmentType !== "INTERN" && <InfoRow label="ทดลองงาน" value={`${probationLabel[c.probationStatus]}${c.probationEndDate ? ` · ครบ ${thDate(c.probationEndDate)}` : ""}`} />}
              {c.probationStatus === "PASSED" && <Chip size="small" color="success" label="อัตรากำลัง “เต็มจริง” แล้ว" />}
            </CardContent></Card>
            <Card><CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>วันแรกของการทำงาน</Typography>
              <InfoRow label="เวลา" value={c.firstDayTime} />
              <InfoRow label="สถานที่" value={c.firstDayLocation} />
              <InfoRow label="การแต่งกาย" value={c.dressCode} />
              {c.firstDayMapUrl && <Button startIcon={<Place />} href={c.firstDayMapUrl} target="_blank" rel="noopener">เปิดแผนที่</Button>}
              {c.note && <InfoRow label="หมายเหตุ HR" value={c.note} />}
            </CardContent></Card>
            <Card><CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>ข้อมูลที่พนักงานกรอก</Typography>
              {!c.profile ? <Typography color="text.secondary">ยังไม่ได้กรอก หรือคุณไม่มีสิทธิ์ดูข้อมูลส่วนนี้</Typography> : <>
                <InfoRow label="ชื่อเล่น" value={c.profile.nickname} />
                <InfoRow label="ที่อยู่" value={c.profile.address} />
                <InfoRow label="ผู้ติดต่อฉุกเฉิน" value={c.profile.emergencyContactName ? `${c.profile.emergencyContactName} (${c.profile.emergencyContactRelation ?? "-"}) ${c.profile.emergencyContactPhone ?? ""}` : undefined} />
                <InfoRow label="ไซซ์เสื้อ / รองเท้า" value={`${c.profile.shirtSize ?? "-"} / ${c.profile.shoeSize ?? "-"}`} />
                <InfoRow label="อาหาร" value={c.profile.dietaryNote} />
                <InfoRow label="ที่จอดรถ" value={c.profile.needsParking ? `ต้องการ (${c.profile.vehiclePlate ?? "-"})` : "ไม่ต้องการ"} />
                <InfoRow label="ยินยอม PDPA" value={thDateTime(c.profile.privacyAcceptedAt)} />
                <InfoRow label="ส่งข้อมูล" value={c.profile.submittedAt ? thDateTime(c.profile.submittedAt) : "บันทึกร่าง"} />
              </>}
            </CardContent></Card>
          </Stack></Grid>
        </Grid>
      )}

      {tab === 2 && (
        timeline.isLoading ? <LoadingState /> : timeline.error ? <ErrorState error={timeline.error} onRetry={() => timeline.refetch()} /> : (
          <Card><CardContent>
            {(timeline.data ?? []).length === 0 ? <EmptyState title="ยังไม่มีประวัติ" /> : (
              <Box sx={{ position: "relative", pl: 3, "&:before": { content: '""', position: "absolute", left: 7, top: 6, bottom: 6, width: 2, bgcolor: brand.line } }}>
                {timeline.data!.map((e, i) => (
                  <Box key={i} sx={{ position: "relative", pb: 2 }}>
                    <Box sx={{ position: "absolute", left: -22, top: 5, width: 12, height: 12, borderRadius: "50%", bgcolor: e.action === "CREATE" ? brand.gold : "#fff", border: `2px solid ${brand.gold}` }} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{e.summary}</Typography>
                    <Typography variant="caption" color="text.secondary">{thDateTime(e.at)}</Typography>
                  </Box>
                ))}
              </Box>
            )}
          </CardContent></Card>
        )
      )}

      {tab === 3 && (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}><Card><CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>เสียงจากน้องใหม่</Typography>
            {c.surveys.length === 0 ? <Typography color="text.secondary">ยังไม่มีคำตอบ</Typography> : (
              <Stack spacing={1}>{c.surveys.map(s => (
                <Box key={s.id} sx={{ p: 2, borderRadius: 3, bgcolor: s.isAlert ? "#FBEDEB" : brand.ivory }}>
                  <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                    <Typography sx={{ fontWeight: 600 }}>{moodEmoji[s.moodScore]} {surveyLabel[s.kind]} · {stopLabel[s.stop]}</Typography>
                    <Typography variant="caption">{thDateTime(s.createdAt)}</Typography>
                  </Stack>
                  {s.comment && <Typography variant="body2" sx={{ mt: .5 }}>“{s.comment}”</Typography>}
                  {s.isAlert && <Typography variant="caption" color={s.acknowledgedAt ? "success.main" : "error"}>{s.acknowledgedAt ? `รับเรื่องแล้ว ${thDateTime(s.acknowledgedAt)}` : "ยังไม่มีผู้รับเรื่อง"}</Typography>}
                </Box>
              ))}</Stack>
            )}
          </CardContent></Card></Grid>
          <Grid size={{ xs: 12, md: 6 }}><Card><CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>ประเมินผลทดลองงาน (วันที่ 119)</Typography>
            {c.probationEvaluation ? (() => { const e = c.probationEvaluation!; return (
              <>
                {[["ผลงานตามเป้าหมาย", e.workTargetScore], ["การเรียนรู้ระบบงาน", e.systemLearningScore], ["การทำงานเป็นทีม", e.teamworkScore], ["วินัยและความรับผิดชอบ", e.disciplineScore]].map(([l, v]) => (
                  <Stack key={l as string} direction="row" sx={{ justifyContent: "space-between", alignItems: "center", py: .5 }}><Typography variant="body2">{l}</Typography><Rating value={v as number} readOnly /></Stack>
                ))}
                {e.feedback && <Typography variant="body2" sx={{ mt: 1 }}>“{e.feedback}”</Typography>}
                <Typography variant="caption" color="text.secondary">ประเมินโดยหัวหน้างาน · {thDateTime(e.evaluatedAt)} · ผล: {probationLabel[c.probationStatus]}</Typography>
              </>); })() : <Typography color="text.secondary">{c.employmentType === "INTERN" ? "นักศึกษาฝึกงานไม่มีการประเมินทดลองงาน" : `ยังไม่ได้ประเมิน · ครบกำหนด ${thDate(c.probationEndDate)} (ระบบเตือนหัวหน้าล่วงหน้า 7 วัน)`}</Typography>}
          </CardContent></Card></Grid>
        </Grid>
      )}

      <CancelDialog open={dialog === "cancel"} onClose={() => setDialog(null)} id={id} onDone={invalidate} />
      <AddTaskDialog open={dialog === "task"} onClose={() => setDialog(null)} id={id} onDone={invalidate} />
      <BuddyDialog open={dialog === "buddy"} onClose={() => setDialog(null)} id={id} onDone={invalidate} />
      {dialog === "edit" && <EditDialog c={c} hr={hr} onClose={() => setDialog(null)} onDone={invalidate} />}
      <ProbationDialog open={dialog === "probation"} onClose={() => setDialog(null)} id={id} onDone={invalidate} />
    </>
  );
}

function useAction<T>(fn: (v: T) => Promise<unknown>, ok: string, onDone: () => void, onClose: () => void) {
  const toast = useToast();
  return useMutation({ mutationFn: fn, onSuccess: () => { toast(ok); onDone(); onClose(); }, onError: e => toast(e.message, "error") });
}

function CancelDialog({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: string; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const m = useAction(() => post(`/cases/${id}/cancel`, { reason }), "ยกเลิกเคสแล้ว", onDone, onClose);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>ยกเลิกเคส Onboarding</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>งานที่ยังไม่เสร็จทั้งหมดจะถูกยกเลิก และระบบจะแจ้งผู้รับผิดชอบทางอีเมล ข้อมูลจะถูกลบตามระยะเวลาเก็บรักษา</Typography>
        <TextField label="เหตุผล" value={reason} onChange={e => setReason(e.target.value)} multiline minRows={2} autoFocus />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>ปิด</Button><Button color="error" variant="contained" disabled={!reason.trim() || m.isPending} onClick={() => m.mutate(undefined)}>ยืนยันการยกเลิก</Button></DialogActions>
    </Dialog>
  );
}

function AddTaskDialog({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: string; onDone: () => void }) {
  const [f, setF] = useState({ title: "", description: "", assigneeRole: "HR" as AssigneeRole, dueDate: "", requiresAttachment: false, isDay1Critical: false });
  const m = useAction(() => post(`/cases/${id}/tasks`, { ...f, dueDate: f.dueDate || null }), "เพิ่มงานแล้ว", onDone, onClose);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>เพิ่มงานเฉพาะคนนี้</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label="ชื่องาน" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} autoFocus />
        <TextField label="รายละเอียด" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} multiline minRows={2} />
        <Stack direction="row" spacing={2}>
          <TextField select label="ผู้รับผิดชอบ" value={f.assigneeRole} onChange={e => setF({ ...f, assigneeRole: e.target.value as AssigneeRole })}>
            {teamOptions.map(r => <MenuItem key={r} value={r}>{roleLabel[r]}</MenuItem>)}
          </TextField>
          <TextField label="วันครบกำหนด" type="date" value={f.dueDate} onChange={e => setF({ ...f, dueDate: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        </Stack>
        <FormControlLabel control={<Switch checked={f.requiresAttachment} onChange={(_, v) => setF({ ...f, requiresAttachment: v })} />} label="ต้องแนบไฟล์ก่อนปิดงาน" />
        <FormControlLabel control={<Switch checked={f.isDay1Critical} onChange={(_, v) => setF({ ...f, isDay1Critical: v })} />} label="จำเป็นสำหรับวันแรก (นับใน Day-1 Ready)" />
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>ยกเลิก</Button><Button variant="contained" disabled={!f.title.trim() || m.isPending} onClick={() => m.mutate(undefined)}>เพิ่มงาน</Button></DialogActions>
    </Dialog>
  );
}

function BuddyDialog({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: string; onDone: () => void }) {
  const [p, setP] = useState<DirectoryEntry | null>(null);
  const m = useAction(() => put(`/cases/${id}/buddy`, { employeeId: p!.employeeId }), "กำหนดบัดดี้แล้ว ระบบแจ้งบัดดี้ทางอีเมล", onDone, onClose);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>เลือกบัดดี้</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>บัดดี้คือเพื่อนร่วมทีมที่จะพาน้องใหม่ทานข้าววันแรกและตอบคำถามเล็กๆ น้อยๆ ในเดือนแรก</Typography>
        <PersonPicker label="ค้นหาพนักงาน" value={p} onChange={setP} />
      </DialogContent>
      <DialogActions><Button onClick={onClose}>ยกเลิก</Button><Button variant="contained" disabled={!p || m.isPending} onClick={() => m.mutate(undefined)}>บันทึก</Button></DialogActions>
    </Dialog>
  );
}

function EditDialog({ c, hr, onClose, onDone }: { c: CaseDetail; hr: boolean; onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ firstDayTime: c.firstDayTime ?? "", firstDayLocation: c.firstDayLocation ?? "", firstDayMapUrl: c.firstDayMapUrl ?? "", dressCode: c.dressCode ?? "", note: c.note ?? "", workLocationType: c.workLocationType });
  const m = useAction(() => patch(`/cases/${c.id}`, f), "บันทึกแล้ว", onDone, onClose);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>ข้อมูลวันแรก</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label="เวลาเริ่ม" value={f.firstDayTime} onChange={e => setF({ ...f, firstDayTime: e.target.value })} />
        <TextField label="สถานที่" value={f.firstDayLocation} onChange={e => setF({ ...f, firstDayLocation: e.target.value })} multiline />
        <TextField label="ลิงก์แผนที่" value={f.firstDayMapUrl} onChange={e => setF({ ...f, firstDayMapUrl: e.target.value })} />
        <TextField label="การแต่งกาย" value={f.dressCode} onChange={e => setF({ ...f, dressCode: e.target.value })} />
        {hr && <TextField select label="สถานที่ทำงาน" value={f.workLocationType} onChange={e => setF({ ...f, workLocationType: e.target.value as CaseDetail["workLocationType"] })} helperText="เปลี่ยนเป็นไซต์จะเพิ่มงานด่านความปลอดภัย">
          <MenuItem value="OFFICE">สำนักงาน</MenuItem><MenuItem value="SITE">ไซต์ก่อสร้าง</MenuItem>
        </TextField>}
        {hr && <TextField label="หมายเหตุ (เห็นเฉพาะทีม)" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} multiline minRows={2} />}
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>ยกเลิก</Button><Button variant="contained" disabled={m.isPending} onClick={() => m.mutate(undefined)}>บันทึก</Button></DialogActions>
    </Dialog>
  );
}

function ProbationDialog({ open, onClose, id, onDone }: { open: boolean; onClose: () => void; id: string; onDone: () => void }) {
  const [f, setF] = useState({ workTargetScore: 4, systemLearningScore: 4, teamworkScore: 4, disciplineScore: 4, feedback: "", decision: "PASS" });
  const m = useAction(() => post(`/cases/${id}/probation-evaluation`, f), "บันทึกผลประเมินแล้ว", onDone, onClose);
  const rows: [keyof typeof f, string][] = [["workTargetScore", "ผลงานตามเป้าหมาย"], ["systemLearningScore", "การเรียนรู้ระบบงาน"], ["teamworkScore", "การทำงานเป็นทีม"], ["disciplineScore", "วินัยและความรับผิดชอบ"]];
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>ประเมินผลทดลองงาน 4 ด้าน</DialogTitle>
      <DialogContent><Stack spacing={1.5} sx={{ pt: 1 }}>
        {rows.map(([k, l]) => (
          <Stack key={k} direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
            <Typography>{l}</Typography>
            <Rating value={f[k] as number} onChange={(_, v) => setF({ ...f, [k]: v ?? 1 })} />
          </Stack>
        ))}
        <TextField label="ความเห็นถึงน้อง" value={f.feedback} onChange={e => setF({ ...f, feedback: e.target.value })} multiline minRows={3} />
        <TextField select label="ผลการประเมิน" value={f.decision} onChange={e => setF({ ...f, decision: e.target.value })}>
          <MenuItem value="PASS">ผ่านทดลองงาน — แจ้ง Manpower ว่าอัตรากำลัง “เต็มจริง”</MenuItem>
          <MenuItem value="EXTEND">ขยายเวลาทดลองงาน</MenuItem>
          <MenuItem value="FAIL">ไม่ผ่าน</MenuItem>
        </TextField>
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>ยกเลิก</Button><Button variant="contained" disabled={m.isPending} onClick={() => m.mutate(undefined)}>ยืนยันผลประเมิน</Button></DialogActions>
    </Dialog>
  );
}
