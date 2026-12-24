"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Button, Chip, MenuItem, Slider, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import Send from "@mui/icons-material/Send";
import Replay from "@mui/icons-material/Replay";
import Mail from "@mui/icons-material/MailOutline";
import { get, post } from "@/lib/api";
import { thDate, thDateTime } from "@/lib/format";
import { ErrorState, LoadingState, MoreSection, PageHeader, Section } from "@/components/States";
import { useToast } from "@/components/Toast";
import { brand } from "@/theme";

type Scenario = { key: string; label: string; employeeId: string };
type SimResult = { event: { eventId: string; eventType: string; occurredAt: string; employee?: { employeeId: string } }; result: { outcome: string; caseId?: string; message: string } };
type EventRow = { eventId: string; direction: string; eventType: string; occurredAt: string; receivedAt: string; result: string; caseId?: string; payloadJson: string };
type NotificationRow = { id: string; type: string; recipientEmail: string; subject: string; status: string; attempts: number; sentAt?: string; error?: string };
type Clock = { now: string; today: string; offsetDays: number };

const eventTypes = [
  { v: "hire.confirmed", l: "ยืนยันการจ้าง (สร้างเคสใหม่)" },
  { v: "hire.start_date_changed", l: "เลื่อนวันเริ่มงาน" },
  { v: "hire.updated", l: "แก้ไขข้อมูล (ตำแหน่ง/หัวหน้า)" },
  { v: "hire.cancelled", l: "ยกเลิกการจ้าง" },
];

const outcomeColor: Record<string, "success" | "info" | "warning" | "error"> = { Accepted: "success", Duplicate: "info", Stale: "warning", Conflict: "error" };

