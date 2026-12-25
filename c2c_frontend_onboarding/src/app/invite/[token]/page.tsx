'use client';
import { Button, Typography } from '@mui/material';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { Loading, Offline } from '@/components/AppShell';
import { OtpForm } from '@/components/OtpForm';
import { Message, Section } from '@/components/ui';
import { auth, useInvite } from '@/services';

export default function InvitePage() {
  const { token } = useParams<{ token: string }>();
  const { data: invite, isError, refetch } = useInvite(token);
  const router = useRouter();
  const run = useAction();
  const [sent, setSent] = useState(false);
  if (isError) return <Offline onRetry={() => void refetch()} />;
  if (invite === undefined) return <Loading />;
  if (!invite) return <Message title="ลิงก์นี้ใช้ไม่ได้" detail="ลิงก์อาจถูกเปลี่ยนใหม่แล้ว ดูอีเมลฉบับล่าสุดหรือติดต่อ HR" />;
  if (!invite.ready) return <Message title="ลิงก์ยังไม่เปิดใช้" detail="HR กำลังตรวจข้อมูลของคุณ ลิงก์จะใช้ได้เมื่อตรวจเสร็จ" />;
  const request = () => auth.requestInviteCode(token);
  return (
    <Section sx={{ maxWidth: 480, mx: 'auto', mt: { md: 4 } }}>
      <Typography variant="h1">ยินดีต้อนรับ คุณ{invite.name}</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>ตำแหน่ง {invite.position} ยืนยันตัวตนก่อนเริ่มเตรียมตัว</Typography>
      {sent ? <OtpForm note={`ส่งรหัสไปที่ ${invite.email} แล้ว`} onResend={request} onVerify={async (code) => { await auth.verifyInviteCode(token, code); router.push('/me'); }} /> : (
        <><Typography sx={{ mb: 2 }}>เราจะส่งรหัส 6 หลักไปที่ {invite.email}</Typography>
          <Button fullWidth variant="contained" size="large" onClick={async () => { if (await run(request(), '')) setSent(true); }}>ส่งรหัส OTP</Button></>
      )}
    </Section>
  );
}
