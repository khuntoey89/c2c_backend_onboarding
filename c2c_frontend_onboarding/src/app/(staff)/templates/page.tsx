"use client";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Alert, Autocomplete, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, IconButton,
  List, ListItemButton, ListItemText, MenuItem, Stack, Switch, TextField, Typography,
} from "@mui/material";
import DragIndicator from "@mui/icons-material/DragIndicator";
import Delete from "@mui/icons-material/DeleteOutline";
import Edit from "@mui/icons-material/EditOutlined";
import Add from "@mui/icons-material/Add";
import Visibility from "@mui/icons-material/VisibilityOutlined";
import { get, post, put } from "@/lib/api";
import type { ActionType, AssigneeRole, EmploymentType, PreviewItem, Template, TemplateItem, WorkLocationType } from "@/lib/types";
import { actionLabel, employmentLabel, groupLabel, locationLabel, offsetLabel, roleLabel, teamOptions, thDate } from "@/lib/format";
import { ErrorState, LoadingState, PageHeader, EmptyState, MoreSection, Section } from "@/components/States";
import { RoleChip } from "@/components/Chips";
import { useToast } from "@/components/Toast";
import { brand } from "@/theme";

type Row = TemplateItem & { key: string };
const newKey = () => Math.random().toString(36).slice(2);
const emptyItem = (): Row => ({ key: newKey(), id: null, title: "", description: "", assigneeRole: "HR", offsetDays: -7, requiresAttachment: false, sortOrder: 0, isDay1Critical: false, isSiteSafetyGate: false, actionType: "NONE", dependsOnItemIds: [] });

function SortableRow({ row, rows, onEdit, onDelete }: { row: Row; rows: Row[]; onEdit: () => void; onDelete: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: row.key });
  const deps = (row.dependsOnItemIds ?? []).map(id => rows.find(r => r.id === id)?.title).filter(Boolean);
  return (
    <Box ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }}
      sx={{ display: "flex", alignItems: "center", gap: 1, px: 1.5, py: 1.5, border: `1px solid ${brand.line}`, borderRadius: 3, bgcolor: isDragging ? brand.goldSoft : "#fff", boxShadow: isDragging ? 3 : 0 }}>
      <IconButton size="small" {...attributes} {...listeners} sx={{ cursor: "grab" }} aria-label="ลากเพื่อเรียงลำดับ"><DragIndicator /></IconButton>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap" }}>
          <Typography sx={{ fontWeight: 600 }}>{row.title || <i>(ยังไม่ตั้งชื่อ)</i>}</Typography>
          {row.isDay1Critical && <Chip size="small" label="★ วันแรก" color="primary" variant="outlined" sx={{ height: 20 }} />}
          {row.isSiteSafetyGate && <Chip size="small" label="ด่านไซต์" color="error" variant="outlined" sx={{ height: 20 }} />}
          {row.requiresAttachment && <Chip size="small" label="แนบไฟล์" sx={{ height: 20 }} />}
        </Stack>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: .5, flexWrap: "wrap" }}>
          <RoleChip role={row.assigneeRole} small />
          <Typography variant="caption" color="text.secondary">{offsetLabel(row.offsetDays)}</Typography>
          {deps.length > 0 && <Typography variant="caption" color="text.secondary">· 🔒 รอ {deps.join(", ")}</Typography>}
        </Stack>
      </Box>
      <IconButton size="small" onClick={onEdit} aria-label="แก้ไข"><Edit fontSize="small" /></IconButton>
      <IconButton size="small" onClick={onDelete} aria-label="ลบ"><Delete fontSize="small" /></IconButton>
    </Box>
  );
}

