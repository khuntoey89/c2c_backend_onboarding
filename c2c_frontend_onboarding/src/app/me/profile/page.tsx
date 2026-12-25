'use client';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { PageTitle, Section } from '@/components/ui';
import { isActive } from '@/domain/status';
import type { Profile } from '@/domain/types';
import { service, useMyCase } from '@/services';

const EMPTY: Profile = { nickname: '', address: '', emergencyName: '', emergencyPhone: '', bankAccount: '', shirtSize: '', shoeSize: '', carPlate: '' };
const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

export default function ProfilePage() {
  const c = useMyCase();
  const run = useAction();
  const router = useRouter();
  const [p, setP] = useState<Profile>(c?.profile ?? EMPTY);
  if (!c) return null;
  const site = c.workplace === 'site';
  const set = (k: keyof Profile, clean = (v: string) => v) => (e: { target: { value: string } }) => setP({ ...p, [k]: clean(e.target.value) });
  const grid = { display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 3, mt: 1 };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(service.saveProfile(c.id, p), 'บันทึกข้อมูลแล้ว')) router.push('/me');
  };
  return (
    <Box component="form" onSubmit={save} sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub="ชื่อ ตำแหน่ง และวันเริ่มงานเรามีแล้ว ขอเพิ่มเฉพาะที่ยังขาด">ข้อมูลของฉัน</PageTitle>
      <Box component="fieldset" disabled={!isActive(c)} sx={{ border: 0, p: 0, m: 0, display: 'grid', gap: 3 }}>
        <Section title="ติดต่อและฉุกเฉิน"><Box sx={grid}>
          <TextField required label="ชื่อเล่น" value={p.nickname} onChange={set('nickname')} />
          <TextField required label="ที่อยู่ปัจจุบัน" value={p.address} onChange={set('address')} />
          <TextField required label="ผู้ติดต่อฉุกเฉิน" value={p.emergencyName} onChange={set('emergencyName')} />
          <TextField required label="เบอร์ผู้ติดต่อฉุกเฉิน" value={p.emergencyPhone} onChange={set('emergencyPhone', (v) => digits(v, 10))} slotProps={{ htmlInput: { inputMode: 'tel', minLength: 9 } }} />
        </Box></Section>
        <Section title="สำหรับธุรการและ Payroll">
          <Typography variant="body2" color="text.secondary">ธุรการเห็นไซซ์และทะเบียนรถ ส่วนเลขบัญชีเต็มมีเพียง Payroll ที่เห็น</Typography>
          <Box sx={{ ...grid, mt: 2.5 }}>
            <TextField required select label="ไซซ์เสื้อ" value={p.shirtSize} onChange={set('shirtSize')}>{['S', 'M', 'L', 'XL', 'XXL'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
            <TextField required={site} label={site ? 'เบอร์รองเท้านิรภัย (EU)' : 'เบอร์รองเท้า (ไม่บังคับ)'} value={p.shoeSize} onChange={set('shoeSize', (v) => digits(v, 2))} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
            <TextField label="ทะเบียนรถ (ถ้าต้องการที่จอด)" value={p.carPlate} onChange={set('carPlate')} />
            <TextField required label="เลขบัญชีเงินเดือน" value={p.bankAccount} onChange={set('bankAccount', (v) => digits(v, 15))} slotProps={{ htmlInput: { inputMode: 'numeric', minLength: 10 } }} helperText="เดโมนี้กรุณาใช้เลขสมมติ" />
          </Box>
        </Section>
        <Button type="submit" variant="contained" size="large" sx={{ justifySelf: { sm: 'end' } }}>บันทึกข้อมูล</Button>
      </Box>
    </Box>
  );
}
