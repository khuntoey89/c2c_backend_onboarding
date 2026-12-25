'use client';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import StarRounded from '@mui/icons-material/StarRounded';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined';
import { Box, Chip, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { EvaluationResult } from '@/components/Evaluation';
import { GoalBar, HEALTH } from '@/components/Goals';
import { Issue, RoundPill } from '@/components/hr/FollowUpTab';
import { RequestCard } from '@/components/Requests';
import { DataTable, PageTitle, Pill, Row, Section, Stats } from '@/components/ui';
import { FOLLOW_UP_DAYS, followUpOf, roundDate, roundState, surveyScore, unresolvedIssues } from '@/domain/followups';
import { type GoalHealth, goalHealth, lastReport } from '@/domain/goals';
import { toAnswer } from '@/domain/requests';
import { dayNumber, formatShort, probationEnd } from '@/domain/schedule';
import { canEvaluate, isActive } from '@/domain/status';
import type { FollowUpDay, OnboardingCase } from '@/domain/types';
import { useCases, useToday } from '@/services';
import { color } from '@/theme/theme';

const FILTERS: { text: string; states: GoalHealth[] }[] = [
  { text: 'ทั้งหมด', states: ['blocked', 'late', 'quiet', 'waiting', 'onTrack', 'planned', 'confirmed'] },
  { text: 'ติดปัญหา', states: ['blocked'] }, { text: 'ช้า', states: ['late', 'quiet'] }, { text: 'รอหัวหน้ายืนยัน', states: ['waiting'] },
  { text: 'ตรงแผน', states: ['onTrack', 'planned'] }, { text: 'สำเร็จ', states: ['confirmed'] },
];
const PersonLink = ({ c }: { c: OnboardingCase }) => <MuiLink component={Link} href={`/hr/people/${c.id}?tab=followups`} sx={{ color: color.goldDark, fontWeight: 500 }}>{c.name}</MuiLink>;

/** ดาวเฉลี่ยของ 3 ข้อที่ถามทุกรอบ อ่านจากซ้ายไปขวาเป็นแนวโน้มของคนนั้น */
function RoundCell({ c, day, today }: { c: OnboardingCase; day: FollowUpDay; today: string }) {
  const f = followUpOf(c, day);
  const average = surveyScore(f);
  return (
    <Box sx={{ whiteSpace: 'nowrap' }}>
      {average === null ? <RoundPill state={roundState(c, day, today)} /> : <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600, color: average <= 2.5 ? color.red : undefined }}><StarRounded aria-label="เฉลี่ย" sx={{ fontSize: 20, color: color.gold }} />{average.toFixed(1)}</Box>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{today < roundDate(c, day) ? formatShort(roundDate(c, day)) : f.review ? 'หัวหน้าประเมินแล้ว' : 'หัวหน้ายังไม่ประเมิน'}</Typography>
    </Box>
  );
}