function ItemDialog({ row, rows, onClose, onSave }: { row: Row; rows: Row[]; onClose: () => void; onSave: (r: Row) => void }) {
  const [f, setF] = useState<Row>(row);
  const others = rows.filter(r => r.key !== row.key && r.id);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{row.title ? "แก้ไขงาน" : "เพิ่มงานในแม่แบบ"}</DialogTitle>
      <DialogContent><Stack spacing={2} sx={{ pt: 1 }}>
        <TextField label="ชื่องาน" value={f.title} onChange={e => setF({ ...f, title: e.target.value })} autoFocus />
        <TextField label="รายละเอียด / วิธีทำ" value={f.description ?? ""} onChange={e => setF({ ...f, description: e.target.value })} multiline minRows={2} />
        <Stack direction="row" spacing={2}>
          <TextField select label="ผู้รับผิดชอบ" value={f.assigneeRole} onChange={e => setF({ ...f, assigneeRole: e.target.value as AssigneeRole })}>
            {teamOptions.map(r => <MenuItem key={r} value={r}>{roleLabel[r]}</MenuItem>)}
          </TextField>
          <TextField label="วันเทียบวันเริ่มงาน" type="number" value={f.offsetDays} onChange={e => setF({ ...f, offsetDays: Number(e.target.value) })}
            helperText={`${offsetLabel(f.offsetDays)} (ติดลบ = ก่อนเริ่ม)`} />
        </Stack>
        <Autocomplete multiple options={others} getOptionLabel={o => o.title} value={others.filter(o => (f.dependsOnItemIds ?? []).includes(o.id!))}
          onChange={(_, v) => setF({ ...f, dependsOnItemIds: v.map(x => x.id!) })} renderInput={p => <TextField {...p} label="ต้องรองานก่อนหน้า" helperText="งานจะถูกล็อกจนกว่างานที่เลือกเสร็จ (บันทึกแม่แบบก่อนจึงเลือกงานใหม่ได้)" />} />
        <TextField select label="การทำงานพิเศษ" value={f.actionType} onChange={e => setF({ ...f, actionType: e.target.value as ActionType })}>
          {(Object.keys(actionLabel) as ActionType[]).map(a => <MenuItem key={a} value={a}>{actionLabel[a]}</MenuItem>)}
        </TextField>
        <FormControlLabel control={<Switch checked={f.requiresAttachment} onChange={(_, v) => setF({ ...f, requiresAttachment: v })} />} label="ต้องแนบไฟล์ก่อนปิดงาน" />
        <FormControlLabel control={<Switch checked={f.isDay1Critical} onChange={(_, v) => setF({ ...f, isDay1Critical: v })} />} label="จำเป็นสำหรับวันแรก (Day-1 Ready)" />
        <FormControlLabel control={<Switch checked={f.isSiteSafetyGate} onChange={(_, v) => setF({ ...f, isSiteSafetyGate: v })} />} label="ด่านความปลอดภัยก่อนลงไซต์" />
      </Stack></DialogContent>
      <DialogActions><Button onClick={onClose}>ยกเลิก</Button><Button variant="contained" disabled={!f.title.trim()} onClick={() => onSave(f)}>ตกลง</Button></DialogActions>
    </Dialog>
  );
}