export default function SimulatorPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [scenario, setScenario] = useState("office");
  const [eventType, setEventType] = useState("hire.confirmed");
  const [startDate, setStartDate] = useState("");
  const [reason, setReason] = useState("");
  const [last, setLast] = useState<SimResult | null>(null);
  const [tab, setTab] = useState(0);
  const [offset, setOffset] = useState<number | null>(null);

  const scenarios = useQuery({ queryKey: ["scenarios"], queryFn: () => get<Scenario[]>("/dev/simulate-manpower/scenarios") });
  const events = useQuery({ queryKey: ["integration-events"], queryFn: () => get<EventRow[]>("/dev/integration-events"), refetchInterval: 10_000 });
  const mails = useQuery({ queryKey: ["dev-notifications"], queryFn: () => get<NotificationRow[]>("/dev/notifications"), refetchInterval: 10_000, enabled: tab === 1 });
  const clock = useQuery({ queryKey: ["clock"], queryFn: () => get<Clock>("/dev/clock") });

  const refresh = () => { ["integration-events", "dev-notifications", "cases", "dashboard", "my-tasks", "case"].forEach(k => qc.invalidateQueries({ queryKey: [k] })); };

  const send = useMutation({
    mutationFn: (body: object) => post<SimResult>("/dev/simulate-manpower", body),
    onSuccess: r => { setLast(r); toast(`${r.result.outcome}: ${r.result.message}`, r.result.outcome === "Accepted" ? "success" : "info"); refresh(); },
    onError: e => { toast(e.message, "error"); refresh(); },
  });
  const jobs = useMutation({
    mutationFn: () => post<{ job: string; affected: number }[]>("/dev/run-jobs"),
    onSuccess: r => { toast(`รันงานประจำวันแล้ว: ${(r ?? []).filter(x => x.affected).map(x => `${x.job} ${x.affected}`).join(" · ") || "ไม่มีรายการที่ต้องทำ"}`); refresh(); },
    onError: e => toast(e.message, "error"),
  });
  const setClock = useMutation({
    mutationFn: (days: number) => post<Clock>("/dev/clock", { offsetDays: days }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["clock"] }); refresh(); toast("เปลี่ยนเวลาระบบแล้ว — กด “รันงานประจำวัน” เพื่อให้ระบบประมวลผล"); },
    onError: e => toast(e.message, "error"),
  });

  const body = { scenario, eventType, startDate: startDate || null, reason: reason || null };
  const current = scenarios.data?.find(s => s.key === scenario);

  return (
    <>
      <PageHeader title="จำลอง Manpower" subtitle="เครื่องมือสำหรับเดโม ทำตามลำดับ 1 → 3 · ข้อมูลทั้งหมดเป็นบุคคลสมมติ"
        actions={<Button variant="outlined" startIcon={<Mail />} href="http://localhost:8025" target="_blank" rel="noopener">เปิดกล่องอีเมลเดโม</Button>} />
      <Stack spacing={3} sx={{ maxWidth: 880 }}>
        <Section title="1. ส่งข้อมูลการจ้าง" hint="เลือกพนักงานสมมติและเหตุการณ์ ระบบจะสร้างหรือปรับเคสให้">
          <Stack spacing={3}>
            {scenarios.isLoading ? <LoadingState rows={2} /> : scenarios.error ? <ErrorState error={scenarios.error} /> : (
              <TextField select label="พนักงานสมมติ" value={scenario} onChange={e => setScenario(e.target.value)}>
                {scenarios.data!.map(s => <MenuItem key={s.key} value={s.key}>{s.label} · {s.employeeId}</MenuItem>)}
              </TextField>
            )}
            <TextField select label="เหตุการณ์" value={eventType} onChange={e => setEventType(e.target.value)}>
              {eventTypes.map(t => <MenuItem key={t.v} value={t.v}>{t.l}</MenuItem>)}
            </TextField>
            {(eventType === "hire.confirmed" || eventType === "hire.start_date_changed") && (
              <TextField type="date" label={eventType === "hire.confirmed" ? "วันเริ่มงาน (ว่าง = ค่าตั้งต้นของสถานการณ์)" : "วันเริ่มงานใหม่"} value={startDate} onChange={e => setStartDate(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
            )}
            {eventType === "hire.cancelled" && <TextField label="เหตุผล" value={reason} onChange={e => setReason(e.target.value)} />}
            <Button variant="contained" startIcon={<Send />} onClick={() => send.mutate(body)} disabled={send.isPending} sx={{ alignSelf: "flex-start" }}>ส่งข้อมูล</Button>
            {last && (
              <Box sx={{ p: 2, borderRadius: 3, bgcolor: brand.cream }}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                  <Chip size="small" color={outcomeColor[last.result.outcome] ?? "default"} label={last.result.outcome} />
                  <Typography variant="body2">{last.result.message}</Typography>
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: .5 }}>eventId {last.event.eventId}</Typography>
                {last.result.caseId && <Button size="small" component={Link} href={`/cases/${last.result.caseId}`} sx={{ mt: .5 }}>เปิดเคส {current?.label.split(" ·")[0]}</Button>}
              </Box>
            )}
          </Stack>
        </Section>

        <Section title="2. เดินเวลาระบบ" hint="เลื่อนวันเพื่อดูว่าเกิดอะไรขึ้นในแต่ละช่วงของพนักงานใหม่">
              {clock.data && <Typography variant="body2" sx={{ mb: 1 }}>วันนี้ของระบบ: <b>{thDate(clock.data.today)}</b> {clock.data.offsetDays ? `(เลื่อน ${clock.data.offsetDays > 0 ? "+" : ""}${clock.data.offsetDays} วัน)` : "(เวลาจริง)"}</Typography>}
              <Box sx={{ px: 1.5 }}><Slider value={offset ?? clock.data?.offsetDays ?? 0} min={-30} max={200} step={1} valueLabelDisplay="auto" onChange={(_, v) => setOffset(v as number)}
                marks={[{ value: 0, label: "วันนี้" }, { value: 30, label: "+30" }, { value: 119, label: "+119" }]} /></Box>
              <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
                <Button variant="outlined" disabled={offset == null || setClock.isPending} onClick={() => offset != null && setClock.mutate(offset)}>ตั้งเวลา</Button>
                <Button onClick={() => { setOffset(0); setClock.mutate(0); }}>กลับเวลาจริง</Button>
              </Stack>
        </Section>

        <Section title="3. รันงานประจำวัน" hint="ให้ระบบเลื่อนสถานะ เตือนงานเลยกำหนด และส่งอีเมลตามวันที่ตั้งไว้ (ปกติรันเอง 00:05 และ 08:00)">
          <Button variant="contained" onClick={() => jobs.mutate()} disabled={jobs.isPending}>รันงานประจำวันตอนนี้</Button>
        </Section>

        <MoreSection title="ทดสอบกรณีพิเศษ" hint="ส่งซ้ำ และส่งข้อมูลที่เก่ากว่า โดยใช้ค่าจากขั้นที่ 1">
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button variant="outlined" startIcon={<Replay />} disabled={!last || send.isPending}
                onClick={() => last && send.mutate({ ...body, scenario, eventType: last.event.eventType, eventId: last.event.eventId, occurredAt: last.event.occurredAt })}>
                ส่งข้อมูลเดิมซ้ำ
              </Button>
              <Button variant="outlined" color="warning" disabled={send.isPending}
                onClick={() => send.mutate({ ...body, occurredAt: new Date(Date.now() - 6 * 3600e3).toISOString() })}>
                ส่งข้อมูลที่เก่ากว่า
              </Button>
            </Stack>
        </MoreSection>

        <MoreSection title="บันทึกการทำงานของระบบ" hint="event ที่รับส่งกับ Manpower และอีเมลที่ระบบส่ง">
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2, overflowWrap: "anywhere" }}>ระบบจริง Manpower เรียก <code>POST /api/integrations/manpower/events</code> พร้อม <code>X-Api-Key</code> ซึ่งผ่านเส้นทางเดียวกับหน้านี้</Typography>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: `1px solid ${brand.line}` }}>
              <Tab label="Event จาก/ถึง Manpower" /><Tab label="อีเมลที่ระบบส่ง" />
            </Tabs>
              {tab === 0 && (events.isLoading ? <LoadingState rows={3} /> : events.error ? <ErrorState error={events.error} onRetry={() => events.refetch()} /> : (
                <Stack>
                  {events.data!.length === 0 && <Typography color="text.secondary">ยังไม่มี event</Typography>}
                  {events.data!.map(e => (
                    <Stack key={e.eventId + e.direction} direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ py: 1.25, borderBottom: `1px dashed ${brand.line}`, alignItems: { md: "center" } }}>
                      <Chip size="small" label={e.direction === "INBOUND" ? "← รับ" : "→ ส่ง"} variant="outlined" color={e.direction === "INBOUND" ? "default" : "primary"} sx={{ width: 70 }} />
                      <Typography variant="body2" sx={{ fontFamily: "monospace", width: 210 }}>{e.eventType}</Typography>
                      <Typography variant="body2" sx={{ flex: 1 }}>{e.result}</Typography>
                      <Typography variant="caption" color="text.secondary">{thDateTime(e.receivedAt)}</Typography>
                      {e.caseId && <Button size="small" component={Link} href={`/cases/${e.caseId}`}>เคส</Button>}
                    </Stack>
                  ))}
                </Stack>
              ))}
              {tab === 1 && (mails.isLoading ? <LoadingState rows={3} /> : mails.error ? <ErrorState error={mails.error} /> : (
                <Stack>
                  {mails.data!.map(n => (
                    <Stack key={n.id} direction={{ xs: "column", md: "row" }} spacing={1.5} sx={{ py: 1.25, borderBottom: `1px dashed ${brand.line}`, alignItems: { md: "center" } }}>
                      <Chip size="small" label={n.status} color={n.status === "SENT" ? "success" : n.status === "FAILED" ? "error" : "default"} sx={{ width: 80 }} />
                      <Typography variant="body2" sx={{ width: 160 }}>{n.type}</Typography>
                      <Typography variant="body2" sx={{ flex: 1 }}>{n.subject}</Typography>
                      <Typography variant="caption" color="text.secondary">{n.recipientEmail}</Typography>
                    </Stack>
                  ))}
                </Stack>
              ))}
        </MoreSection>
      </Stack>
    </>
  );
}
