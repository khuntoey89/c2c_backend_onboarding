'use client';
import type { SvgIconComponent } from '@mui/icons-material';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, ButtonBase, LinearProgress, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';
import { useReceive } from '@/components/hr/useReceive';
import { CasePill, DataTable, PageTitle, Pill, ProgressBar, Row, Section, Stats } from '@/components/ui';
import { unresolvedIssues } from '@/domain/followups';
import { DEPARTMENT } from '@/domain/labels';
import { type Notice, noticesFor } from '@/domain/notifications';
import { caseProgress, taskProgress } from '@/domain/progress';
import { toAnswer } from '@/domain/requests';
import { diffDays, formatShort, relativeLabel } from '@/domain/schedule';
import { approvedDocs, caseStatus, isActive } from '@/domain/status';
import { isOverdue, isStuck } from '@/domain/tasks';
import type { Department } from '@/domain/types';
import { useCases, useToday } from '@/services';
import { color } from '@/theme/theme';

/** จัดกลุ่มตามสิ่งที่ HR ต้องทำ กลุ่มแรกกระทบวันเริ่มงานจึงเร่งด่วนกว่า */
const GROUPS: { title: string; icon: SvgIconComponent; urgent?: boolean; match: (key: string) => boolean }[] = [
  { title: 'งานช้าและวันเริ่มงาน', icon: EventBusyOutlined, urgent: true, match: (k) => !/-(new|docs|contract|confirm|ask|issue-\d+)$/.test(k) },
  { title: 'ข้อมูลและเอกสาร', icon: FactCheckOutlined, match: (k) => /-(new|docs|contract)$/.test(k) },
  { title: 'ติดตามและประเมิน', icon: ForumOutlined, match: (k) => /-(confirm|ask|issue-\d+)$/.test(k) },
];
function NoticeGroup({ title, icon, urgent, notices }: { title: string; icon: SvgIconComponent; urgent?: boolean; notices: Notice[] }) {
  return (
    <Section title={title} icon={icon} count={`${notices.length} เรื่อง`} urgent={urgent}>
      <Box component="ul" sx={{ m: 0, my: -1, p: 0, listStyle: 'none' }}>
        {notices.map((n, i) => (
          <Box component="li" key={n.id} sx={{ borderTop: i ? `1px solid ${color.line}` : 0 }}>
            <ButtonBase component={Link} href={n.href} sx={{ width: '100%', justifyContent: 'space-between', gap: 1, textAlign: 'left', py: 1.25, px: 1, mx: -1, boxSizing: 'content-box', borderRadius: 1, '&:hover, &.Mui-focusVisible': { bgcolor: color.goldSoft } }}>
              <Box><Typography variant="h3" component="p">{n.who}</Typography><Typography variant="body2" color="text.secondary">{n.what}</Typography></Box>
              <ChevronRight sx={{ color: color.goldDark }} />
            </ButtonBase>
          </Box>
        ))}
      </Box>
    </Section>
  );
}

/** ใกล้เริ่มงาน = ภายใน 14 วัน */
const SOON_DAYS = 14;

