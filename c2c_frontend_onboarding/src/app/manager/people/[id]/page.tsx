'use client';
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { Box, Button, Typography } from '@mui/material';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { GoalsSection } from '@/components/Goals';
import { BuddyPicker, RoundReviews, Teaching } from '@/components/manager';
import { RequestsSection } from '@/components/Requests';
import { TaskRow } from '@/components/TaskActions';
import { CasePill, PageTitle, Pill, ProgressBar, Row, Section } from '@/components/ui';
import { DEPARTMENT } from '@/domain/labels';
import { taskProgress } from '@/domain/progress';
import { formatShort, probationEnd, relativeLabel } from '@/domain/schedule';
import { canEvaluate, caseStatus, isActive } from '@/domain/status';
import type { Department } from '@/domain/types';
import { useCases, useToday } from '@/services';

export default function TeamMemberPage() {
  const { id } = useParams<{ id: string }>();
  const c = useCases().find((x) => x.id === id);
  const today = useToday();
  if (!c) return <PageTitle sub="คนนี้อาจอยู่หน่วยงานอื่น">ไม่พบพนักงานในทีมของคุณ</PageTitle>;
  const mine = c.tasks.filter((t) => t.department === 'manager' && t.templateId !== 'mgr-buddy');
  const others = (Object.keys(DEPARTMENT) as Department[]).filter((d) => d !== 'manager' && c.tasks.some((t) => t.department === d));
  return (
    <>
      <PageTitle sub={`${c.position} · เริ่มงาน ${formatShort(c.startDate)}${isActive(c) ? ` · ${relativeLabel(c.startDate, today)}` : ''}`}
        action={canEvaluate(c, today) ? <Button component={Link} href={`/manager/evaluate/${c.id}`} variant="contained">ประเมินภายใน {formatShort(probationEnd(c.startDate))}</Button> : <CasePill status={caseStatus(c)} />}>{c.name}</PageTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <GoalsSection c={c} as="manager" />
          <RequestsSection c={c} as="manager" />
          <RoundReviews key={c.id} c={c} />
        </Box>
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <Section title="งานเตรียมรับคนของคุณ" icon={ChecklistOutlined}>
            <Box sx={{ my: 1.5 }}>{isActive(c) ? <BuddyPicker c={c} /> : <Typography>Buddy: {c.buddy ?? 'ไม่ได้เลือก'}</Typography>}</Box>
            {mine.map((t) => <TaskRow key={t.id} caseId={c.id} task={t} locked={!isActive(c)} />)}
          </Section>

          <Teaching key={c.id} c={c} />
          <Section title="ทุกฝ่ายเตรียมถึงไหน" icon={GroupsOutlined}>
            {others.map((d) => {
              const p = taskProgress(c.tasks.filter((t) => t.department === d));
              const blocked = c.tasks.filter((t) => t.department === d && t.status === 'blocked');
              return <Row key={d}><Box sx={{ flex: '1 1 130px' }}><Typography>{DEPARTMENT[d]}</Typography>{blocked.map((t) => <Typography key={t.id} variant="body2" color="error">{t.title}: {t.blockedReason}</Typography>)}</Box><ProgressBar value={p} label={DEPARTMENT[d]} text={`${p.done} จาก ${p.total}`} /></Row>;
            })}
          </Section>
          <Section title="บทเรียน" icon={AutoStoriesOutlined}>
            {c.tasks.filter((t) => t.training).map((t) => <Row key={t.id}><Typography sx={{ flex: 1 }}>{t.title}</Typography><Pill tone={t.status === 'done' ? 'good' : 'quiet'}>{t.status === 'done' ? 'ผ่าน' : 'ยังไม่ผ่าน'}</Pill></Row>)}
          </Section>
        </Box>
      </Box>
    </>
  );
}
