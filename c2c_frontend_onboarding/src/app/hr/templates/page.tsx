'use client';
import { Box, Button, Card, Checkbox, MenuItem, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { ConfirmButton, PageTitle } from '@/components/ui';
import { DEPARTMENT } from '@/domain/labels';
import { offsetLabel } from '@/domain/schedule';
import type { ChecklistTemplate, Department, TemplateItem } from '@/domain/types';
import { service, useOrgUnits, useTemplates } from '@/services';

/** D-14 ถึงวันที่ 31 */
const OFFSETS = Array.from({ length: 45 }, (_, i) => i - 14);
const stageOf = (offset: number) => (offset < 0 ? 'prep' : offset === 0 ? 'day1' : 'month');
const scope = (t: ChecklistTemplate) => [t.position, t.orgUnit].filter(Boolean).join(' · ') || 'ทุกตำแหน่ง';

function Editor({ template, isNew, onSaved, onDeleted }: { template: ChecklistTemplate; isNew: boolean; onSaved: () => void; onDeleted: () => void }) {
  const [draft, setDraft] = useState(template);
  const run = useAction();
  const units = useOrgUnits();
  const general = template.id === 'general';
  const edit = (id: string, patch: Partial<TemplateItem>) => setDraft({ ...draft, items: draft.items.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
  const add = () => setDraft({ ...draft, items: [{ id: `custom-${crypto.randomUUID()}`, department: 'it', title: '', offset: -3, stage: 'prep', siteOnly: false, training: false, active: true }, ...draft.items] });
  const save = async () => { if (await run(service.saveTemplate(draft), 'บันทึกแม่แบบแล้ว')) onSaved(); };
  return (
    <Card>
      <Box sx={{ p: { xs: 2, md: 2.5 }, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <TextField size="small" label="ชื่อแม่แบบ" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} sx={{ flex: '1 1 200px' }} />
        <TextField select size="small" label="ใช้กับหน่วยงาน" disabled={general} value={draft.orgUnit} onChange={(e) => setDraft({ ...draft, orgUnit: e.target.value })} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} sx={{ flex: '1 1 200px' }}>
          <MenuItem value="">ทุกหน่วยงาน</MenuItem>{units.map((u) => <MenuItem key={u.name} value={u.name}>{u.name}</MenuItem>)}
        </TextField>
        <TextField size="small" label="ใช้กับตำแหน่ง" placeholder="ทุกตำแหน่ง" disabled={general} value={draft.position} onChange={(e) => setDraft({ ...draft, position: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} sx={{ flex: '1 1 200px' }} />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {!general && !isNew && <ConfirmButton color="error" title={`ลบแม่แบบ "${template.name}"`} detail="คนที่ใช้แม่แบบนี้ไปแล้วยังมีงานเหมือนเดิม" confirm="ลบแม่แบบ" onConfirm={async () => { if (await run(service.deleteTemplate(template.id), 'ลบแม่แบบแล้ว')) onDeleted(); }}>ลบ</ConfirmButton>}
          <Button variant="outlined" onClick={add}>เพิ่มงาน</Button>
          <Button variant="contained" disabled={!isNew && draft === template} onClick={save}>บันทึก</Button>
        </Box>
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>เปิดใช้</TableCell><TableCell>งาน</TableCell><TableCell>ฝ่าย</TableCell><TableCell>กำหนดส่ง</TableCell><TableCell>เฉพาะไซต์</TableCell></TableRow></TableHead>
          <TableBody>
            {draft.items.map((t) => (
              <TableRow key={t.id}>
                <TableCell><Switch checked={t.active} onChange={(_, active) => edit(t.id, { active })} slotProps={{ input: { 'aria-label': `เปิดใช้ ${t.title}` } }} /></TableCell>
                <TableCell><TextField size="small" value={t.title} placeholder="ชื่องาน" onChange={(e) => edit(t.id, { title: e.target.value })} sx={{ minWidth: 260 }} fullWidth slotProps={{ htmlInput: { 'aria-label': 'ชื่องาน' } }} /></TableCell>
                <TableCell><TextField select size="small" value={t.department} disabled={t.id === 'mgr-buddy' || Boolean(t.courseId)} onChange={(e) => edit(t.id, { department: e.target.value as Department })} sx={{ minWidth: 170 }} slotProps={{ htmlInput: { 'aria-label': 'ฝ่าย' } }}>{(Object.keys(DEPARTMENT) as Department[]).map((d) => <MenuItem key={d} value={d}>{DEPARTMENT[d]}</MenuItem>)}</TextField></TableCell>
                <TableCell><TextField select size="small" value={t.offset} onChange={(e) => { const offset = Number(e.target.value); edit(t.id, { offset, stage: t.training ? 'month' : stageOf(offset) }); }} sx={{ width: 120 }} slotProps={{ htmlInput: { 'aria-label': 'กำหนดส่ง' } }}>{OFFSETS.map((o) => <MenuItem key={o} value={o}>{offsetLabel(o)}</MenuItem>)}</TextField></TableCell>
                <TableCell><Checkbox checked={t.siteOnly} onChange={(_, siteOnly) => edit(t.id, { siteOnly })} slotProps={{ input: { 'aria-label': 'เฉพาะพนักงานไซต์' } }} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Card>
  );
}

export default function TemplatesPage() {
  const saved = useTemplates();
  const [id, setId] = useState('general');
  const [fresh, setFresh] = useState<ChecklistTemplate | null>(null);
  const [version, setVersion] = useState(0);
  const current = fresh?.id === id ? fresh : saved.find((t) => t.id === id) ?? saved[0];
  const create = () => {
    const copy = { ...(saved.find((t) => t.id === 'general') ?? saved[0]), id: `template-${crypto.randomUUID()}`, name: 'แม่แบบใหม่' };
    setFresh(copy);
    setId(copy.id);
  };
  const list = fresh ? [...saved, fresh] : saved;
  return (
    <>
      <PageTitle sub="ใช้กับพนักงานที่ HR ยืนยันข้อมูลหลังจากบันทึก คนที่มีงานอยู่แล้วไม่เปลี่ยน" action={<Button variant="outlined" disabled={fresh !== null} onClick={create}>สร้างแม่แบบ</Button>}>แม่แบบงานเตรียมรับคน</PageTitle>
      <TextField select label="แม่แบบ" value={current.id} onChange={(e) => { setId(e.target.value); if (e.target.value !== fresh?.id) setFresh(null); }} sx={{ mb: 2, width: '100%', maxWidth: 420, display: 'flex' }}>
        {list.map((t) => <MenuItem key={t.id} value={t.id}>{t.name} ({scope(t)})</MenuItem>)}
      </TextField>
      <Editor key={`${current.id}-${version}`} template={current} isNew={fresh?.id === current.id} onSaved={() => { setFresh(null); setVersion(version + 1); }} onDeleted={() => setId('general')} />
    </>
  );
}