function Editor({ template, onSaved }: { template: Template | null; onSaved: (t: Template) => void }) {
  const toast = useToast();
  const [name, setName] = useState(template?.name ?? "");
  const [description, setDescription] = useState(template?.description ?? "");
  const [emp, setEmp] = useState<EmploymentType[]>(template?.employmentTypes ?? []);
  const [loc, setLoc] = useState<WorkLocationType[]>(template?.workLocationTypes ?? []);
  const [depts, setDepts] = useState<string[]>(template?.departmentCodes ?? []);
  const [active, setActive] = useState(template?.isActive ?? true);
  const [rows, setRows] = useState<Row[]>(() => (template?.items ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder).map(i => ({ ...i, key: i.id ?? newKey() })));
  const [editing, setEditing] = useState<Row | null>(null);
  const [previewDate, setPreviewDate] = useState(() => new Date(Date.now() + 21 * 864e5).toISOString().slice(0, 10));
  const [preview, setPreview] = useState<PreviewItem[] | null>(null);
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  const save = useMutation({
    mutationFn: () => {
      const body = { name, description, employmentTypes: emp, departmentCodes: depts, workLocationTypes: loc, isActive: active,
        items: rows.map((r, i) => ({ ...r, key: undefined, sortOrder: i + 1 })) };
      return template ? put<Template>(`/templates/${template.id}`, body) : post<Template>("/templates", body);
    },
    onSuccess: t => { toast(`บันทึกแม่แบบแล้ว (เวอร์ชัน ${t.version}) · เคสเดิมไม่ถูกเปลี่ยน`); onSaved(t); },
    onError: e => toast(e.message, "error"),
  });
  const runPreview = useMutation({
    mutationFn: () => post<PreviewItem[]>(`/templates/${template!.id}/preview`, { startDate: previewDate }),
    onSuccess: setPreview, onError: e => toast(e.message, "error"),
  });

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    setRows(r => arrayMove(r, r.findIndex(x => x.key === e.active.id), r.findIndex(x => x.key === e.over!.id)));
  };

  return (
    <Stack spacing={3}>
      <Card><CardContent>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ alignItems: { sm: "center" } }}>
          <TextField label="ชื่อแม่แบบ" value={name} onChange={e => setName(e.target.value)} disabled={template?.isFallback} />
          <FormControlLabel control={<Switch checked={active} onChange={(_, v) => setActive(v)} />} label="ใช้งาน" sx={{ flexShrink: 0 }} />
          <Button variant="contained" onClick={() => save.mutate()} disabled={save.isPending || !name.trim()} sx={{ flexShrink: 0 }}>บันทึกแม่แบบ</Button>
        </Stack>
      </CardContent></Card>

      <Section title={`รายการงาน (${rows.length})`} hint="ลากเพื่อเรียงลำดับ แล้วกดบันทึกแม่แบบ" action={<Button startIcon={<Add />} onClick={() => setEditing(emptyItem())}>เพิ่มงาน</Button>}>
        {rows.length === 0 ? <EmptyState title="ยังไม่มีงาน" hint="เพิ่มงานที่แต่ละฝ่ายต้องเตรียม" /> : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={rows.map(r => r.key)} strategy={verticalListSortingStrategy}>
              <Stack spacing={1.5}>
                {rows.map(r => <SortableRow key={r.key} row={r} rows={rows} onEdit={() => setEditing(r)} onDelete={() => setRows(rs => rs.filter(x => x.key !== r.key).map(x => ({ ...x, dependsOnItemIds: (x.dependsOnItemIds ?? []).filter(d => d !== r.id) })))} />)}
              </Stack>
            </SortableContext>
          </DndContext>
        )}
      </Section>

      <MoreSection title="ใช้กับพนักงานกลุ่มไหน" hint="ประเภทการจ้าง สถานที่ทำงาน และหน่วยงาน" defaultOpen={!template}>
        <Stack spacing={3}>
        {!template?.isFallback ? (
          <Stack direction={{ xs: "column", xl: "row" }} spacing={2}>
            <Autocomplete multiple options={["PERMANENT", "CONTRACT", "INTERN"] as EmploymentType[]} value={emp} onChange={(_, v) => setEmp(v)} getOptionLabel={o => employmentLabel[o]} fullWidth
              renderInput={p => <TextField {...p} label="ประเภทการจ้าง" helperText="ว่าง = ทุกประเภท" />} />
            <Autocomplete multiple options={["OFFICE", "SITE"] as WorkLocationType[]} value={loc} onChange={(_, v) => setLoc(v)} getOptionLabel={o => locationLabel[o]} fullWidth
              renderInput={p => <TextField {...p} label="สถานที่ทำงาน" helperText="ว่าง = ทุกที่" />} />
            <Autocomplete multiple freeSolo options={[] as string[]} value={depts} onChange={(_, v) => setDepts(v as string[])} fullWidth
              renderInput={p => <TextField {...p} label="รหัสหน่วยงาน" helperText="พิมพ์แล้วกด Enter · ว่าง = ทุกหน่วยงาน" />} />
          </Stack>
        ) : <Alert severity="info">แม่แบบกลาง: ใช้เมื่อไม่มีแม่แบบใดตรงกับพนักงาน ระบบจะแจ้ง HR ให้ตรวจ</Alert>}
        <TextField label="คำอธิบาย" value={description} onChange={e => setDescription(e.target.value)} />
        </Stack>
      </MoreSection>

      {template && (
        <MoreSection title="ดูตัวอย่างก่อนใช้จริง" hint="เลือกวันเริ่มงานเพื่อดูว่าจะได้งานอะไร ครบกำหนดเมื่อไร">
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <TextField type="date" label="วันเริ่มงาน" value={previewDate} onChange={e => setPreviewDate(e.target.value)} sx={{ maxWidth: 200 }} slotProps={{ inputLabel: { shrink: true } }} />
            <Button startIcon={<Visibility />} variant="outlined" onClick={() => runPreview.mutate()} disabled={runPreview.isPending}>ดูตัวอย่าง</Button>
          </Stack>
          {preview && (
            <Stack>
              {preview.map((p, i) => (
                <Stack key={i} direction="row" spacing={1.5} useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", py: 1, borderBottom: `1px dashed ${brand.line}` }}>
                  <Typography variant="body2" sx={{ width: 110, flexShrink: 0, fontWeight: 600, color: p.isUrgent ? "error.main" : "text.primary" }}>{thDate(p.dueDate)}</Typography>
                  <Chip size="small" label={groupLabel[p.group]} variant="outlined" sx={{ width: 110 }} />
                  <RoleChip role={p.assigneeRole} small />
                  <Typography variant="body2" sx={{ flex: "1 1 200px" }}>{p.title}{p.isDay1Critical ? " ★" : ""}{p.waitsFor.length ? <Typography component="span" variant="caption" color="text.secondary"> · รอ {p.waitsFor.join(", ")}</Typography> : null}</Typography>
                  {p.isUrgent && <Chip size="small" color="warning" label="ด่วน" />}
                </Stack>
              ))}
            </Stack>
          )}
        </MoreSection>
      )}
      {editing && <ItemDialog row={editing} rows={rows} onClose={() => setEditing(null)}
        onSave={r => { setRows(rs => rs.some(x => x.key === r.key) ? rs.map(x => x.key === r.key ? r : x) : [...rs, r]); setEditing(null); }} />}
    </Stack>
  );
}

