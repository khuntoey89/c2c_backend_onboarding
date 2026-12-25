'use client';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import LogoutOutlined from '@mui/icons-material/LogoutOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsNoneOutlined from '@mui/icons-material/NotificationsNoneOutlined';
import { Avatar, Badge, Box, Divider, IconButton, ListItemButton, Popover, Typography } from '@mui/material';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { roleLabel } from '@/domain/labels';
import { type Notice, noticesFor } from '@/domain/notifications';
import type { Role } from '@/domain/types';
import { auth, useCases, useRole, useToday } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import { activeHref, homeOf, linksOf, type NavLink, noticesAt } from './nav';
import { AlertCount } from './ui';

export const HEADER_HEIGHT = 64;

export function Wordmark() {
  const role = useRole();
  return <Box component={Link} href={role ? homeOf(role) : '/'} sx={{ fontFamily: 'var(--font-wordmark)', fontSize: 40, fontWeight: 700, color: '#A87B34', textDecoration: 'none', lineHeight: `${HEADER_HEIGHT}px` }}>Supalai</Box>;
}

/** ทางกลับไปเมนูหลัก มีเฉพาะหน้าย่อย */
function BackLink({ links, path }: { links: NavLink[]; path: string }) {
  const at = links.find((l) => l.href === activeHref(links, path));
  if (!at || at.href === path) return null;
  return (
    <Box component={Link} href={at.href} sx={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, ml: -0.75, color: color.goldDark, fontWeight: 500, textDecoration: 'none', whiteSpace: 'nowrap', '&:hover': { textDecoration: 'underline' } }}>
      <ChevronLeft sx={{ fontSize: 22 }} />{at.label}
    </Box>
  );
}

function HireMenu({ links, path, notices }: { links: NavLink[]; path: string; notices: Notice[] }) {
  const nav = useRef<HTMLElement>(null);
  // มือถือแสดงเมนูไม่ครบ เลื่อนเมนูที่เปิดอยู่มาไว้กลางแถบ
  useEffect(() => {
    const on = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (on) nav.current!.scrollLeft = on.offsetLeft - (nav.current!.clientWidth - on.offsetWidth) / 2;
  }, [path]);
  return (
    <Box ref={nav} component="nav" aria-label="เมนูหลัก" sx={{ position: 'relative', display: 'flex', gap: { xs: 2.25, md: 2.25, lg: 3 }, overflowX: 'auto', scrollbarWidth: 'none', order: { xs: 3, md: 0 }, width: { xs: '100%', md: 'auto' }, mx: { md: 'auto' }, alignSelf: 'stretch' }}>
      {links.map((l) => {
        const active = activeHref(links, path) === l.href;
        return (
          <Box key={l.href} component={Link} href={l.href} aria-current={active ? 'page' : undefined}
            sx={{ display: 'flex', alignItems: 'center', minHeight: 44, whiteSpace: 'nowrap', textDecoration: 'none', fontSize: { xs: 14, md: 15 }, color: active ? color.goldDark : 'text.primary', fontWeight: active ? 600 : 400, borderBlock: '3px solid transparent', borderBottomColor: active ? color.goldDark : 'transparent', '&:hover': { color: color.goldDark } }}>
            {l.label}
            {/* หน้าแรกมีแค่ข่าวนับถอยหลังวันเริ่มงาน ไม่ใช่เรื่องที่ต้องจัดการ */}
            {l.href !== '/me' && <AlertCount count={noticesAt(links, l.href, notices)} sx={{ ml: 0.75 }} />}
          </Box>
        );
      })}
    </Box>
  );
}

function Account({ role, name }: { role: Role; name: string }) {
  const cases = useCases();
  const today = useToday();
  const run = useAction();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const notices = noticesFor(role, cases, today);
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, md: 1 }, ml: 'auto' }}>
      <IconButton aria-label={`การแจ้งเตือน ${notices.length} รายการ`} onClick={(e) => setAnchor(e.currentTarget)}>
        <Badge badgeContent={notices.length} color="error"><NotificationsNoneOutlined /></Badge>
      </IconButton>
      <Divider orientation="vertical" flexItem sx={{ my: 1.25, mx: { xs: 0.5, md: 1 } }} />
      <Avatar aria-hidden sx={{ width: 36, height: 36, bgcolor: color.goldSoft, color: color.goldDark, fontSize: 16, fontWeight: 600 }}>{name.replace(/^ฝ่าย/, '').match(/[ก-ฮA-Z]/)?.[0]}</Avatar>
      <Typography noWrap sx={{ fontWeight: 500, display: { xs: 'none', sm: 'block' } }}>{name}</Typography>
      <IconButton aria-label="ออกจากระบบ" title="ออกจากระบบ" onClick={() => void run(auth.logout(), '')}><LogoutOutlined fontSize="small" /></IconButton>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { width: 360, maxWidth: 'calc(100vw - 32px)', maxHeight: '70vh', border: `1px solid ${color.line}`, borderRadius: 1.5, boxShadow: '0 8px 24px rgb(31 32 48 / 0.1)' } } }}>
        <Typography variant="h3" component="h2" sx={{ px: 2, pt: 2, pb: 1 }}>การแจ้งเตือน</Typography>
        {notices.length === 0 && <Typography variant="body2" sx={{ px: 2, pb: 2 }}>ไม่มีเรื่องที่ต้องจัดการตอนนี้</Typography>}
        {notices.map((n) => (
          <ListItemButton key={n.id} component={Link} href={n.href} onClick={() => setAnchor(null)} sx={{ display: 'block', py: 1.25, borderTop: `1px solid ${color.line}` }}>
            {n.who && <Typography sx={{ fontWeight: 500 }}>{n.who}</Typography>}
            <Typography variant="body2" color={n.who ? 'text.secondary' : undefined}>{n.what}</Typography>
          </ListItemButton>
        ))}
      </Popover>
    </Box>
  );
}

/** ทีมภายในใช้เมนูด้านข้าง (ส่ง onMenu มา) พนักงานใหม่ใช้เมนูในแถบนี้ */
export function Header({ onMenu }: { onMenu?: () => void }) {
  const current = useRole();
  const cases = useCases();
  const today = useToday();
  const path = usePathname();
  // คนที่เปิดลิงก์เชิญอาจไม่ใช่คนที่เข้าระบบค้างไว้
  const role = path.startsWith('/invite') ? null : current;
  const links = linksOf(role);

  return (
    <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 20, bgcolor: '#fff', borderBottom: `1px solid ${color.line}` }}>
      <Box sx={{ maxWidth: onMenu ? undefined : 1200, mx: 'auto', px: { xs: 2, md: 3 }, display: 'flex', flexWrap: { xs: onMenu ? 'nowrap' : 'wrap', md: 'nowrap' }, alignItems: 'center', columnGap: { xs: 1, md: 3 }, minHeight: HEADER_HEIGHT }}>
        {onMenu && <IconButton aria-label="เปิดเมนู" onClick={onMenu} sx={{ display: { md: 'none' }, ml: -1 }}><MenuIcon /></IconButton>}
        {onMenu ? <BackLink links={links} path={path} /> : <Wordmark />}
        {role?.kind === 'hire' && <HireMenu links={links} path={path} notices={noticesFor(role, cases, today)} />}
        {role && <Account role={role} name={role.kind === 'hire' ? cases[0]?.name ?? '' : roleLabel(role)} />}
      </Box>
    </Box>
  );
}
