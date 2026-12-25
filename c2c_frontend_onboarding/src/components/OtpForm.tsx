'use client';
import { Box, Button, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useDemo } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';

/** กรอกรหัสที่ส่งไปทางอีเมล ใช้ทั้งจากลิงก์เชิญและหน้าเข้าสู่ระบบ */
export function OtpForm({ note, onVerify, onResend }: { note: string; onVerify: (code: string) => Promise<void>; onResend: () => Promise<unknown> }) {
  const run = useAction();
  const mailUrl = useDemo()?.mailUrl;
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await onVerify(code); } catch (err) {
      setCode('');
      setError(err instanceof Error ? err.message : 'ยืนยันไม่สำเร็จ');
    }
    setBusy(false);
  };
  return (
    <Box component="form" onSubmit={verify}>
      <Typography role="status" sx={{ mb: 2 }}>{note} รหัสใช้ได้ 10 นาที</Typography>
      {mailUrl && <Typography variant="body2" sx={{ bgcolor: color.goldSoft, borderRadius: 1, p: 1.5, mb: 2.5 }}>เดโมไม่ส่งอีเมลออกจริง ดูรหัสได้ที่ <Box component="a" href={mailUrl} target="_blank" rel="noreferrer" sx={{ color: 'inherit', fontWeight: 600 }}>กล่องอีเมลจำลอง</Box></Typography>}
      <TextField fullWidth autoFocus label="รหัส OTP 6 หลัก" value={code} error={Boolean(error)} helperText={error}
        onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }} slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code' } }} />
      <Button type="submit" fullWidth variant="contained" size="large" sx={{ mt: 2 }} disabled={code.length !== 6 || busy}>ยืนยัน</Button>
      <Button fullWidth sx={{ mt: 1 }} onClick={() => { setError(''); void run(onResend(), 'ส่งรหัสใหม่แล้ว รหัสเดิมใช้ไม่ได้'); }}>ส่งรหัสอีกครั้ง</Button>
    </Box>
  );
}
