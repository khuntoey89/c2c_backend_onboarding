'use client';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import type { OnboardingCase, Workplace } from '@/domain/types';
import { type EmployeePatch, service, useOrgUnits } from '@/services';

export function EmployeeDialog({ c, onClose }: { c: OnboardingCase; onClose: () => void }) {
  const run = useAction();
  const { name, position, orgUnit, workplace, email, phone, employment } = c;
  const [p, setP] = useState<Required<EmployeePatch>>({ name, position, orgUnit, workplace, email, phone, employment });
  const units = useOrgUnits();
  const locked = Boolean(c.reviewedOn);
  const set = (k: keyof EmployeePatch) => (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(service.updateEmployee(c.id, p), 'บันทึกข้อมูลแล้ว')) onClose();
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={save}>
        <DialogTitle>แก้ข้อมูลพนักงาน</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">{locked ? 'สร้างงานไปแล้ว จึงแก้ได้เฉพาะชื่อและช่องทางติดต่อ' : 'วันเริ่มงานแก้ที่ปุ่ม "เลื่อนวันเริ่มงาน"'}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2, mt: 2 }}>
            <TextField required label="ชื่อ" value={p.name} onChange={set('name')} />
            <TextField required disabled={locked} label="ตำแหน่ง" value={p.position} onChange={set('position')} />
            <TextField select disabled={locked} label="หน่วยงาน" value={p.orgUnit} onChange={set('orgUnit')}>{units.map((u) => <MenuItem key={u.name} value={u.name}>{u.name}</MenuItem>)}</TextField>
            <TextField select disabled={locked} label="สถานที่ทำงาน" value={p.workplace} onChange={(e) => setP({ ...p, workplace: e.target.value as Workplace })}><MenuItem value="office">สำนักงาน</MenuItem><MenuItem value="site">ไซต์งาน</MenuItem></TextField>
            <TextField required type="email" label="อีเมล" value={p.email} onChange={set('email')} />
            <TextField required label="เบอร์โทร" value={p.phone} onChange={set('phone')} slotProps={{ htmlInput: { inputMode: 'tel' } }} />
            <TextField required disabled={locked} label="ประเภทการจ้าง" value={p.employment} onChange={set('employment')} />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose}>กลับ</Button><Button type="submit" variant="contained">บันทึก</Button></DialogActions>
      </Box>
    </Dialog>
  );
}
