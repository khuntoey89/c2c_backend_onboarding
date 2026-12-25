'use client';
import TuneIcon from '@mui/icons-material/Tune';
import { Box, Button, ListSubheader, MenuItem, Popover, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { addDays } from '@/domain/schedule';
import { demo, useDemo, useRole } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import { keyOf, useRoleOptions } from './useRoleOptions';

/** เครื่องมือสาธิต ไม่ใช่ส่วนของระบบ จึงแยกเป็นปุ่มลอยมุมจอ */
export function DemoBar() {
  const role = useRole();
  const info = useDemo();
  const run = useAction();
  const [typing, setTyping] = useState<string | null>(null);
  const { staffOptions, hireOptions, enter } = useRoleOptions();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const close = () => setAnchor(null);
  const today = info?.today;
  if (!info?.enabled || !today) return null;
  const move = (date: string) => { setTyping(null); void run(demo.setToday(date), ''); };
  // ระหว่างพิมพ์ปี ช่องวันที่ส่งค่าอย่าง 0002 ออกมาก่อน
  const pick = (date: string) => (date >= '2020' && date < '2100' ? move(date) : setTyping(date));

  return (
    <>
      <Button onClick={(e) => setAnchor(e.currentTarget)} aria-label="โหมดสาธิต" aria-haspopup="dialog"
        sx={{ position: 'fixed', right: { xs: 16, md: 24 }, bottom: { xs: 16, md: 24 }, zIndex: 1000, minHeight: 48, minWidth: 48, gap: 1, px: { xs: 1.5, md: 2.25 }, borderRadius: 6, bgcolor: color.ink, color: '#fff', boxShadow: '0 6px 18px rgb(31 32 48 / 0.28)', '&:hover': { bgcolor: '#35374B' } }}>
        <TuneIcon fontSize="small" /><Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>โหมดสาธิต</Box>
      </Button>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={close} anchorOrigin={{ vertical: 'top', horizontal: 'right' }} transformOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        slotProps={{ paper: { role: 'dialog', 'aria-label': 'โหมดสาธิต', sx: { mt: -1.5, width: 320, maxWidth: 'calc(100vw - 32px)', p: 2.5, borderRadius: 1.5, boxShadow: '0 12px 32px rgb(31 32 48 / 0.2)' } } }}>
        <Typography variant="h3" component="h2">โหมดสาธิต</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>สลับบทบาทและเลื่อนวันเพื่อดูระบบในช่วงต่าง ๆ</Typography>
        <TextField select fullWidth size="small" label="บทบาท" value={keyOf(role)} onChange={(e) => { close(); void enter(e.target.value); }}>
          <ListSubheader>พนักงานศุภาลัย</ListSubheader>
          {staffOptions.map((o) => <MenuItem key={o.key} value={o.key}>{o.label}</MenuItem>)}
          <ListSubheader>พนักงานใหม่</ListSubheader>
          {hireOptions.map((o) => <MenuItem key={o.key} value={o.key}>{o.label}</MenuItem>)}
        </TextField>
        <TextField fullWidth size="small" type="date" label="วันที่จำลอง" value={typing ?? today} onChange={(e) => pick(e.target.value)} slotProps={{ inputLabel: { shrink: true } }} sx={{ mt: 2.5 }} />
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1, mt: 1 }}>
          <Button variant="outlined" onClick={() => move(addDays(today, 1))}>+1 วัน</Button>
          <Button variant="outlined" onClick={() => move(addDays(today, 7))}>+7 วัน</Button>
        </Box>
        {info.mailUrl && <Button fullWidth component="a" href={info.mailUrl} target="_blank" rel="noreferrer" sx={{ mt: 2 }}>เปิดกล่องอีเมลจำลอง</Button>}
        <Button fullWidth color="error" sx={{ mt: 1 }} onClick={() => { close(); void run(demo.reset(), ''); }}>เริ่มข้อมูลเดโมใหม่</Button>
      </Popover>
    </>
  );
}
