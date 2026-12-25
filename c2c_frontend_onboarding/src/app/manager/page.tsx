'use client';
import { Box, Button, Card, Typography } from '@mui/material';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BuddyPicker } from '@/components/manager';
import { CasePill, PageTitle, Pill, ProgressBar } from '@/components/ui';
import { goalsWith } from '@/domain/goals';
import { taskProgress } from '@/domain/progress';
import { formatShort, probationEnd, relativeLabel } from '@/domain/schedule';
import { toAnswer } from '@/domain/requests';
import { canEvaluate, caseStatus, isActive, seatLabel } from '@/domain/status';
import type { OnboardingCase } from '@/domain/types';
import { useCases, useHeadcount, useRole, useToday } from '@/services';
import { color } from '@/theme/theme';

function Member({ c }: { c: OnboardingCase }) {
  const today = useToday();
  const active = isActive(c);
  const due = canEvaluate(c, today);
  const [blocked, late, waiting, asks] = [goalsWith(c, today, 'blocked').length, goalsWith(c, today, 'late', 'quiet').length, goalsWith(c, today, 'waiting').length, toAnswer(c, 'manager').length];
  const matters = ([[`งานติดปัญหา ${blocked}`, 'bad', blocked], [`งานช้า ${late}`, 'bad', late], [`งานรอยืนยัน ${waiting}`, 'active', waiting], [`รอคุณตอบ ${asks}`, 'active', asks]] as const).filter(([, , n]) => n > 0);
  const prep = taskProgress(c.tasks.filter((t) => (c.checkedInOn ? true : t.stage === 'prep')));
  return (
    <Box component="li" sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr', lg: '1.15fr 1fr 1.15fr 190px' }, gap: { xs: 2, lg: 3 }, alignItems: 'center', p: { xs: 2, md: 3 }, borderTop: `1px solid ${color.line}` }}>
      <Box>
        <Typography variant="h3">{c.name}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{c.position}</Typography>
        <CasePill status={caseStatus(c)} />
      </Box>
      <Box>
        <Typography>เริ่มงาน {formatShort(c.startDate)}</Typography>
        <Typography variant="body2" color="text.secondary">{active && `${relativeLabel(c.startDate, today)} · `}{seatLabel(c)}</Typography>
      </Box>
      <Box sx={{ display: 'grid', gap: 2.5 }}>
        {active && <ProgressBar value={prep} label={`ความพร้อมของ ${c.name}`} text={`${c.checkedInOn ? 'งานทั้งหมดเสร็จ' : 'เตรียมก่อนเริ่มงานเสร็จ'} ${prep.done} จาก ${prep.total}`} />}
        {active && matters.length > 0 && <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>{matters.map(([text, tone]) => <Pill key={text} tone={tone}>{text}</Pill>)}</Box>}
        {active && !c.checkedInOn && <BuddyPicker c={c} />}
        {c.evaluation && active && <Typography variant="body2">ส่งผลประเมินแล้ว รอ HR ยืนยัน</Typography>}
      </Box>
      <Box sx={{ display: 'grid', gap: 1 }}>
        {due && <Button component={Link} href={`/manager/evaluate/${c.id}`} variant="contained">ประเมินภายใน {formatShort(probationEnd(c.startDate))}</Button>}
        <Button component={Link} href={`/manager/people/${c.id}`} variant="outlined" aria-label={`ดูรายละเอียด ${c.name}`}>ดูรายละเอียด</Button>
      </Box>
    </Box>
  );
}

function Unit({ unit, cases }: { unit: string; cases: OnboardingCase[] }) {
  const seats = useHeadcount(unit);
  const today = useToday();
  const sorted = [...cases].sort((a, b) => Number(canEvaluate(b, today)) - Number(canEvaluate(a, today)) || Number(isActive(b)) - Number(isActive(a)));
  return (
    <Card component="section">
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 3, rowGap: 0.5, px: { xs: 2, md: 3 }, py: 2, bgcolor: color.page }}>
        <Typography variant="h2">{unit}</Typography>
        <Typography variant="body2" color="text.secondary">{`อัตรากำลัง ${seats.quota} · เต็มจริง ${seats.filled} · ยังไม่เต็ม ${seats.vacant}`}</Typography>
      </Box>
      {cases.length === 0 && <Typography sx={{ p: { xs: 2, md: 3 }, borderTop: `1px solid ${color.line}` }}>ยังไม่มีพนักงานใหม่ในฝ่ายนี้</Typography>}
      <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>{sorted.map((c) => <Member key={c.id} c={c} />)}</Box>
    </Card>
  );
}

export default function ManagerPage() {
  const role = useRole();
  const cases = useCases();
  const picked = useSearchParams().get('unit');
  const all = role?.kind === 'manager' ? role.orgUnits : [];
  const units = picked && all.includes(picked) ? [picked] : all;
  return (
    <>
      <PageTitle sub="ตำแหน่งนับว่าเต็มจริงเมื่อพนักงานผ่านทดลองงาน">ทีมของฉัน</PageTitle>
      <Box sx={{ display: 'grid', gap: 3 }}>{units.map((u) => <Unit key={u} unit={u} cases={cases.filter((c) => c.orgUnit === u)} />)}</Box>
    </>
  );
}
