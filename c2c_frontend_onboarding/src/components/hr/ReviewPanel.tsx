'use client';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { Facts, Section } from '@/components/ui';
import { createTasks } from '@/domain/tasks';
import { formatLong } from '@/domain/schedule';
import { suggestTemplate } from '@/domain/templates';
import type { OnboardingCase } from '@/domain/types';
import { service, useCourses, useTemplates } from '@/services';

/** ขั้นที่ HR ตรวจข้อมูลจาก Manpower ก่อนระบบสร้างงานและเปิดลิงก์เชิญ */
export function ReviewPanel({ c, onEdit }: { c: OnboardingCase; onEdit: () => void }) {
  const templates = useTemplates();
  const courses = useCourses();
  const run = useAction();
  const suggested = suggestTemplate(templates, c);
  const [picked, setPicked] = useState<string | null>(null);
  const template = templates.find((t) => t.id === picked) ?? suggested;
  useEffect(() => { if (!c.openedOn) service.openReview(c.id).catch(() => {}); }, [c.id, c.openedOn]);
  const count = template ? createTasks(template.items, courses, c).length : 0;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { md: '3fr 2fr' }, gap: 3, alignItems: 'start' }}>
      <Section title="ข้อมูลจาก Manpower" action={<Button variant="outlined" onClick={onEdit}>แก้ข้อมูล</Button>}>
        <Facts items={[
          ['รหัส', c.manpowerId], ['ชื่อ', c.name], ['ตำแหน่ง', c.position], ['หน่วยงาน', c.orgUnit], ['หัวหน้า', c.managerName], ['วันเริ่มงาน', formatLong(c.startDate)],
          ['สถานที่', c.location], ['ประเภท', c.employment], ['อีเมล', c.email], ['เบอร์โทร', c.phone],
        ]} />
      </Section>
      <Section title="สร้างรายการงาน">
        <TextField select fullWidth label="แม่แบบ" value={template?.id ?? ''} onChange={(e) => setPicked(e.target.value)} sx={{ mt: 1 }}
          helperText={template?.id === suggested?.id ? 'ระบบเลือกให้ตามตำแหน่งและหน่วยงาน' : 'ไม่ใช่แบบที่ระบบแนะนำ'}>
          {templates.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
        </TextField>
        <Typography sx={{ my: 2 }}>จะสร้าง {count} งานให้ทุกฝ่าย{c.workplace === 'site' && ' รวมงานเฉพาะพนักงานไซต์'} แล้วส่งลิงก์เชิญไปที่อีเมลของพนักงาน</Typography>
        <Button fullWidth variant="contained" size="large" disabled={!template} onClick={() => run(service.confirmReview(c.id, template!.id), 'ยืนยันแล้ว สร้างงานให้ทุกฝ่ายและส่งอีเมลเชิญ')}>ข้อมูลถูกต้อง สร้างงาน</Button>
      </Section>
    </Box>
  );
}
