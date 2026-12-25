'use client';
import RateReviewOutlined from '@mui/icons-material/RateReviewOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import { Box, Button, MenuItem, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { canNote, FOLLOW_UP_DAYS, followUpOf, roundDate } from '@/domain/followups';
import { REVIEW, REVIEW_STARS } from '@/domain/labels';
import { formatShort } from '@/domain/schedule';
import { isActive } from '@/domain/status';
import type { FollowUpDay, OnboardingCase, ReviewCriterion, RoundReview } from '@/domain/types';
import { service, useOrgUnits, useToday } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import { GoalBar } from './Goals';
import { StarInput, StarValue } from './stars';
import { Pill, Row, Section } from './ui';

export function BuddyPicker({ c }: { c: OnboardingCase }) {
  const buddies = useOrgUnits().find((u) => u.name === c.orgUnit)?.buddies ?? [];
  const run = useAction();
  return (
    <TextField select size="small" label="Buddy" value={c.buddy ?? ''} sx={{ width: '100%', maxWidth: 320 }} onChange={(e) => run(service.assignBuddy(c.id, e.target.value), 'เลือก Buddy แล้ว')}>
      {buddies.map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}
    </TextField>
  );
}

type ReviewDraft = { scores: Partial<Record<ReviewCriterion, number>>; note: string; next: string };
function RoundReviewRow({ c, day }: { c: OnboardingCase; day: FollowUpDay }) {
  const today = useToday();
  const run = useAction();
  const f = followUpOf(c, day);
  const [d, setD] = useState<ReviewDraft | null>(null);
  const open = canNote(c, day, today) && isActive(c);
  const goals = c.goals.filter((g) => g.due <= roundDate(c, day) || g.day <= day);
  const complete = d && REVIEW.every((r) => d.scores[r.id]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (complete && await run(service.reviewRound(c.id, day, { ...d, scores: d.scores as Record<ReviewCriterion, number> }), 'บันทึกผลประเมินแล้ว')) setD(null);
  };
  return (
    <Row>
      <Box sx={{ flex: '1 1 220px' }}><Typography variant="h3" component="p">ครบ {day} วัน</Typography><Typography variant="body2" color="text.secondary">{formatShort(roundDate(c, day))} · {f.answeredOn ? 'พนักงานส่งแบบประเมินแล้ว' : 'พนักงานยังไม่ส่งแบบประเมิน'}</Typography></Box>
      {!d && (open ? <Button variant={f.review ? 'text' : 'contained'} aria-label={`${f.review ? 'แก้ผลประเมิน' : 'ประเมิน'}ครบ ${day} วัน`} onClick={() => setD({ scores: f.review?.scores ?? {}, note: f.review?.note ?? '', next: f.review?.next ?? '' })}>{f.review ? 'แก้ไข' : 'ประเมิน'}</Button> : !f.review && <Pill tone="quiet">{today < roundDate(c, day) || !c.checkedInOn ? 'ยังไม่ถึง' : 'ไม่ได้ประเมิน'}</Pill>)}
      {!d && f.review && <Box sx={{ width: '100%' }}><ReviewResult review={f.review} /></Box>}
      {d && (
        <Box component="form" sx={{ width: '100%', display: 'grid', gap: 2 }} onSubmit={save}>
          {goals.length > 0 && <Box sx={{ bgcolor: color.page, border: `1px solid ${color.line}`, borderRadius: 1, p: 1.5 }}><Typography variant="body2" color="text.secondary">งานถึงรอบนี้ ใช้ประกอบการให้คะแนน</Typography>{goals.map((g) => <Box key={g.id} sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 200px' }, columnGap: 2, alignItems: 'center', py: 0.5 }}><Typography>{g.title}</Typography><GoalBar goal={g} /></Box>)}</Box>}
          <Box>{REVIEW.map((r) => <StarInput key={r.id} name={`${day}-${r.id}`} label={r.text} words={REVIEW_STARS} value={d.scores[r.id]} onChange={(v) => setD({ ...d, scores: { ...d.scores, [r.id]: v } })} />)}</Box>
          <TextField multiline minRows={2} label="บันทึก (เห็นเฉพาะคุณกับ HR)" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          <TextField multiline minRows={2} label="สิ่งที่ควรทำต่อ (พนักงานเห็นข้อความนี้)" value={d.next} onChange={(e) => setD({ ...d, next: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}><Button onClick={() => setD(null)}>กลับ</Button><Button type="submit" variant="contained" disabled={!complete}>บันทึกผลประเมิน</Button></Box>
        </Box>
      )}
    </Row>
  );
}
export function ReviewResult({ review: r }: { review: RoundReview }) {
  return (
    <>
      {r.scores && REVIEW.map((k) => <StarValue key={k.id} label={k.text} words={REVIEW_STARS} value={r.scores![k.id]} />)}
      {r.note && <Typography sx={{ mt: 0.5, overflowWrap: 'anywhere' }}><Box component="span" sx={{ color: 'text.secondary' }}>บันทึก </Box>{r.note}</Typography>}
      {r.next && <Typography sx={{ mt: 0.5, overflowWrap: 'anywhere' }}><Box component="span" sx={{ color: 'text.secondary' }}>ควรทำต่อ </Box>{r.next}</Typography>}
    </>
  );
}
export function RoundReviews({ c }: { c: OnboardingCase }) {
  return <Section title="ประเมินตามรอบ" icon={RateReviewOutlined}><Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>คำตอบของพนักงานเห็นได้เฉพาะ HR คุณเห็นแค่ว่าส่งแล้วหรือยัง</Typography>{FOLLOW_UP_DAYS.map((d) => <RoundReviewRow key={d} c={c} day={d} />)}</Section>;
}

export function Teaching({ c }: { c: OnboardingCase }) {
  const run = useAction();
  const today = useToday();
  const min = today > c.startDate ? today : c.startDate;
  const [form, setForm] = useState({ date: min, topic: '', trainer: '' });
  const active = isActive(c);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(service.addTeaching(c.id, form), 'เพิ่มตารางสอนงานแล้ว')) setForm({ ...form, topic: '' });
  };
  return (
    <Section title="ตารางสอนงาน" icon={SchoolOutlined}>
      {c.teaching.length === 0 && <Typography color="text.secondary">ยังไม่มีรายการ พนักงานจะเห็นตารางนี้ในหน้าเส้นทางของฉัน</Typography>}
      {c.teaching.map((t) => (
        <Row key={t.id}><Typography sx={{ width: 72, fontWeight: 500 }}>{formatShort(t.date)}</Typography><Box sx={{ flex: '1 1 160px' }}><Typography>{t.topic}</Typography><Typography variant="body2" color="text.secondary">สอนโดย {t.trainer}</Typography></Box>
          {active && <Button aria-label={`ลบ ${t.topic}`} onClick={() => run(service.removeTeaching(c.id, t.id), 'ลบรายการแล้ว')}>ลบ</Button>}</Row>
      ))}
      {active && (
        <Box component="form" onSubmit={submit} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 2 }}>
          <TextField required size="small" type="date" label="วันที่" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: c.startDate } }} sx={{ flex: '1 1 140px' }} />
          <TextField required size="small" label="หัวข้อ" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} sx={{ flex: '2 1 180px' }} />
          <TextField required size="small" label="ผู้สอน" value={form.trainer} onChange={(e) => setForm({ ...form, trainer: e.target.value })} sx={{ flex: '1 1 130px' }} />
          <Button type="submit" variant="outlined">เพิ่ม</Button>
        </Box>
      )}
    </Section>
  );
}