export default function HrPage() {
  const cases = useCases().filter(isActive).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const today = useToday();
  const receive = useReceive();
  const notices = noticesFor({ kind: 'hr' }, cases, today);
  const tasks = cases.flatMap((c) => c.tasks);
  const late = tasks.filter((t) => isOverdue(t, today)).length;
  const docs = cases.flatMap((c) => c.documents).filter((d) => d.status === 'pending').length;
  const asks = cases.reduce((n, c) => n + toAnswer(c, 'hr').length + unresolvedIssues(c).length, 0);
  const started = cases.filter((c) => c.checkedInOn).length;
  const soon = cases.filter((c) => !c.checkedInOn && diffDays(today, c.startDate) <= SOON_DAYS).reverse();
  const departments = (Object.keys(DEPARTMENT) as Department[]).map((d) => {
    const own = tasks.filter((t) => t.department === d);
    return { d, progress: taskProgress(own), stuck: own.filter((t) => isStuck(t, today)).length };
  }).filter((x) => x.progress.total > 0);
  const groups = GROUPS.map((g) => ({ ...g, notices: notices.filter((n) => g.match(n.id)) })).filter((g) => g.notices.length);
  return (
    <>
      <PageTitle action={receive && <Button variant="outlined" onClick={receive}>จำลองรับคนจาก Manpower</Button>}>ภาพรวมพนักงานใหม่</PageTitle>
      <Stats items={[
        { label: 'กำลังดูแล', value: String(cases.length), unit: 'คน', hint: `เริ่มงานแล้ว ${started} · ยังไม่เริ่ม ${cases.length - started}`, icon: PeopleAltOutlined, href: '/hr/people' },
        { label: 'งานเกินกำหนด', value: String(late), unit: 'งาน', hint: late ? 'ดูแยกตามฝ่าย' : 'ทุกฝ่ายตรงเวลา', icon: EventBusyOutlined, href: '/hr/reports', alert: late > 0 },
        { label: 'เอกสารรอตรวจ', value: String(docs), unit: 'รายการ', hint: 'ตรวจแล้วแจ้งพนักงานทันที', icon: FactCheckOutlined, href: '/hr/documents' },
        { label: 'รอ HR ตอบ', value: String(asks), unit: 'เรื่อง', hint: 'คำขอและปัญหาที่แจ้ง', icon: ForumOutlined, href: '/hr/evaluations' },
      ]} />

      <Typography variant="h2" sx={{ mb: 1.5 }}>ต้องจัดการ {notices.length} เรื่อง</Typography>
      {notices.length === 0 && <Typography color="text.secondary" sx={{ mb: 3 }}>ตอนนี้ไม่มีเรื่องที่รอ HR</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: `repeat(${groups.length || 1}, minmax(0, 1fr))` }, gap: 2, mb: 3, alignItems: 'start' }}>{groups.map((g) => <NoticeGroup key={g.title} title={g.title} icon={g.icon} urgent={g.urgent} notices={g.notices} />)}</Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 3, mb: 3 }}>
        <Section title="งานของแต่ละฝ่าย" icon={GroupsOutlined}>
          {departments.map(({ d, progress, stuck }) => (
            <Box key={d} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '150px 1fr 60px 84px' }, columnGap: 2, rowGap: 0.75, alignItems: 'center', py: 1 }}>
              <Typography sx={{ fontWeight: 500 }}>{DEPARTMENT[d]}</Typography>
              <LinearProgress variant="determinate" aria-label={`งานที่เสร็จของ${DEPARTMENT[d]}`} value={progress.percent} color={progress.done === progress.total ? 'success' : 'primary'} sx={{ height: 8, borderRadius: 4, bgcolor: color.graySoft, order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' } }} />
              <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums', display: { xs: 'none', sm: 'block' }, textAlign: 'right' }}>{progress.done}/{progress.total}</Typography>
              <Box sx={{ textAlign: 'right' }}>{stuck > 0 ? <Pill tone="bad">ค้าง {stuck}</Pill> : <Typography variant="body2" color="text.secondary">{progress.done === progress.total ? 'ครบแล้ว' : 'ตามกำหนด'}</Typography>}</Box>
            </Box>
          ))}
        </Section>
        <Section title="ใกล้เริ่มงาน" icon={EventAvailableOutlined} count={soon.length ? `${soon.length} คน` : undefined}>
          {soon.length === 0 && <Typography color="text.secondary">ไม่มีคนเริ่มงานใน {SOON_DAYS} วันนี้</Typography>}
          {soon.map((c) => (
            <Row key={c.id}>
              <Box sx={{ flex: '1 1 160px' }}><MuiLink component={Link} href={`/hr/people/${c.id}`} variant="h3" sx={{ color: 'text.primary' }} underline="hover">{c.name}</MuiLink><Typography variant="body2" color="text.secondary">{formatShort(c.startDate)} · {relativeLabel(c.startDate, today)}</Typography></Box>
              <CasePill status={caseStatus(c)} />
            </Row>
          ))}
        </Section>
      </Box>

      <Section title="ความคืบหน้ารายคน" icon={PeopleAltOutlined}>
        <DataTable rows={cases.filter((c) => c.reviewedOn)} rowKey={(c) => c.id} empty="ยังไม่มีคนที่ยืนยันข้อมูลแล้ว" columns={[
          { label: 'ชื่อ', minWidth: 180, render: (c) => <><MuiLink component={Link} href={`/hr/people/${c.id}`} sx={{ color: color.goldDark, fontWeight: 500 }}>{c.name}</MuiLink><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{relativeLabel(c.startDate, today)}</Typography></> },
          { label: 'ความคืบหน้า', minWidth: 150, render: (c) => <ProgressBar value={caseProgress(c)} label={`ความคืบหน้าของ ${c.name}`} /> },
          { label: 'เอกสารผ่าน', render: (c) => `${approvedDocs(c)}/${c.documents.length}` },
          { label: 'ฝ่ายที่มีงานค้าง', render: (c) => { const stuck = [...new Set(c.tasks.filter((t) => isStuck(t, today)).map((t) => DEPARTMENT[t.department]))]; return stuck.length ? <Box component="span" sx={{ color: color.red }}>{stuck.join(', ')}</Box> : <Box component="span" sx={{ color: color.muted }}>ไม่มี</Box>; } },
        ]} />
      </Section>
    </>
  );
}
