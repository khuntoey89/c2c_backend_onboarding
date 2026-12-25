'use client';
import { Box, Button, CircularProgress, CssBaseline, ThemeProvider, Typography } from '@mui/material';
import { QueryClientProvider } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { queryClient, useWorkspace } from '@/services';
import { theme } from '@/theme/theme';
import { ActionProvider } from './ActionProvider';
import { DemoBar } from './DemoBar';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

const Main = ({ children }: { children: ReactNode }) => <Box component="main" sx={{ maxWidth: 1200, mx: 'auto', px: { xs: 2, md: 3 }, pt: { xs: 3, md: 4 }, pb: 12 }}>{children}</Box>;

export function Loading() {
  return <Box role="status" sx={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}><CircularProgress aria-label="กำลังโหลด" /></Box>;
}
export function Offline({ onRetry }: { onRetry: () => void }) {
  return (
    <Box role="alert" sx={{ maxWidth: 460, mx: 'auto', textAlign: 'center', py: 12, px: 2 }}>
      <Typography variant="h1">เชื่อมต่อระบบไม่ได้</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>ข้อมูลที่บันทึกแล้วยังอยู่ครบ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง</Typography>
      <Button variant="contained" onClick={onRetry}>ลองอีกครั้ง</Button>
    </Box>
  );
}

/** แสดงหน้าภายในหลังรู้แล้วว่าใครเข้าระบบอยู่ ถ้าไม่มีหรือหมดเวลาพากลับไปหน้าเข้าสู่ระบบ */
function Frame({ children }: { children: ReactNode }) {
  const { data, isError, refetch } = useWorkspace();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => { if (data === null) router.replace('/?signin=1'); }, [data, router]);
  if (isError && !data) return <Offline onRetry={() => void refetch()} />;
  if (!data) return <Loading />;
  if (data.role.kind === 'hire') return <><Header /><Main>{children}</Main></>;
  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <Box sx={{ flex: 1, minWidth: 0 }}><Header onMenu={() => setOpen(true)} /><Main>{children}</Main></Box>
    </Box>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const page = path === '/' ? children : path.startsWith('/invite') ? <><Header /><Main>{children}</Main><DemoBar /></> : <><Frame>{children}</Frame><Box data-screen-only><DemoBar /></Box></>;
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}><ActionProvider>{page}</ActionProvider></QueryClientProvider>
    </ThemeProvider>
  );
}
