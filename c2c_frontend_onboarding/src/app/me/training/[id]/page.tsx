'use client';
import { Box, Button, FormControlLabel, Radio, RadioGroup, Typography } from '@mui/material';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { LessonBody, QuizHistory, Video } from '@/components/learning';
import { PageTitle, Section } from '@/components/ui';
import { COURSE_CATEGORY } from '@/domain/labels';
import { isActive } from '@/domain/status';
import { lessonsOf, passScore } from '@/domain/training';
import { service, useCourses, useMyCase } from '@/services';
import { color } from '@/theme/theme';

export default function LessonPage() {
  const { id } = useParams<{ id: string }>();
  const c = useMyCase();
  const courses = useCourses();
  const course = courses.find((x) => x.id === id);
  const run = useAction();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [failed, setFailed] = useState<string | null>(null);
  if (!c) return null;
  if (!course || !c.tasks.some((t) => t.courseId === id)) return <PageTitle sub="กลับไปที่เมนูบทเรียนเพื่อเลือกบทที่เป็นของคุณ">ไม่พบบทเรียนนี้</PageTitle>;
  const result = c.quizzes.find((q) => q.courseId === id);
  const next = lessonsOf(c, courses).find((l) => l.task.status !== 'done' && l.course.id !== id);
  const total = course.quiz.length;
  const complete = course.quiz.every((_, i) => answers[i] !== undefined);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    let text: string | null = null;
    const ok = await run(service.submitQuiz(c.id, id, course.quiz.map((_, i) => answers[i])).then((r) => {
      if (!r.passed) text = `ถูก ${r.score} จาก ${r.total} ข้อ ต้องถูกอย่างน้อย ${passScore(r.total)} ข้อ อ่านบทเรียนอีกครั้งแล้วลองใหม่ได้เลย`;
    }), '');
    if (ok) { setFailed(text); setAnswers({}); }
  };
  return (
    <Box sx={{ maxWidth: 720, mx: 'auto' }}>
      <PageTitle sub={`${COURSE_CATEGORY[course.category]} · อ่านประมาณ ${course.minutes} นาที แล้วตอบ ${total} คำถาม`}>{course.title}</PageTitle>
      <Video key={course.id} url={course.videoUrl} title={course.title} category={course.category} />
      <Section sx={{ mb: 3 }}>
        <LessonBody content={course.content} />
        {course.revision === 1 && <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5 }}>เนื้อหาตัวอย่าง ยังไม่ใช่ระเบียบจริงของบริษัท</Typography>}
      </Section>
      {result?.passed ? (
        <Section title="ผ่านบทเรียนนี้แล้ว">
          <Typography sx={{ mb: 2 }}>คะแนนล่าสุด {result.score} จาก {result.total}</Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
            {next ? <Button component={Link} href={`/me/training/${next.course.id}`} variant="contained">บทต่อไป: {next.course.title}</Button> : <Button component={Link} href="/me/training/certificate" variant="contained">ดูใบรับรอง</Button>}
            <Button component={Link} href="/me/training">บทเรียนทั้งหมด</Button>
          </Box>
        </Section>
      ) : !c.checkedInOn || !isActive(c) ? (
        <Section title="แบบทดสอบ"><Typography>ทำแบบทดสอบได้หลังเช็กอินวันแรก ตอนนี้อ่านล่วงหน้าได้</Typography></Section>
      ) : (
        <Section title="แบบทดสอบ">
          {failed && <Typography role="alert" sx={{ bgcolor: color.redSoft, borderRadius: 1, p: 1.5, mb: 2 }}>{failed}</Typography>}
          <Box component="form" onSubmit={submit}>
            {course.quiz.map((q, i) => (
              <Box key={i} sx={{ mb: 3 }}>
                <Typography id={`q-${i}`} sx={{ fontWeight: 500 }}>{i + 1}. {q.text}</Typography>
                <RadioGroup aria-labelledby={`q-${i}`} value={answers[i] ?? null} onChange={(e) => setAnswers((a) => ({ ...a, [i]: Number(e.target.value) }))}>
                  {q.choices.map((choice, x) => <FormControlLabel key={choice} value={x} control={<Radio />} label={choice} />)}
                </RadioGroup>
              </Box>
            ))}
            <Button type="submit" variant="contained" size="large" disabled={!complete}>ส่งคำตอบ</Button>
          </Box>
        </Section>
      )}
      {result && result.history.length > 0 && <Section title="ประวัติแบบทดสอบ" count={`${result.attempts} ครั้ง`} sx={{ mt: 3 }}><QuizHistory result={result} /></Section>}
    </Box>
  );
}
