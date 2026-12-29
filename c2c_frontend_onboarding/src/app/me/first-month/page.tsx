'use client';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Box, Button, Card, Typography } from '@mui/material';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Agenda } from '@/components/Agenda';
import { GoalSummary } from '@/components/Goals';
import { PageTitle, Pill, Row, Section } from '@/components/ui';
import { roundDate, roundState } from '@/domain/followups';
import { currentPhase, type Phase, phaseDone, PHASES, phaseTasks, phaseTitle } from '@/domain/phases';
import { benefitTimeline, dayNumber, formatLong, formatShort, probationEnd } from '@/domain/schedule';
import { docsToSend, policiesToAccept } from '@/domain/status';
import { isOpen } from '@/domain/tasks';
import type { FollowUpDay, OnboardingCase } from '@/domain/types';
import { useCourses, useMyCase, useSettings, useToday } from '@/services';
import { color } from '@/theme/theme';

const Part = ({ title, children }: { title: string; children: ReactNode }) => <Box sx={{ mt: 2 }}><Typography variant="h3">{title}</Typography>{children}</Box>;

function Before({ c }: { c: OnboardingCase }) {
  const docs = docsToSend(c).length;
  const policies = policiesToAccept(c).length;
  const items: [string, string, boolean, string][] = [
    ['ข้อมูลของฉัน', c.profile ? 'กรอกแล้ว' : 'ยังไม่กรอก', Boolean(c.profile), '/me/profile'],
    ['เอกสาร', docs ? `เหลืออีก ${docs} รายการ` : 'ส่งครบแล้ว', !docs, '/me/documents'],
    ['นโยบาย', policies ? `เหลืออีก ${policies} ฉบับ` : 'อ่านครบแล้ว', !policies, '/me/policies'],
  ];
  return items.map(([title, detail, done, href]) => (
    <Row key={href}><Box sx={{ flex: 1 }}><Typography>{title}</Typography><Typography variant="body2" color="text.secondary">{detail}</Typography></Box>
      <Button component={Link} href={href} variant={done ? 'text' : 'contained'} aria-label={`เปิด${title}`}>{done ? 'ดู' : 'ทำต่อ'}</Button></Row>
  ));
}

function People({ c }: { c: OnboardingCase }) {
  const { hrContact: h } = useSettings();
  const [buddy, buddyRole] = (c.buddy ?? 'หัวหน้ากำลังเลือกให้').split(' · ');
  const people = [['หัวหน้า', c.managerName, 'มอบงานและให้คำแนะนำ'], ['Buddy', buddy, buddyRole ?? 'คนที่ถามได้ทุกเรื่องในทีม'], ['HR', h.name, h.phone]];
  return people.map(([who, name, detail]) => <Row key={who} sx={{ flexWrap: 'nowrap' }}><Typography color="text.secondary" sx={{ width: 72, flexShrink: 0 }}>{who}</Typography><Box><Typography>{name}</Typography><Typography variant="body2" color="text.secondary">{detail}</Typography></Box></Row>);
}

function Lessons({ c, phase }: { c: OnboardingCase; phase: Phase }) {
  const courses = useCourses();
  const next = c.tasks.filter((t) => t.courseId && isOpen(t)).sort((a, b) => a.due.localeCompare(b.due))[0]?.id;
  const topics = phaseTasks(c, phase.id).filter((t) => t.training);
  if (!topics.length) return null;
  return (
    <Part title="ข้อมูลที่ควรทราบ ***">
      {topics.map((t) => {
        const quiz = c.quizzes.find((q) => q.courseId === t.courseId);
        const title = courses.find((x) => x.id === t.courseId)?.title ?? t.title;
        return (
          <Row key={t.id}>
            <Box sx={{ flex: '1 1 180px' }}><Typography sx={{ fontWeight: t.id === next ? 600 : 400 }}>{title}</Typography>
              <Typography variant="body2" color="text.secondary">{formatShort(t.due)}{!t.courseId && ' · เรียนกับเจ้าหน้าที่ จป.'}{quiz && ` · คะแนน ${quiz.score}/${quiz.total}`}</Typography></Box>
            {t.status === 'done' && <Pill tone="good">ผ่านแล้ว</Pill>}
            {t.courseId && <Button component={Link} href={`/me/training/${t.courseId}`} variant={t.id === next ? 'contained' : 'text'} aria-label={`เปิดบทเรียน ${title}`}>{t.status === 'done' ? 'อ่านอีกครั้ง' : 'เรียน'}</Button>}
          </Row>
        );
      })}
    </Part>
  );
}

function Teaching({ c, phase }: { c: OnboardingCase; phase: Phase }) {
  const from = PHASES[PHASES.indexOf(phase) - 1]?.until ?? 0;
  const list = c.teaching.filter((t) => { const day = dayNumber(c.startDate, t.date); return day > from && (day <= phase.until || phase.id === 'day90'); });
  if (!list.length) return null;
  return (
    <Part title="ตารางสอนงาน">
      {list.map((t) => <Row key={t.id} sx={{ flexWrap: 'nowrap' }}><Typography sx={{ width: 72, flexShrink: 0, fontWeight: 500 }}>{formatShort(t.date)}</Typography><Box><Typography>{t.topic}</Typography><Typography variant="body2" color="text.secondary">สอนโดย {t.trainer}</Typography></Box></Row>)}
    </Part>
  );
}