export default function TemplatesPage() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["templates"], queryFn: () => get<Template[]>("/templates") });
  const [selected, setSelected] = useState<string | "new" | null>(null);
  useEffect(() => { if (!selected && q.data?.length) setSelected(q.data[0].id); }, [q.data, selected]);
  const current = selected === "new" ? null : q.data?.find(t => t.id === selected) ?? null;

  return (
    <>
      <PageHeader title="แม่แบบงาน" subtitle="กำหนดว่าพนักงานใหม่แต่ละกลุ่มจะได้งานอะไรบ้าง · แก้แล้วไม่กระทบเคสที่สร้างไปแล้ว"
        actions={<Button variant="contained" startIcon={<Add />} onClick={() => setSelected("new")}>แม่แบบใหม่</Button>} />
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 4, lg: 3 }}>
            <Card><List sx={{ p: 1 }}>
              {q.data!.map(t => (
                <ListItemButton key={t.id} selected={selected === t.id} onClick={() => setSelected(t.id)}>
                  <ListItemText primary={t.name} secondary={`${t.items.length} งาน${t.isActive ? "" : " · ปิดใช้งาน"}${t.isFallback ? " · สำรอง" : ""}`} />
                </ListItemButton>
              ))}
            </List></Card>
          </Grid>
          <Grid size={{ xs: 12, md: 8, lg: 9 }}>
            {(current || selected === "new") && <Editor key={`${selected}-${current?.version ?? 0}`} template={current}
              onSaved={t => { qc.invalidateQueries({ queryKey: ["templates"] }); setSelected(t.id); }} />}
          </Grid>
        </Grid>
      )}
    </>
  );
}
