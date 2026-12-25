'use client';
import AccountBalanceWalletOutlined from '@mui/icons-material/AccountBalanceWalletOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ComputerOutlined from '@mui/icons-material/ComputerOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import HealthAndSafetyOutlined from '@mui/icons-material/HealthAndSafetyOutlined';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import { Box, Button, ButtonBase, Divider, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { CityScene } from '@/components/CityScene';
import { homeOf } from '@/components/nav';
import { OtpForm } from '@/components/OtpForm';
import { type RoleOption, useRoleOptions } from '@/components/useRoleOptions';
import { auth, useDemo } from '@/services';
import { color } from '@/theme/theme';

type Side = 'staff' | 'hire';
const ICONS: Record<string, typeof GroupsOutlined> = {
  hr: BadgeOutlined, manager: GroupsOutlined, 'team:it': ComputerOutlined, 'team:ga': Inventory2Outlined,
  'team:payroll': AccountBalanceWalletOutlined, 'team:training': SchoolOutlined, 'team:safety': HealthAndSafetyOutlined,
};

function StaffLogin() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try { router.push(homeOf(await auth.login(email, password))); } catch (err) {
      setPassword('');
      setError(err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ');
      setBusy(false);
    }
  };
  return (
    <Box component="form" onSubmit={submit} sx={{ display: 'grid', gap: 2 }}>
      <TextField required type="email" label="อีเมลบริษัท" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      <TextField required type="password" label="รหัสผ่าน" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <Typography role="alert" color="error" variant="body2">{error}</Typography>}
      <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 52, fontSize: 16 }}>เข้าสู่ระบบ</Button>
    </Box>
  );
}

function HireLogin() {
  const router = useRouter();
  const run = useAction();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const request = () => auth.requestCode(email);
  // ไม่บอกว่าอีเมลนี้มีในระบบหรือไม่ เพื่อไม่ให้คนอื่นเดาได้ว่าใครกำลังจะเริ่มงาน
  if (sent) return (
    <Box>
      <OtpForm note={`ถ้า ${email} มีอยู่ในระบบ เราส่งรหัสไปให้แล้ว`} onResend={request} onVerify={async (code) => router.push(homeOf(await auth.verifyCode(email, code)))} />
      <Button fullWidth onClick={() => setSent(false)}>ใช้อีเมลอื่น</Button>
    </Box>
  );
  return (
    <Box component="form" onSubmit={async (e: FormEvent) => { e.preventDefault(); if (await run(request(), '')) setSent(true); }} sx={{ display: 'grid', gap: 2 }}>
      <TextField required type="email" label="อีเมลที่ให้ไว้กับ HR" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} helperText="เข้าครั้งแรกให้เปิดจากลิงก์ในอีเมลเชิญ" />
      <Button type="submit" variant="contained" sx={{ minHeight: 52, fontSize: 16 }}>ส่งรหัสเข้าสู่ระบบ</Button>
    </Box>
  );
}

function DemoChoice({ option, onPick }: { option: RoleOption; onPick: () => void }) {
  const Icon = ICONS[option.key];
  return (
    <ButtonBase onClick={onPick} sx={{ font: 'inherit',
      display: 'flex', justifyContent: 'flex-start', gap: 1.25, px: 1.75, minHeight: 46, textAlign: 'left', borderRadius: 1, bgcolor: '#fff', border: `1px solid ${color.line}`,
      '&:hover': { borderColor: color.gold, bgcolor: color.goldSoft }, '&.Mui-focusVisible': { outline: `3px solid ${color.goldDark}`, outlineOffset: 2 },
    }}>
      {Icon && <Icon sx={{ color: color.goldDark, fontSize: 20 }} />}
      <Box component="span" sx={{ fontSize: 15, lineHeight: 1.35 }}>{option.label}</Box>
      {option.detail && <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 'auto', textAlign: 'right' }}>{option.detail}</Typography>}
    </ButtonBase>
  );
}

