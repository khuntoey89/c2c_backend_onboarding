"use client";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, Button, Checkbox, Chip, CircularProgress, Collapse, IconButton, MenuItem, Paper, Stack, TextField, Tooltip, Typography } from "@mui/material";
import Lock from "@mui/icons-material/LockOutlined";
import AttachFile from "@mui/icons-material/AttachFile";
import Bolt from "@mui/icons-material/Bolt";
import Star from "@mui/icons-material/StarRounded";
import Shield from "@mui/icons-material/HealthAndSafetyOutlined";
import Expand from "@mui/icons-material/ExpandMore";
import Description from "@mui/icons-material/DescriptionOutlined";
import type { AttachmentCategory, Task, TaskStatus } from "@/lib/types";
import { patch, upload, openAttachment } from "@/lib/api";
import { fileSize, thDate, thDateTime } from "@/lib/format";
import { RoleChip, TaskStatusChip } from "./Chips";
import { useToast } from "./Toast";

const categoryLabel: Record<AttachmentCategory, string> = { GENERAL: "เอกสารทั่วไป", PHOTO: "รูปถ่าย", BANK_BOOK: "สมุดบัญชี", ID_COPY: "สำเนาบัตรประชาชน" };

export function UploadButton({ taskId, onDone, label = "แนบไฟล์", category, allowCategory }: { taskId: string; onDone?: () => void; label?: string; category?: AttachmentCategory; allowCategory?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [cat, setCat] = useState<AttachmentCategory>(category ?? "GENERAL");
  const m = useMutation({
    mutationFn: (f: File) => upload(`/tasks/${taskId}/attachments`, f, { category: cat }),
    onSuccess: () => { toast("อัปโหลดไฟล์แล้ว"); onDone?.(); },
    onError: (e) => toast(e.message, "error"),
  });
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
      {allowCategory && (
        <TextField select value={cat} onChange={e => setCat(e.target.value as AttachmentCategory)} sx={{ width: 170 }} label="ประเภทไฟล์">
          {Object.entries(categoryLabel).map(([k, v]) => <MenuItem key={k} value={k}>{v}</MenuItem>)}
        </TextField>
      )}
      <input ref={input} type="file" hidden accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        onChange={e => { const f = e.target.files?.[0]; if (f) { if (f.size > 10 * 1024 * 1024) toast("ไฟล์ต้องไม่เกิน 10 MB", "error"); else m.mutate(f); } e.target.value = ""; }} />
      <Button size="small" variant="outlined" startIcon={m.isPending ? <CircularProgress size={14} /> : <AttachFile />} disabled={m.isPending} onClick={() => input.current?.click()}>{label}</Button>
      <Typography variant="caption" color="text.secondary">PDF/JPG/PNG ≤ 10MB</Typography>
    </Stack>
  );
}

export function AttachmentList({ task }: { task: Task }) {
  const toast = useToast();
  if (!task.attachments.length) return null;
  return (
    <Stack spacing={.5} sx={{ mt: 1 }}>
      {task.attachments.map(a => (
        <Box key={a.id} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Description fontSize="small" color={a.purged ? "disabled" : "primary"} />
          {a.purged
            ? <Typography variant="body2" color="text.disabled">{a.fileName} · ลบตามนโยบาย PDPA แล้ว</Typography>
            : <Button size="small" sx={{ p: 0, minWidth: 0 }} onClick={() => openAttachment(a.id).catch(e => toast(e.message, "error"))}>{a.fileName}</Button>}
          <Typography variant="caption" color="text.secondary">{categoryLabel[a.category]} · {fileSize(a.sizeBytes)} · {thDateTime(a.uploadedAt)}</Typography>
        </Box>
      ))}
    </Stack>
  );
}

