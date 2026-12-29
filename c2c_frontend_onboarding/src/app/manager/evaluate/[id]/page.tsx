'use client';
import { Box, Button, FormControlLabel, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { PageTitle, Row, Section } from '@/components/ui';
import { CRITERIA } from '@/domain/labels';
import { dayNumber, evaluationOpens, formatLong, probationEnd } from '@/domain/schedule';
import { canEvaluate } from '@/domain/status';
import type { Criterion } from '@/domain/types';
import { service, useCases, useToday } from '@/services';

export default function EvaluatePage() {
  const { id } = useParams<{ id: string }>();
  const c = useCases().find((x) => x.id === id);
  const today = useToday();
  const run = useAction();
  const router = useRouter();
  const [scores, setScores] = useState<Partial<Record<Criterion, boolean>>>({});
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [comment, setComment] = useState('');
  if (!c) return <PageTitle sub="คนนี้อาจอยู่หน่วยงานอื่น">ไม่พบพนักงานในทีมของคุณ</PageTitle>;
  if (c.evaluation) return <PageTitle sub={`ส่งให้ HR เมื่อ ${formatLong(c.evaluation.submittedOn)}${c.result ? '' : ' รอ HR ยืนยันผล'}`}>ส่งผลประเมินของ {c.name} แล้ว</PageTitle>;
  if (!canEvaluate(c, today)) return <PageTitle sub={`ประเมินได้ตั้งแต่ ${formatLong(evaluationOpens(c.startDate))}`}>ยังไม่ถึงเวลาประเมิน {c.name}</PageTitle>;

  const complete = CRITERIA.every((k) => scores[k.id] !== undefined) && recommend !== null && (recommend || comment.trim());
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complete) return;
    if (await run(service.submitEvaluation(c.id, { scores: scores as Record<Criterion, boolean>, comment, recommendPass: recommend }), 'ส่งผลประเมินให้ HR แล้ว')) router.push('/manager');
  };
  return (
    <Box component="form" onSubmit={submit} sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub={`${c.position} · วันที่ ${dayNumber(c.startDate, today)} · ครบกำหนด ${formatLong(probationEnd(c.startDate))}`}>ประเมินทดลองงานของ {c.name}</PageTitle>
      <Section title="4 ด้าน" sx={{ mb: 2.5 }}>
        {CRITERIA.map((k) => (
          <Row key={k.id}>
            <Typography id={`c-${k.id}`} sx={{ flex: '1 1 220px' }}>{k.label}</Typography>
            <RadioGroup row aria-labelledby={`c-${k.id}`} value={scores[k.id] ?? null} onChange={(e) => setScores((s) => ({ ...s, [k.id]: e.target.value === 'true' }))}>
              <FormControlLabel value={true} control={<Radio />} label="ผ่าน" /><FormControlLabel value={false} control={<Radio />} label="ควรพัฒนา" />
            </RadioGroup>
          </Row>
        ))}
      </Section>
      <Section title="ความเห็นของหัวหน้า">
        <RadioGroup aria-label="ผลที่เสนอ" value={recommend} onChange={(e) => setRecommend(e.target.value === 'true')}>
          <FormControlLabel value={true} control={<Radio />} label="เห็นควรให้ผ่านทดลองงาน" /><FormControlLabel value={false} control={<Radio />} label="เห็นควรไม่ให้ผ่าน" />
        </RadioGroup>
        <TextField fullWidth multiline minRows={3} required={recommend === false} label={recommend === false ? 'เหตุผล' : 'ความเห็นเพิ่มเติม (ไม่บังคับ)'} value={comment} onChange={(e) => setComment(e.target.value)} sx={{ my: 2 }} />
        <Button type="submit" variant="contained" size="large" disabled={!complete}>ส่งผลประเมินให้ HR</Button>
      </Section>
    </Box>
  );
}