export default function EvaluationsPage() {
  const today = useToday();
  const [filter, setFilter] = useState(0);
  const active = useCases().filter((c) => isActive(c) && c.reviewedOn).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const people = active.filter((c) => c.checkedInOn);
  const order = FILTERS[0].states;
  const goals = active.flatMap((c) => c.goals.map((g) => ({ c, g, state: goalHealth(c, g, today) }))).sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || a.g.due.localeCompare(b.g.due));
  const count = (i: number) => goals.filter((x) => FILTERS[i].states.includes(x.state)).length;
  const asks = active.flatMap((c) => toAnswer(c, 'hr').map((r) => ({ c, r })));
  const issues = people.flatMap((c) => unresolvedIssues(c).map((f) => ({ c, day: f.day })));
  const matters = asks.length + issues.length;
  const waiting = people.filter((c) => c.evaluation);
  const blind = active.reduce((n, c) => n + (c.managerRequestsOpen ?? 0), 0);
  return (
    <>
      <PageTitle sub="ความคืบหน้าและดาวเป็นข้อมูลประกอบ หัวหน้ากับ HR เป็นคนตัดสินผลทดลองงาน">ติดตามและประเมิน</PageTitle>
      <Stats items={[
        { label: 'งานตรงแผน', value: String(count(4) + count(5)), unit: `จาก ${goals.length}`, hint: `สำเร็จแล้ว ${count(5)} งาน`, icon: TaskAltOutlined },
        { label: 'งานช้า', value: String(count(2)), unit: 'งาน', hint: 'เลยกำหนดหรือเงียบเกิน 7 วัน', icon: ScheduleOutlined, alert: count(2) > 0 },
        { label: 'งานติดปัญหา', value: String(count(1)), unit: 'งาน', hint: 'พนักงานแจ้งว่าทำต่อไม่ได้', icon: ErrorOutline, alert: count(1) > 0 },
        { label: 'รอ HR ตอบ', value: String(matters), unit: 'เรื่อง', hint: blind ? `ถึงหัวหน้าค้างอีก ${blind} เรื่อง` : 'คำขอและปัญหาที่แจ้ง', icon: ForumOutlined },
      ]} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 3, mb: 3, alignItems: 'start' }}>
        <Section title="เรื่องที่ HR ต้องตอบ" icon={ForumOutlined} count={matters ? `${matters} เรื่อง` : undefined}>
          {matters === 0 && <Typography color="text.secondary">ไม่มีเรื่องค้าง</Typography>}
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
            {asks.map(({ c, r }) => <Box key={r.id}><Typography sx={{ mb: 0.75 }}><PersonLink c={c} /></Typography><RequestCard c={c} request={r} as="hr" /></Box>)}
            {issues.map(({ c, day }) => <Box key={`${c.id}-${day}`}><Typography><PersonLink c={c} /> · แบบประเมินครบ {day} วัน</Typography><Issue c={c} day={day} /></Box>)}
          </Box>
        </Section>
        <Section title="รอยืนยันผลวันที่ 119" icon={VerifiedOutlined} count={waiting.length ? `${waiting.length} คน` : undefined}>
          {waiting.length === 0 && <Typography color="text.secondary">ยังไม่มีผลจากหัวหน้า</Typography>}
          {waiting.map((c) => <Row key={c.id}><Box><Typography variant="h3" component="p">{c.name} · วันที่ {dayNumber(c.startDate, today)}</Typography><EvaluationResult c={c} /></Box></Row>)}
        </Section>
      </Box>
      <Section title="งานของทุกคน" icon={AssignmentOutlined} count={`${goals.length} งาน`} sx={{ mb: 3 }}>
        <Box role="group" aria-label="กรองงาน" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: { xs: 2, md: 4 } }}>
          {FILTERS.map((f, i) => (i === 0 || count(i) > 0) && <Chip key={f.text} label={`${f.text} ${count(i)}`} aria-pressed={filter === i} onClick={() => setFilter(i)} variant={filter === i ? 'filled' : 'outlined'} sx={{ height: 36, borderRadius: 5, fontSize: 14, bgcolor: filter === i ? color.goldSoft : '#fff', color: filter === i ? color.goldDark : 'text.primary', borderColor: '#CFC6B6', '&&:hover': { bgcolor: color.goldSoft } }} />)}
        </Box>
        <DataTable rows={goals.filter((x) => FILTERS[filter].states.includes(x.state))} rowKey={(x) => x.g.id} empty="ไม่มีงานในกลุ่มนี้" columns={[
          { label: 'งาน', minWidth: 260, render: ({ c, g, state }) => <><Typography sx={{ fontWeight: 500 }}>{g.title}</Typography><PersonLink c={c} />{state === 'blocked' && <Typography variant="body2" color="error">{lastReport(g)?.blocked}</Typography>}</> },
          { label: 'สถานะ', render: ({ state }) => <Pill tone={HEALTH[state].tone}>{HEALTH[state].text}</Pill> },
          { label: 'ความคืบหน้า', minWidth: 170, render: ({ g }) => <GoalBar goal={g} /> },
          { label: 'กำหนดส่ง', render: ({ g }) => <Box sx={{ whiteSpace: 'nowrap' }}>{formatShort(g.due)}</Box> },
          { label: 'อัปเดตล่าสุด', render: ({ g }) => <Box sx={{ whiteSpace: 'nowrap' }}>{lastReport(g) ? formatShort(lastReport(g)!.on) : 'ยังไม่มี'}</Box> },
        ]} />
      </Section>
      <Section title="รอบประเมินรายคน" icon={RateReviewOutlined}>
        <DataTable rows={people} rowKey={(c) => c.id} empty="ยังไม่มีคนเริ่มงาน" columns={[
          { label: 'ชื่อ', minWidth: 170, render: (c) => <><PersonLink c={c} /><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>วันที่ {dayNumber(c.startDate, today)}</Typography></> },
          ...FOLLOW_UP_DAYS.map((day) => ({ label: `${day} วัน`, render: (c: OnboardingCase) => <RoundCell c={c} day={day} today={today} /> })),
          { label: 'ผลวันที่ 119', render: (c) => <Box sx={{ whiteSpace: 'nowrap' }}>{c.evaluation ? <Pill tone="active">รอ HR ยืนยัน</Pill> : canEvaluate(c, today) ? <Pill tone="active">รอหัวหน้า</Pill> : <Pill tone="quiet">ยังไม่ถึง</Pill>}<Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>ครบ {formatShort(probationEnd(c.startDate))}</Typography></Box> },
        ]} />
      </Section>
    </>
  );
}
