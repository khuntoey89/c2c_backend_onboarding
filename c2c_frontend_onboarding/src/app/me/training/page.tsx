'use client';
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined';
import EngineeringOutlined from '@mui/icons-material/EngineeringOutlined';
import PlayLessonOutlined from '@mui/icons-material/PlayLessonOutlined';
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined';
import { Box, Button, Card, Chip, LinearProgress, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { Cover, LessonPill } from '@/components/learning';
import { PageTitle, Row, Section, TaskPill } from '@/components/ui';
import { COURSE_CATEGORY } from '@/domain/labels';
import { formatLong, formatShort } from '@/domain/schedule';
import { isOpen } from '@/domain/tasks';
import { certifiedOn, lessonsOf } from '@/domain/training';
import type { CourseCategory } from '@/domain/types';
import { useCourses, useMyCase, useToday } from '@/services';
import { color } from '@/theme/theme';

type Lesson = ReturnType<typeof lessonsOf>[number];

function LessonCard({ lesson: { task, course, result }, today }: { lesson: Lesson; today: string }) {
  const done = !isOpen(task);
  return (
    <Card component={Link} href={`/me/training/${course.id}`} sx={{ display: 'flex', flexDirection: 'column', color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: color.gold }, '&:focus-visible': { outline: `2px solid ${color.goldDark}`, outlineOffset: 2 } }}>
      <Cover category={course.category} />
      <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', flex: 1, gap: 0.75 }}>
        <Typography variant="caption" sx={{ color: color.goldDark }}>{COURSE_CATEGORY[course.category]}</Typography>
        <Typography variant="h3">{course.title}</Typography>
        <Typography variant="body2" color="text.secondary">{course.minutes} นาที · {course.quiz.length} คำถาม{course.videoUrl && ' · มีวิดีโอ'}</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mt: 'auto', pt: 1 }}>
          <LessonPill result={result} done={done} />
          <Typography variant="body2" color={!done && task.due < today ? 'error' : 'text.secondary'}>{done ? result && `คะแนน ${result.score}/${result.total}` : task.due < today ? `เลยกำหนด ${formatShort(task.due)}` : `ภายใน ${formatShort(task.due)}`}</Typography>
        </Box>
      </Box>
    </Card>
  );
}

export default function LearningPage() {
  const c = useMyCase();
  const courses = useCourses();
  const today = useToday();
  const [category, setCategory] = useState<CourseCategory | ''>('');
  if (!c) return null;
  const lessons = lessonsOf(c, courses);
  const passed = lessons.filter((l) => !isOpen(l.task)).length;
  const next = lessons.find((l) => isOpen(l.task));
  const certificate = certifiedOn(c);
  const shown = lessons.filter((l) => !category || l.course.category === category);
  const categories = (Object.keys(COURSE_CATEGORY) as CourseCategory[]).filter((k) => lessons.some((l) => l.course.category === k));
  const onSite = c.tasks.filter((t) => t.training && !t.courseId);
  return (
    <>
      <PageTitle sub="เรียนทีละบท จบบทแล้วทำแบบทดสอบ ถ้ายังไม่ผ่านทำซ้ำได้">ศูนย์การเรียนรู้</PageTitle>
      {lessons.length === 0 ? <Section><Typography>บทเรียนของคุณจะขึ้นที่นี่ เมื่อ HR ยืนยันข้อมูลแล้ว</Typography></Section> : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { md: '290px 1fr' }, gap: 3, alignItems: 'start' }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
            <Section title="ความคืบหน้า" icon={AutoStoriesOutlined}>
              <Typography sx={{ fontSize: 30, fontWeight: 600, lineHeight: 1.3, fontVariantNumeric: 'tabular-nums' }}>{passed}/{lessons.length} <Box component="span" sx={{ fontSize: 15, fontWeight: 400, color: 'text.secondary' }}>บทที่ผ่าน</Box></Typography>
              <LinearProgress variant="determinate" aria-label="บทเรียนที่ผ่าน" value={(passed / lessons.length) * 100} color={passed === lessons.length ? 'success' : 'primary'} sx={{ height: 8, borderRadius: 4, mt: 1, bgcolor: color.graySoft }} />
            </Section>
            {next && (
              <Section title={next.result ? 'ทำแบบทดสอบอีกครั้ง' : 'เรียนต่อ'} icon={PlayLessonOutlined}>
                <Typography variant="h3">{next.course.title}</Typography>
                <Typography variant="body2" color={next.task.due < today ? 'error' : 'text.secondary'} sx={{ mb: 1.5 }}>{next.course.minutes} นาที · {next.task.due < today ? 'เลยกำหนด' : 'ภายใน'} {formatShort(next.task.due)}</Typography>
                <Button component={Link} href={`/me/training/${next.course.id}`} variant="contained" fullWidth>{c.checkedInOn ? 'เริ่มเรียน' : 'อ่านล่วงหน้า'}</Button>
              </Section>
            )}
            <Section title="ใบรับรอง" icon={WorkspacePremiumOutlined}>
              {certificate
                ? <><Typography variant="body2" sx={{ mb: 1.5 }}>ผ่านครบทุกบทเมื่อ {formatLong(certificate)}</Typography><Button component={Link} href="/me/training/certificate" variant={next ? 'outlined' : 'contained'} fullWidth>ดูใบรับรอง</Button></>
                : <Typography variant="body2" color="text.secondary">ผ่านอีก {lessons.length - passed} บทเพื่อรับใบรับรอง</Typography>}
            </Section>
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box role="group" aria-label="หมวดบทเรียน" sx={{ display: 'flex', flexWrap: { md: 'wrap' }, overflowX: { xs: 'auto', md: 'visible' }, scrollbarWidth: 'none', mx: { xs: -2, md: 0 }, px: { xs: 2, md: 0 }, py: 0.25, gap: 1, mb: 2, '& > *': { flexShrink: 0 } }}>
              {(['', ...categories] as const).map((k) => {
                const on = k === category;
                return <Chip key={k} aria-pressed={on} label={`${k ? COURSE_CATEGORY[k] : 'ทั้งหมด'} ${k ? lessons.filter((l) => l.course.category === k).length : lessons.length}`} onClick={() => setCategory(k)} variant={on ? 'filled' : 'outlined'} sx={{ height: 40, borderRadius: 5, px: 0.5, fontSize: 14, bgcolor: on ? color.goldSoft : '#fff', color: on ? color.goldDark : 'text.primary', borderColor: '#CFC6B6', fontWeight: on ? 500 : 400, '&&:hover': { bgcolor: color.goldSoft } }} />;
              })}
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr', lg: 'repeat(3, 1fr)' }, gap: 2 }}>{shown.map((l) => <LessonCard key={l.task.id} lesson={l} today={today} />)}</Box>
            {onSite.length > 0 && !category && (
              <Section title="อบรมกับเจ้าหน้าที่" icon={EngineeringOutlined} sx={{ mt: 3 }}>
                {onSite.map((t) => <Row key={t.id}><Box sx={{ flex: 1 }}><Typography>{t.title}</Typography><Typography variant="body2" color="text.secondary">{formatShort(t.due)} · เจ้าหน้าที่ จป. บันทึกผลให้</Typography></Box><TaskPill task={t} /></Row>)}
              </Section>
            )}
          </Box>
        </Box>
      )}
    </>
  );
}
