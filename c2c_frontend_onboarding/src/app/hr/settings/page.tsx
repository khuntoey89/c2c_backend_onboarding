'use client';
import { Box, Button, Link as MuiLink, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { PageTitle, Section } from '@/components/ui';
import { DEPARTMENT } from '@/domain/labels';
import { emailDigest } from '@/domain/notifications';
import { formatLong } from '@/domain/schedule';
import { isActive } from '@/domain/status';
import type { Role, Settings, TeamDepartment } from '@/domain/types';
import { service, useCases, useDemo, useOrgUnits, useSettings, useToday } from '@/services';
import { color } from '@/theme/theme';

const TEAMS: TeamDepartment[] = ['it', 'ga', 'payroll', 'training', 'safety'];
const CONTACT: [keyof Settings['hrContact'], string][] = [['name', 'ชื่อผู้ติดต่อ'], ['phone', 'เบอร์โทร'], ['email', 'อีเมล'], ['hours', 'เวลาทำการ']];

function EmailPreview() {
  const cases = useCases();
  const today = useToday();
  const mailUrl = useDemo()?.mailUrl;
  const orgUnits = useOrgUnits().map((u) => u.name);
  const people: { to: string; role: Role }[] = [
    { to: 'HR', role: { kind: 'hr' } },
    { to: 'หัวหน้างาน', role: { kind: 'manager', orgUnits } },
    ...TEAMS.map((d) => ({ to: DEPARTMENT[d], role: { kind: 'team' as const, department: d } })),
    ...cases.filter((c) => isActive(c) && c.reviewedOn).map((c) => ({ to: `พนักงานใหม่ · ${c.name}`, role: { kind: 'hire' as const, caseId: c.id } })),
  ];
  const mails = emailDigest(people, cases, today);
  return (
    <Section title={`อีเมลสรุปของวันนี้ ${mails.length} ฉบับ`}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{formatLong(today)} รวมทุกเรื่องของแต่ละคนเป็นฉบับเดียว {mailUrl ? <>เดโมส่งเข้า<MuiLink href={mailUrl} target="_blank" rel="noreferrer">กล่องอีเมลจำลอง</MuiLink>ทุกครั้งที่เปลี่ยนวัน</> : 'ส่งทุกวันหลัง 08:00'}</Typography>
      {mails.map((m) => (
        <Box component="details" key={m.to} sx={{ borderTop: `1px solid ${color.line}`, py: 1.25 }}>
          <Typography component="summary" sx={{ cursor: 'pointer' }}>{m.to} <Box component="span" sx={{ color: 'text.secondary' }}>{m.lines.length} เรื่อง</Box></Typography>
          <Box component="ul" sx={{ my: 1, pl: 3 }}>{m.lines.map((l, i) => <Typography component="li" variant="body2" key={i}>{l}</Typography>)}</Box>
        </Box>
      ))}
      {mails.length === 0 && <Typography>วันนี้ไม่มีเรื่องต้องแจ้ง</Typography>}
    </Section>
  );
}

export default function SettingsPage() {
  const saved = useSettings();
  const [d, setD] = useState(saved);
  const run = useAction();
  const save = async (e: React.FormEvent) => { e.preventDefault(); await run(service.saveSettings(d), 'บันทึกการตั้งค่าแล้ว'); };
  return (
    <>
      <PageTitle>ตั้งค่าระบบ</PageTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { lg: '1fr 1fr' }, gap: 3, alignItems: 'start' }}>
        <Box component="form" onSubmit={save} sx={{ display: 'grid', gap: 3 }}>
          <Section title="ช่องทางติดต่อ HR">
            <Typography variant="body2" color="text.secondary">พนักงานใหม่เห็นข้อมูลนี้ในหน้าแรก</Typography>
            <Box sx={{ display: 'grid', gap: 2, mt: 2 }}>{CONTACT.map(([k, label]) => <TextField key={k} required type={k === 'email' ? 'email' : 'text'} label={label} value={d.hrContact[k]} onChange={(e) => setD({ ...d, hrContact: { ...d.hrContact, [k]: e.target.value } })} />)}</Box>
          </Section>
          <Button type="submit" variant="contained" disabled={JSON.stringify(d) === JSON.stringify(saved)} sx={{ justifySelf: 'end' }}>บันทึก</Button>
        </Box>
        <EmailPreview />
      </Box>
    </>
  );
}