function TellHr({ c, day, today }: { c: OnboardingCase; day: FollowUpDay; today: string }) {
  const state = roundState(c, day, today);
  return (
    <Part title="แบบประเมิน">
      <Row><Typography sx={{ flex: 1 }}>แบบประเมินครบ {day} วัน <Box component="span" sx={{ color: 'text.secondary' }}>เปิด {formatShort(roundDate(c, day))}</Box></Typography>
        {state === 'open' || state === 'answered' ? <Button component={Link} href={`/me/check-in/${day}`} variant={state === 'open' ? 'contained' : 'text'}>{state === 'open' ? 'ทำแบบประเมิน' : 'ดูคำตอบ'}</Button> : <Pill tone="quiet">{state === 'missed' ? 'ปิดแล้ว' : 'ยังไม่เปิด'}</Pill>}</Row>
    </Part>
  );
}

function PhaseCard({ c, phase, today, now, past }: { c: OnboardingCase; phase: Phase; today: string; now: boolean; past: boolean }) {
  const done = phaseDone(c, phase.id, today);
  return (
    <Card component="details" open={now} sx={{ borderColor: now ? color.gold : undefined, '&[open] > summary svg': { transform: 'rotate(180deg)' } }}>
      <Box component="summary" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, md: 3 }, py: 2, cursor: 'pointer', listStyle: 'none', '&::-webkit-details-marker': { display: 'none' } }}>
        <Box sx={{ flex: 1 }}><Typography variant="h2">{phase.title}</Typography><Typography variant="body2" color="text.secondary">{phase.range}</Typography></Box>
        {now && <Pill tone="active">ตอนนี้</Pill>}{done ? <Pill tone="good">เสร็จแล้ว</Pill> : past && <Pill tone="active">ยังไม่ครบ</Pill>}
        <ExpandMore sx={{ color: color.muted }} />
      </Box>
      <Box sx={{ px: { xs: 2, md: 3 }, pb: 2.5 }}>
        {phase.id === 'pre' && <Before c={c} />}
        {phase.id === 'day1' && (c.checkedInOn ? <Typography>เช็กอินแล้วเมื่อ {formatLong(c.checkedInOn)}</Typography> : <Agenda />)}
        {phase.id === 'week1' && <Part title="คนที่ควรรู้จัก"><People c={c} /></Part>}
        {phase.goalDay && <Part title="งานที่ต้องส่ง"><GoalSummary c={c} day={phase.goalDay} /></Part>}
        <Lessons c={c} phase={phase} />
        <Teaching c={c} phase={phase} />
        {phase.round && <TellHr c={c} day={phase.round} today={today} />}
      </Box>
    </Card>
  );
}

export default function JourneyPage() {
  const c = useMyCase();
  const today = useToday();
  if (!c) return null;
  const now = currentPhase(c, today);
  const at = now === 'probation' ? PHASES.length : PHASES.findIndex((p) => p.id === now);
  return (
    <>
      <PageTitle sub={`ตอนนี้อยู่ช่วง${phaseTitle(now)} ทำทีละช่วง ไม่ต้องจำทั้งหมดในวันเดียว`}>เส้นทางของฉัน</PageTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: '3fr 2fr' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 1.5 }}>{PHASES.map((p, i) => <PhaseCard key={`${p.id}-${p.id === now}`} c={c} phase={p} today={today} now={i === at} past={i < at} />)}</Box>
        <Box sx={{ display: 'grid', gap: 3 }}>
          <Section title="ประเมินทดลองงาน"><Typography>ครบ 119 วันในวันที่ {formatLong(probationEnd(c.startDate))}</Typography><Typography variant="body2" color="text.secondary">หัวหน้าประเมินในสัปดาห์สุดท้าย แล้ว HR ยืนยันผล</Typography></Section>
          <Section title="สวัสดิการเริ่มใช้ได้เมื่อไหร่">
            {benefitTimeline(c.startDate).map((b) => {
              const usable = Boolean(c.checkedInOn) && today >= b.from;
              return (
                <Row key={b.name}>
                  <Box sx={{ flex: 1 }}><Typography>{b.name}</Typography><Typography variant="body2" color="text.secondary">{b.note}</Typography></Box>
                  {usable ? <Pill tone="good">เริ่มแล้ว</Pill> : <Typography variant="body2" sx={{ fontWeight: 500 }}>{formatLong(b.from)}</Typography>}
                </Row>
              );
            })}
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>วันที่เป็นตัวอย่างสำหรับเดโม ยังไม่ใช่นโยบายบริษัท</Typography>
          </Section>
        </Box>
      </Box>
    </>
  );
}
