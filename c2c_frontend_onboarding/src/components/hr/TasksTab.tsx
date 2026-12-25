'use client';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { TaskRow } from '@/components/TaskActions';
import { Section } from '@/components/ui';
import { DEPARTMENT } from '@/domain/labels';
import { taskProgress } from '@/domain/progress';
import { isActive } from '@/domain/status';
import { isStuck } from '@/domain/tasks';
import type { Department, OnboardingCase } from '@/domain/types';
import { service, useToday } from '@/services';

const DEPARTMENTS = Object.keys(DEPARTMENT) as Department[];

function AddTask({ caseId }: { caseId: string }) {
  const today = useToday();
  const run = useAction();
  const empty = { title: '', department: 'it' as Department, due: today };
  const [form, setForm] = useState(empty);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(service.addTask(caseId, form), 'เพิ่มงานแล้ว')) setForm(empty);
  };
  return (
    <Section title="เพิ่มงานเฉพาะคนนี้">
      <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 1 }}>
        <TextField required size="small" label="ชื่องาน" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} sx={{ flex: '2 1 220px' }} />
        <TextField select size="small" label="ฝ่าย" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value as Department })} sx={{ flex: '1 1 150px' }}>{DEPARTMENTS.map((d) => <MenuItem key={d} value={d}>{DEPARTMENT[d]}</MenuItem>)}</TextField>
        <TextField required size="small" type="date" label="กำหนดส่ง" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }} sx={{ flex: '1 1 150px' }} />
        <Button type="submit" variant="outlined">เพิ่มงาน</Button>
      </Box>
    </Section>
  );
}

export function TasksTab({ c }: { c: OnboardingCase }) {
  const active = isActive(c);
  const today = useToday();
  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      {DEPARTMENTS.filter((d) => c.tasks.some((t) => t.department === d)).map((d) => {
        const tasks = c.tasks.filter((t) => t.department === d).sort((a, b) => a.due.localeCompare(b.due));
        const p = taskProgress(tasks);
        const stuck = active ? tasks.filter((t) => isStuck(t, today)).length : 0;
        return (
          <Section key={d} title={DEPARTMENT[d]} urgent={stuck > 0} count={stuck ? `มีปัญหา ${stuck} งาน` : undefined} action={<Typography variant="body2" color="text.secondary">{p.total ? `เสร็จ ${p.done} จาก ${p.total}` : 'ยกเลิก'}</Typography>}>
            {tasks.map((t) => <TaskRow key={t.id} caseId={c.id} task={t} locked={!active || d !== 'hr'} />)}
          </Section>
        );
      })}
      {active && <AddTask caseId={c.id} />}
    </Box>
  );
}
