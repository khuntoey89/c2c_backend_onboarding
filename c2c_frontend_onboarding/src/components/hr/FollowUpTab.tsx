'use client';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import StarRounded from '@mui/icons-material/StarRounded';
import VerifiedOutlined from '@mui/icons-material/VerifiedOutlined';
import { Box, Button, Typography } from '@mui/material';
import { type ReactNode, useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { EvaluationResult } from '@/components/Evaluation';
import { GoalsSection } from '@/components/Goals';
import { RequestsSection } from '@/components/Requests';
import { Disclosure, Pill, Section } from '@/components/ui';
import { FOLLOW_UP_DAYS, followUpOf, hasProblem, latestScore, reviewScore, roundDate, type RoundState, roundState, surveyScore, unresolvedIssues } from '@/domain/followups';
import { PROBLEM_AREA, REVIEW, SURVEY } from '@/domain/labels';
import { evaluationOpens, formatShort, probationEnd } from '@/domain/schedule';
import { canConfirmPass, isActive } from '@/domain/status';
import type { FollowUp, FollowUpDay, OnboardingCase } from '@/domain/types';
import { service, useToday } from '@/services';
import { color } from '@/theme/theme';

const STATE: Record<RoundState, { text: string; tone: 'good' | 'bad' | 'active' | 'quiet' }> = {
  upcoming: { text: 'ยังไม่ถึง', tone: 'quiet' }, open: { text: 'รอตอบ', tone: 'active' }, answered: { text: 'ตอบแล้ว', tone: 'good' }, missed: { text: 'ไม่ได้ตอบ', tone: 'quiet' },
};
export const RoundPill = ({ state }: { state: RoundState }) => <Pill tone={STATE[state].tone}>{STATE[state].text}</Pill>;

/** สิ่งที่พนักงานติดในรอบนั้น HR ปิดเมื่อจัดการแล้ว */
export function Issue({ c, day }: { c: OnboardingCase; day: FollowUpDay }) {
  const run = useAction();
  const f = followUpOf(c, day);
  if (!hasProblem(f)) return null;
  const low = SURVEY.filter((q) => (f.answers?.[q.id] ?? 5) <= 2);
  return (
    <Box sx={{ bgcolor: f.issueResolvedOn ? color.graySoft : color.redSoft, borderRadius: 1, p: 1.5, mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
      <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
        {f.areas.length > 0 && <Typography sx={{ fontWeight: 500 }}>{f.areas.map((a) => PROBLEM_AREA[a]).join(', ')}</Typography>}
        {f.issue && <Typography sx={{ overflowWrap: 'anywhere' }}>{f.issue}</Typography>}
        {low.length > 0 && <Typography variant="body2">ให้ดาวน้อย: {low.map((q) => `${q.short} ${f.answers![q.id]} ดาว`).join(', ')}</Typography>}
      </Box>
      {f.issueResolvedOn ? <Typography variant="body2" color="text.secondary">จัดการแล้ว {formatShort(f.issueResolvedOn)}</Typography>
        : isActive(c) && <Button variant="outlined" sx={{ bgcolor: '#fff' }} aria-label={`จัดการแล้ว ${c.name} รอบวันที่ ${day}`} onClick={() => run(service.resolveIssue(c.id, day), 'ปิดเรื่องแล้ว')}>จัดการแล้ว</Button>}
    </Box>
  );
}

const DAY_GRID = 'repeat(4, minmax(0, 1fr))';
const Muted = ({ children }: { children: string }) => <Typography component="span" variant="body2" color="text.secondary">{children}</Typography>;

function Score({ value, average }: { value: number; average?: boolean }) {
  const low = value <= (average ? 2.5 : 2);
  return (
    <Box component="span" sx={{ display: 'inline-flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 0.5, fontWeight: average ? 600 : 500, fontSize: average ? 17 : 15, fontVariantNumeric: 'tabular-nums', color: low ? color.red : undefined }}>
      {average ? value.toFixed(1) : value}<StarRounded aria-label="ดาว" sx={{ fontSize: average ? 20 : 17, color: color.gold }} />{low && <Box component="span" sx={{ fontSize: 13 }}>ต่ำ</Box>}
    </Box>
  );
}

type RoundInfo = { day: FollowUpDay; f: FollowUp; state: RoundState };
/** บนมือถือชื่อข้ออยู่บรรทัดบน คะแนน 4 รอบอยู่บรรทัดล่าง */
function ScoreRow({ label, rounds, cell, head }: { label: string; rounds: RoundInfo[]; cell: (r: RoundInfo) => ReactNode; head?: boolean }) {
  return (
    <Box component="tr" role="row" sx={{ display: { xs: 'grid', md: 'table-row' }, gridTemplateColumns: DAY_GRID, bgcolor: head ? color.goldSoft : undefined, '& > *': { borderTop: { md: `1px solid ${color.line}` }, py: { xs: 0.75, md: 1.25 } }, borderTop: { xs: `1px solid ${color.line}`, md: 0 } }}>
      <Typography component="th" role="rowheader" scope="row" sx={{ gridColumn: '1 / -1', textAlign: 'left', px: { xs: 2, md: 3 }, fontWeight: head ? 600 : 400, pb: { xs: 0, md: 1.25 } }}>{label}</Typography>
      {rounds.map((r) => <Box component="td" role="cell" key={r.day} sx={{ textAlign: 'center', px: 0.5 }}>{cell(r)}</Box>)}
    </Box>
  );
}

function Latest({ who, latest, scores }: { who: string; latest: ReturnType<typeof latestScore>; scores: { text: string; value: number }[] }) {
  if (!latest) return <Box><Typography variant="body2" color="text.secondary">{who}</Typography><Typography>ยังไม่มีคะแนน</Typography></Box>;
  const change = latest.before?.change ?? 0;
  const min = Math.min(...scores.map((s) => s.value));
  const lowest = scores.filter((s) => s.value === min);
  return (
    <Box>
      <Typography variant="body2" color="text.secondary">{who} รอบ {latest.day} วัน</Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5 }}>
        <Typography component="p" sx={{ fontSize: 28, fontWeight: 600, lineHeight: 1.4 }}>{latest.value.toFixed(1)}<Box component="span" sx={{ fontSize: 15, fontWeight: 400, color: 'text.secondary' }}> จาก 5</Box></Typography>
        {latest.before && <Pill tone={change > 0 ? 'good' : change < 0 ? 'bad' : 'quiet'}>{change === 0 ? `เท่ากับรอบ ${latest.before.day} วัน` : `${change > 0 ? 'ดีขึ้น' : 'ลดลง'} ${Math.abs(change).toFixed(1)} จากรอบ ${latest.before.day} วัน`}</Pill>}
      </Box>
      <Typography variant="body2">{lowest.length === scores.length ? `ทุกข้อได้ ${min} ดาว` : `น้อยสุด ${min} ดาว: ${lowest.map((s) => s.text).join(', ')}`}</Typography>
    </Box>
  );
}

const Note = ({ label, children }: { label: string; children: ReactNode }) => <Box><Typography variant="body2" color="text.secondary">{label}</Typography><Typography sx={{ overflowWrap: 'anywhere' }}>{children}</Typography></Box>;

function RoundDetail({ c, day }: { c: OnboardingCase; day: FollowUpDay }) {
  const [open, setOpen] = useState(false);
  const f = followUpOf(c, day);
  const solved = hasProblem(f) && Boolean(f.issueResolvedOn);
  const sub = [f.answeredOn && `พนักงานตอบ ${formatShort(f.answeredOn)}`, f.review && `หัวหน้าประเมิน ${formatShort(f.review.on)}`].filter(Boolean).join(' · ');
  return (
    <Disclosure id={`round-${day}`} title={`บันทึกครบ ${day} วัน`} sub={sub} open={open} onToggle={() => setOpen(!open)}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' }, gap: 2 }}>
        {f.review?.note && <Note label="บันทึกของหัวหน้า">{f.review.note}</Note>}
        {f.review?.next && <Note label="หัวหน้าแนะนำให้ทำต่อ">{f.review.next}</Note>}
        {f.suggestion && <Note label="พนักงานอยากให้ปรับปรุง">{f.suggestion}</Note>}
        {!f.review?.note && !f.review?.next && !f.suggestion && !solved && <Typography color="text.secondary">ไม่มีข้อความเพิ่มเติม</Typography>}
      </Box>
      {solved && <Issue c={c} day={day} />}
    </Disclosure>
  );
}

function RoundSummary({ c }: { c: OnboardingCase }) {
  const today = useToday();
  const rounds: RoundInfo[] = FOLLOW_UP_DAYS.map((day) => ({ day, f: followUpOf(c, day), state: roundState(c, day, today) }));
  const used = rounds.filter(({ f }) => f.answeredOn || f.review);
  if (!used.length && !rounds.some((r) => r.state === 'open' || r.state === 'missed')) return <Section title="สรุปผลประเมิน" icon={InsightsOutlined}><Typography color="text.secondary">รอบแรกเปิดให้ตอบ {formatShort(roundDate(c, 7))}</Typography></Section>;
  const survey = latestScore(c, surveyScore);
  const review = latestScore(c, reviewScore);
  const answers = survey && followUpOf(c, survey.day).answers;
  const scores = review && followUpOf(c, review.day).review?.scores;
  const questions = SURVEY.filter((q) => !q.day || rounds.some(({ f }) => f.answers?.[q.id]));
  return (
    <>
      <Section title="สรุปผลประเมิน" icon={InsightsOutlined} urgent={isActive(c) && unresolvedIssues(c).length > 0}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' }, gap: 2.5, pb: 2.5 }}>
          <Latest who="พนักงานตอบ" latest={survey} scores={SURVEY.flatMap((q) => (answers?.[q.id] ? [{ text: q.short, value: answers[q.id]! }] : []))} />
          <Latest who="หัวหน้าประเมิน" latest={review} scores={REVIEW.flatMap((r) => (scores ? [{ text: r.text, value: scores[r.id] }] : []))} />
        </Box>
        {unresolvedIssues(c).map((f) => <Box key={f.day} sx={{ pb: 2.5 }}><Typography variant="h3">ปัญหาที่ยังไม่จัดการ รอบ {f.day} วัน</Typography><Issue c={c} day={f.day} /></Box>)}
        <Box component="table" role="table" aria-label="คะแนนประเมิน 4 รอบ" sx={{ display: { xs: 'block', md: 'table' }, tableLayout: 'fixed', borderCollapse: 'collapse', width: { xs: 'calc(100% + 32px)', md: 'calc(100% + 48px)' }, mx: { xs: -2, md: -3 }, mb: -2 }}>
          <Box component="thead" role="rowgroup" sx={{ display: { xs: 'block', md: 'table-header-group' } }}>
            <Box component="tr" role="row" sx={{ display: { xs: 'grid', md: 'table-row' }, gridTemplateColumns: DAY_GRID, borderTop: `1px solid ${color.line}` }}>
              <Typography component="th" role="columnheader" scope="col" sx={{ display: { xs: 'none', md: 'table-cell' }, width: '40%', textAlign: 'left', px: 3, py: 1.25, fontWeight: 600 }}>คะแนนเต็ม 5</Typography>
              {rounds.map((r) => <Typography key={r.day} component="th" role="columnheader" scope="col" sx={{ py: 1.25, textAlign: 'center', fontWeight: 600 }}>{r.day} วัน</Typography>)}
            </Box>
          </Box>
          <Box component="tbody" role="rowgroup" sx={{ display: { xs: 'block', md: 'table-row-group' } }}>
            <ScoreRow head label="พนักงานตอบ (เฉลี่ย 3 ข้อแรก)" rounds={rounds} cell={({ f, state }) => { const v = surveyScore(f); return v === null ? <Muted>{STATE[state].text}</Muted> : <Score average value={v} />; }} />
            {survey && questions.map((q) => <ScoreRow key={q.id} label={q.text} rounds={rounds} cell={({ f }) => (f.answers?.[q.id] ? <Score value={f.answers[q.id]!} /> : <Muted>–</Muted>)} />)}
            <ScoreRow head label="หัวหน้าประเมิน (เฉลี่ย)" rounds={rounds} cell={({ f, state }) => { const v = reviewScore(f); return v === null ? <Muted>{state === 'upcoming' ? 'ยังไม่ถึง' : 'ยังไม่ประเมิน'}</Muted> : <Score average value={v} />; }} />
            {review && REVIEW.map((k) => <ScoreRow key={k.id} label={k.text} rounds={rounds} cell={({ f }) => (f.review?.scores ? <Score value={f.review.scores[k.id]} /> : <Muted>–</Muted>)} />)}
          </Box>
        </Box>
      </Section>
      {used.length > 0 && <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>{used.map(({ day }) => <RoundDetail key={day} c={c} day={day} />)}</Box>}
    </>
  );
}

export function FollowUpTab({ c }: { c: OnboardingCase }) {
  const column = { display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start' };
  return (
    <Box sx={column}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 3fr) minmax(0, 2fr)' }, gap: 3 }}>
        <Box sx={column}><GoalsSection c={c} as="hr" /></Box>
        <Box sx={column}>
          <RequestsSection c={c} as="hr" />
          <Section title="ประเมินวันที่ 119" icon={VerifiedOutlined} urgent={canConfirmPass(c, useToday())}>
            {c.evaluation ? <EvaluationResult c={c} /> : <Typography color="text.secondary">หัวหน้าประเมินได้ตั้งแต่ {formatShort(evaluationOpens(c.startDate))} ครบกำหนด {formatShort(probationEnd(c.startDate))}</Typography>}
          </Section>
        </Box>
      </Box>
      <RoundSummary c={c} />
    </Box>
  );
}