/** One task row: what, who (role) and by when. Everything else waits behind the expand button. */
export function TaskItem({ task, invalidate, showCase, extra, hrTools }: { task: Task; invalidate: () => void; showCase?: React.ReactNode; extra?: React.ReactNode; hrTools?: boolean }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState(task.note ?? "");
  const [due, setDue] = useState(task.dueDate);
  const finished = ["DONE", "SKIPPED", "CANCELLED"].includes(task.status);
  const m = useMutation({
    mutationFn: (body: { status?: TaskStatus; note?: string; dueDate?: string }) => patch(`/tasks/${task.id}`, body),
    onSuccess: (_, v) => { toast(v.status === "DONE" ? "บันทึกว่าเสร็จแล้ว" : "บันทึกแล้ว"); invalidate(); },
    onError: (e) => toast(e.message, "error"),
  });
  const needsFile = task.requiresAttachment && task.attachments.filter(a => !a.purged).length === 0;
  const canTick = task.canEdit && !task.isBlocked && !finished && !needsFile;
  const tickHint = task.isBlocked ? `รองานก่อนหน้า: ${task.blockedBy.join(", ")}` : needsFile ? "ต้องแนบไฟล์ก่อนจึงจะกดเสร็จได้" : !task.canEdit ? "ดูได้อย่างเดียว" : "";

  const live = !finished;
  // One chip at most, and only when something is out of the ordinary.
  const flag = !live || task.isOverdue ? (task.status === "DONE" ? null : <TaskStatusChip status={task.status} overdue={task.isOverdue} />)
    : task.isBlocked ? <Chip size="small" icon={<Lock />} label="รองานก่อนหน้า" />
    : task.isUrgent ? <Chip size="small" icon={<Bolt />} label="ด่วน" color="warning" />
    : task.status === "IN_PROGRESS" ? <TaskStatusChip status={task.status} /> : null;

  return (
    <Paper variant="outlined" sx={{ px: 2, py: 1.5, borderRadius: 3, borderColor: task.isOverdue && live ? "#EBC3BD" : undefined, opacity: task.status === "CANCELLED" ? .6 : 1 }}>
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
        <Tooltip title={tickHint}>
          <span>
            <Checkbox checked={task.status === "DONE"} disabled={!canTick && task.status !== "DONE"} onChange={(_, c) => task.canEdit && m.mutate({ status: c ? "DONE" : "TODO" })}
              icon={task.isBlocked ? <Lock color="disabled" /> : undefined} sx={{ p: .5 }} slotProps={{ input: { "aria-label": `ทำเสร็จแล้ว: ${task.title}` } }} />
          </span>
        </Tooltip>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, textDecoration: task.status === "DONE" ? "line-through" : "none", color: task.status === "DONE" ? "text.secondary" : "text.primary" }}>{task.title}</Typography>
          {showCase}
          <Box sx={{ display: "flex", alignItems: "center", columnGap: 1, rowGap: .5, mt: .5, flexWrap: "wrap" }}>
            <RoleChip role={task.assigneeRole} small />
            {task.routedToHr && <Typography variant="caption" color="text.secondary">ส่ง HR แทน</Typography>}
            <Typography variant="caption" color={task.isOverdue && live ? "error" : "text.secondary"}>{task.status === "DONE" && task.completedAt ? `เสร็จ ${thDate(task.completedAt)}` : `กำหนด ${thDate(task.dueDate)}`}</Typography>
            {needsFile && live && <Typography variant="caption" color="text.secondary">· ต้องแนบไฟล์</Typography>}
            {flag && <Box sx={{ display: { xs: "block", sm: "none" } }}>{flag}</Box>}
          </Box>
        </Box>
        {flag && <Box sx={{ display: { xs: "none", sm: "block" }, alignSelf: "center" }}>{flag}</Box>}
        <IconButton size="small" onClick={() => setOpen(o => !o)} aria-label="รายละเอียด" aria-expanded={open}><Expand sx={{ transform: open ? "rotate(180deg)" : "none", transition: ".2s" }} /></IconButton>
      </Box>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ pl: { xs: 0, sm: 5.5 }, pt: 2, pb: 1 }}>
          {(task.isDay1Critical || task.isSiteSafetyGate) && (
            <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
              {task.isDay1Critical && <Chip size="small" icon={<Star />} label="จำเป็นสำหรับวันแรก" color="primary" variant="outlined" />}
              {task.isSiteSafetyGate && <Chip size="small" icon={<Shield />} label="ต้องผ่านก่อนลงไซต์" color="error" variant="outlined" />}
            </Stack>
          )}
          {task.isBlocked && <Typography variant="body2" sx={{ mb: 1 }}>ต้องรอให้งานนี้เสร็จก่อน: {task.blockedBy.join(", ")}</Typography>}
          {task.description && <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: "pre-line" }}>{task.description}</Typography>}
          <AttachmentList task={task} />
          {extra}
          {task.canEdit && !finished && (
            <Stack spacing={1.5} sx={{ mt: 1.5 }}>
              {task.requiresAttachment && <UploadButton taskId={task.id} onDone={invalidate} allowCategory={task.actionType === "PAYROLL_REVIEW" || task.assigneeRole === "NEW_HIRE"} />}
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <TextField label="หมายเหตุ" value={note} onChange={e => setNote(e.target.value)} />
                {hrTools && <TextField label="วันครบกำหนด" type="date" value={due} onChange={e => setDue(e.target.value)} sx={{ maxWidth: 180 }} slotProps={{ inputLabel: { shrink: true } }} />}
                <Button variant="outlined" onClick={() => m.mutate({ note, ...(hrTools && due !== task.dueDate ? { dueDate: due } : {}) })} disabled={m.isPending}>บันทึก</Button>
              </Stack>
              <Stack direction="row" spacing={1}>
                {task.status === "TODO" && <Button size="small" onClick={() => m.mutate({ status: "IN_PROGRESS" })} disabled={task.isBlocked}>เริ่มทำ</Button>}
                {hrTools && <Button size="small" color="inherit" onClick={() => m.mutate({ status: "SKIPPED" })}>ข้ามงานนี้</Button>}
              </Stack>
            </Stack>
          )}
        </Box>
      </Collapse>
    </Paper>
  );
}
