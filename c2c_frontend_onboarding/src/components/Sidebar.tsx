'use client';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AssessmentOutlined from '@mui/icons-material/AssessmentOutlined';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import SpaceDashboardOutlined from '@mui/icons-material/SpaceDashboardOutlined';
import { Box, Drawer } from '@mui/material';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { noticesFor } from '@/domain/notifications';
import { useCases, useRole, useToday } from '@/services';
import { color } from '@/theme/theme';
import { Wordmark } from './Header';
import { activeHref, linksOf, noticesAt, unitHref } from './nav';
import { AlertCount } from './ui';

const ICONS: Record<string, typeof GroupsOutlined> = {
  ภาพรวม: SpaceDashboardOutlined, พนักงานใหม่: PeopleAltOutlined, ขั้นตอน: AccountTreeOutlined, แม่แบบงาน: ChecklistOutlined,
  เอกสาร: DescriptionOutlined, อบรม: SchoolOutlined, ติดตามและประเมิน: RateReviewOutlined, รายงาน: AssessmentOutlined, ตั้งค่า: SettingsOutlined,
  ทีมของฉัน: GroupsOutlined,
};
const WIDTH = 236;

function Menu({ onNavigate }: { onNavigate?: () => void }) {
  const role = useRole();
  const cases = useCases();
  const today = useToday();
  const notices = role ? noticesFor(role, cases, today) : [];
  const path = usePathname();
  const unitParam = useSearchParams().get('unit');
  const links = linksOf(role);
  const active = activeHref(links, path);
  const units = role?.kind === 'manager' ? role.orgUnits : [];
  const unit = unitParam ?? cases.find((c) => path.endsWith(`/${c.id}`))?.orgUnit;
  const item = (on: boolean) => ({
    display: 'flex', alignItems: 'center', gap: 1.5, px: 2, minHeight: 44, borderRadius: 1, textDecoration: 'none', fontSize: 15,
    color: 'text.primary', bgcolor: on ? color.goldActive : 'transparent', fontWeight: on ? 600 : 400, '&:hover': { bgcolor: on ? color.goldActive : '#fff' },
  });
  return (
    <Box sx={{ minHeight: '100%', bgcolor: color.header, px: 1.5, pb: 3 }}>
      <Box sx={{ mx: -1.5, px: 3.5, borderBottom: `1px solid ${color.line}` }}><Wordmark /></Box>
      <Box component="nav" aria-label="เมนูหลัก" onClick={onNavigate} sx={{ display: 'grid', gap: 0.25, mt: 2 }}>
        {links.map((l) => {
          const Icon = ICONS[l.label] ?? ChecklistOutlined;
          const on = l.href === active && !(units.length && unit);
          return <Box key={l.href} component={Link} href={l.href} aria-current={on ? 'page' : undefined} sx={item(on)}><Icon sx={{ fontSize: 20 }} />{l.label}<AlertCount count={noticesAt(links, l.href, notices)} sx={{ ml: 'auto' }} /></Box>;
        })}
        {units.map((u) => {
          const on = u === unit;
          return <Box key={u} component={Link} href={unitHref(u)} aria-current={on ? 'page' : undefined} sx={{ ...item(on), pl: 6, py: 1, fontSize: 14, lineHeight: 1.4 }}>{u}<AlertCount count={role ? noticesFor(role, cases.filter((c) => c.orgUnit === u), today).length : 0} sx={{ ml: 'auto' }} /></Box>;
        })}
      </Box>
    </Box>
  );
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'block' }, width: WIDTH, flexShrink: 0, bgcolor: color.header, borderRight: `1px solid ${color.line}` }}>
        <Box sx={{ position: 'sticky', top: 0, maxHeight: '100vh', overflowY: 'auto' }}><Menu /></Box>
      </Box>
      <Drawer open={open} onClose={onClose} sx={{ display: { md: 'none' } }} slotProps={{ paper: { sx: { width: WIDTH } } }}><Menu onNavigate={onClose} /></Drawer>
    </>
  );
}
