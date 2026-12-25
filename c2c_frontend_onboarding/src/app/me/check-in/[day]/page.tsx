'use client';
import { Box, Button, Chip, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { StarInput, StarValue } from '@/components/stars';
import { PageTitle, Section } from '@/components/ui';
import { FOLLOW_UP_DAYS, followUpOf, hasProblem, roundDate, roundState } from '@/domain/followups';
import { PROBLEM_AREA, STARS, SURVEY, surveyFor } from '@/domain/labels';
import { formatLong } from '@/domain/schedule';
import type { ProblemArea } from '@/domain/types';
import { service, type SurveyInput, useMyCase, useToday } from '@/services';
import { color } from '@/theme/theme';

const AREAS = Object.keys(PROBLEM_AREA) as ProblemArea[];

export default function FollowUpPage() {
  const params = useParams<{ day: string }>();
  const day = FOLLOW_UP_DAYS.find((d) => String(d) === params.day);
  const c = useMyCase();
  const today = useToday();
  const run = useAction();
  const router = useRouter();
  const [d, setD] = useState<SurveyInput>({ answers: {}, areas: [], issue: '', suggestion: '' });
  if (!c) return null;
  if (!day) return <PageTitle sub="มีรอบวันที่ 7, 30, 60 และ 90">ไม่พบแบบประเมินรอบนี้</PageTitle>;
  const state = roundState(c, day, today);
  const mine = followUpOf(c, day);
  if (state === 'answered') return (
    <Box sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub={`ส่งเมื่อ ${formatLong(mine.answeredOn!)}`}>แบบประเมินครบ {day} วันของคุณ</PageTitle>
      <Section>
        {SURVEY.map((q) => mine.answers?.[q.id] && <StarValue key={q.id} label={q.text} words={STARS} value={mine.answers[q.id]!} />)}
        {mine.areas.length > 0 && <Typography sx={{ mt: 2 }}>ด้านที่ติดปัญหา: {mine.areas.map((a) => PROBLEM_AREA[a]).join(', ')}</Typography>}
        {mine.issue && <Typography sx={{ mt: 1, overflowWrap: 'anywhere' }}>รายละเอียด: {mine.issue}</Typography>}
        {mine.suggestion && <Typography sx={{ mt: 1, overflowWrap: 'anywhere' }}>อยากให้ปรับปรุง: {mine.suggestion}</Typography>}
        {hasProblem(mine) && <Typography color="text.secondary" sx={{ mt: 1 }}>{mine.issueResolvedOn ? 'HR จัดการแล้ว' : 'HR กำลังดูให้'}</Typography>}
      </Section>
    </Box>
  );
  if (state !== 'open') return <PageTitle sub={state === 'upcoming' ? `เปิดวันที่ ${formatLong(roundDate(c, day))}` : 'ถ้ามีเรื่องอยากบอก เขียนถึง HR ได้ที่เมนูติดตามงาน'}>{state === 'upcoming' ? 'แบบประเมินยังไม่เปิด' : 'แบบประเมินรอบนี้ปิดแล้ว'}</PageTitle>;

  const questions = surveyFor(day);
  const complete = questions.every((q) => d.answers[q.id]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(service.answerFollowUp(c.id, day, d), 'ขอบคุณ ส่งแบบประเมินให้ HR แล้ว')) router.push('/me/tracking');
  };
  return (
    <Box component="form" onSubmit={submit} sx={{ maxWidth: 760, mx: 'auto', display: 'grid', gap: 2.5 }}>
      <Box sx={{ mb: -2.5 }}><PageTitle sub="มีเพียง HR ที่เห็นคำตอบ หัวหน้าเห็นแค่ว่าคุณส่งแล้ว และไม่มีผลต่อการประเมินทดลองงาน">ครบ {day} วันแล้ว เป็นอย่างไรบ้าง</PageTitle></Box>
      <Section title="ให้ดาวตามความจริง">{questions.map((q) => <StarInput key={q.id} name={q.id} label={q.text} words={STARS} value={d.answers[q.id]} onChange={(v) => setD((x) => ({ ...x, answers: { ...x.answers, [q.id]: v } }))} />)}</Section>
      <Section title="ติดปัญหาด้านไหนไหม">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>เลือกได้หลายด้าน ถ้าไม่มีข้ามได้เลย</Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2.5 }}>
          {AREAS.map((a) => {
            const on = d.areas.includes(a);
            return <Chip key={a} label={PROBLEM_AREA[a]} aria-pressed={on} onClick={() => setD({ ...d, areas: on ? d.areas.filter((x) => x !== a) : [...d.areas, a] })} variant={on ? 'filled' : 'outlined'} sx={{ height: 40, borderRadius: 5, fontSize: 14, px: 0.5, bgcolor: on ? color.goldSoft : '#fff', color: on ? color.goldDark : 'text.primary', borderColor: '#CFC6B6', '&&:hover': { bgcolor: color.goldSoft } }} />;
          })}
        </Box>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <TextField multiline minRows={2} label="เล่ารายละเอียด (ไม่บังคับ)" value={d.issue} onChange={(e) => setD({ ...d, issue: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          <TextField multiline minRows={2} label="อยากให้บริษัทปรับปรุงอะไร (ไม่บังคับ)" value={d.suggestion} onChange={(e) => setD({ ...d, suggestion: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
        </Box>
      </Section>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Button type="submit" variant="contained" size="large" disabled={!complete}>ส่งให้ HR</Button><Button component={Link} href="/me/tracking">กลับ</Button>
        {!complete && <Typography variant="body2" color="text.secondary">ให้ดาวครบทั้ง {questions.length} ข้อก่อนส่ง</Typography>}
      </Box>
    </Box>
  );
}