function SignInNotice() {
  return useSearchParams().has('signin') ? <Typography role="status" sx={{ bgcolor: color.goldSoft, borderRadius: 1, p: 1.5, mt: 2 }}>เข้าสู่ระบบก่อนเปิดหน้านั้น ถ้าไม่ได้ใช้งานนานระบบจะออกให้อัตโนมัติ</Typography> : null;
}

export default function Login() {
  const { staffOptions, hireOptions, enter } = useRoleOptions();
  const demo = useDemo()?.enabled;
  const [side, setSide] = useState<Side>('staff');
  const staff = side === 'staff';

  return (
    <Box component="main" sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, gridTemplateRows: { xs: '200px 1fr', md: '1fr' }, minHeight: '100dvh', bgcolor: '#fff' }}>
      <Box sx={{ position: 'relative', overflow: 'hidden', order: { md: 2 } }}>
        <CityScene />
        <Typography sx={{ position: 'absolute', top: { xs: 20, md: '9%' }, left: { xs: 20, md: '9%' }, color: color.ink, fontSize: { xs: 22, md: 'clamp(30px, 3.2vw, 46px)' }, fontWeight: 600, lineHeight: 1.45 }}>ทุกฝ่ายพร้อม<br />ก่อนน้องใหม่มาถึง</Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', px: { xs: 2.5, sm: 5, lg: 8 }, py: { xs: 3, md: 4 } }}>
        <Box>
          <Box sx={{ fontFamily: 'var(--font-wordmark)', fontSize: 36, fontWeight: 700, color: '#A87B34', lineHeight: 1.1 }}>Supalai</Box>
          <Typography variant="body2" color="text.secondary">ระบบดูแลพนักงานใหม่</Typography>
        </Box>

        <Box sx={{ width: '100%', maxWidth: 420, m: 'auto', py: 3 }}>
          <Typography variant="h1">เข้าสู่ระบบ</Typography>
          <Suspense><SignInNotice /></Suspense>
          <ToggleButtonGroup exclusive fullWidth value={side} aria-label="ประเภทผู้ใช้" onChange={(_, v: Side | null) => v && setSide(v)}
            sx={{
              mt: 2, mb: 3, p: 0.5, bgcolor: color.graySoft, borderRadius: 1.25,
              '& .MuiToggleButton-root': { border: 0, minHeight: 44, fontSize: 15, color: color.muted, borderRadius: '8px !important', textTransform: 'none' },
              '& .MuiToggleButton-root.Mui-selected, & .MuiToggleButton-root.Mui-selected:hover': { bgcolor: '#fff', color: color.ink, boxShadow: '0 1px 3px rgb(31 32 48 / 0.16)' },
            }}>
            <ToggleButton value="staff">พนักงานศุภาลัย</ToggleButton>
            <ToggleButton value="hire">พนักงานใหม่</ToggleButton>
          </ToggleButtonGroup>
          {staff ? <StaffLogin /> : <HireLogin />}

          {demo && (
            <Box component="section" aria-labelledby="demo-title">
              <Divider sx={{ my: 2.5 }}><Typography id="demo-title" component="h2" variant="body2" color="text.secondary">เข้าแบบสาธิต ไม่ต้องใช้รหัส</Typography></Divider>
              <Box sx={{ display: 'grid', gridTemplateColumns: staff ? '1fr 1fr' : '1fr', gap: 1, '& > :last-child:nth-of-type(odd)': { gridColumn: '1 / -1' } }}>
                {(staff ? staffOptions : hireOptions).map((o) => <DemoChoice key={o.key} option={o} onPick={() => void enter(o.key)} />)}
              </Box>
            </Box>
          )}
        </Box>
        {demo && <Typography variant="body2" color="text.secondary">เว็บสาธิต ข้อมูลทั้งหมดสมมติขึ้น</Typography>}
      </Box>
    </Box>
  );
}
