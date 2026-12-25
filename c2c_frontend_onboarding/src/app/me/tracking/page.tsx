'use client';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import { Box, Button, Typography } from '@mui/material';
import Link from 'next/link';
import { GoalsSection } from '@/components/Goals';
import { RequestsSection } from '@/components/Requests';
import { PageTitle, Pill, Row, Section } from '@/components/ui';
import { FOLLOW_UP_DAYS, followUpOf, roundDate, roundState } from '@/domain/followups';
import { formatLong, formatShort, probationEnd } from '@/domain/schedule';
import type { OnboardingCase } from '@/domain/types';
import { useMyCase, useToday } from '@/services';
import { color } from '@/theme/theme';

function Rounds({ c, today }: { c: OnboardingCase; today: string }) {
  return (
    <Section title="แบบประเมินตามรอบ" icon={RateReviewOutlined}>
      {FOLLOW_UP_DAYS.map((day) => {
        const state = roundState(c, day, today);
        const next = followUpOf(c, day).review?.next;
        return (
          <Row key={day}>
            <Box sx={{ flex: 1, minWidth: 0 }}><Typography sx={{ fontWeight: 500 }}>ครบ {day} วัน</Typography><Typography variant="body2" color="text.secondary">{state === 'answered' ? `ส่งแล้ว ${formatShort(followUpOf(c, day).answeredOn!)}` : `เปิด ${formatShort(roundDate(c, day))}`}</Typography></Box>
            {state === 'open' || state === 'answered'
              ? <Button component={Link} href={`/me/check-in/${day}`} variant={state === 'open' ? 'contained' : 'text'} aria-label={`${state === 'open' ? 'ทำ' : 'ดู'}แบบประเมินครบ ${day} วัน`}>{state === 'open' ? 'ทำแบบประเมิน' : 'ดูคำตอบ'}</Button>
              : <Pill tone="quiet">{state === 'missed' ? 'ปิดแล้ว' : 'ยังไม่เปิด'}</Pill>}
            {next && <Box sx={{ width: '100%', bgcolor: color.goldSoft, borderRadius: 1, p: 1.25 }}><Typography variant="body2" sx={{ color: color.goldDark }}>หัวหน้าแนะนำให้ทำต่อ</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{next}</Typography></Box>}
          </Row>
        );
      })}
      <Row><Box><Typography sx={{ fontWeight: 500 }}>ประเมินทดลองงาน</Typography><Typography variant="body2" color="text.secondary">หัวหน้าประเมิน ครบ 119 วันในวันที่ {formatLong(probationEnd(c.startDate))}</Typography></Box></Row>
    </Section>
  );
}

export default function TrackingPage() {
  const c = useMyCase();
  const today = useToday();
  if (!c) return null;
  return (
    <>
      <PageTitle sub="บอกความคืบหน้าให้หัวหน้ารู้ และขอความช่วยเหลือได้จากหน้านี้">ติดตามงาน</PageTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)' }}><GoalsSection c={c} as="hire" /><RequestsSection c={c} as="hire" /></Box>
        <Rounds c={c} today={today} />
      </Box>
    </>
  );
}
