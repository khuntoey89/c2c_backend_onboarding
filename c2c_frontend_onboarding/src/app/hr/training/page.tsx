'use client';
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { CourseEditor, newCourse } from '@/components/hr/CourseEditor';
import { Cover } from '@/components/learning';
import { ConfirmButton, DataTable, PageTitle, Pill, ProgressBar, Row, Section } from '@/components/ui';
import { COURSE_CATEGORY } from '@/domain/labels';
import { taskProgress } from '@/domain/progress';
import { isActive } from '@/domain/status';
import { certifiedOn, lessonsOf } from '@/domain/training';
import type { Course } from '@/domain/types';
import { service, useCases, useCourses } from '@/services';
import { color } from '@/theme/theme';

export default function TrainingPage() {
  const all = useCourses();
  const courses = all.filter((c) => !c.archived);
  const run = useAction();
  const people = useCases().filter((c) => isActive(c) && c.checkedInOn);
  const [editing, setEditing] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Course | null>(null);
  const course = courses.find((c) => c.id === editing);
  if (fresh) return <><PageTitle sub="ใส่ในแม่แบบงานทุกแบบให้เอง มีผลกับคนที่ HR ยืนยันข้อมูลหลังจากนี้">เพิ่มหลักสูตร</PageTitle><CourseEditor key={fresh.id} course={fresh} onClose={() => setFresh(null)} /></>;
  if (course) return <><PageTitle sub="มีผลกับคนที่ยังไม่ผ่านบทนี้ คนที่ผ่านแล้วไม่ต้องทำใหม่">แก้ไขหลักสูตร</PageTitle><CourseEditor key={course.id} course={course} onClose={() => setEditing(null)} /></>;
  return (
    <>
      <PageTitle sub="พนักงานเรียนแล้วทำแบบทดสอบ ผ่านแล้วงานอบรมปิดเอง" action={<Button variant="contained" onClick={() => setFresh(newCourse())}>เพิ่มหลักสูตร</Button>}>อบรม</PageTitle>
      <Section title="หลักสูตร" icon={AutoStoriesOutlined} count={`${courses.length} บท`} sx={{ mb: 3 }}>
        {courses.length === 0 && <Typography>ยังไม่มีหลักสูตร กดเพิ่มหลักสูตรเพื่อเริ่ม</Typography>}
        {courses.map((c) => {
          const learners = people.filter((p) => p.tasks.some((t) => t.courseId === c.id && t.status !== 'cancelled'));
          const passed = learners.filter((p) => p.quizzes.some((q) => q.courseId === c.id && q.passed)).length;
          return (
            <Row key={c.id}>
              <Box sx={{ width: 88, borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}><Cover category={c.category} height={56} /></Box>
              <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
                <Typography sx={{ fontWeight: 500 }}>{c.title}</Typography>
                <Typography variant="body2" color="text.secondary">{COURSE_CATEGORY[c.category]} · {c.minutes} นาที · {c.quiz.length} คำถาม{c.videoUrl && ' · มีวิดีโอ'}</Typography>
                <Typography variant="body2" color="text.secondary">{c.orgUnits.length ? `เฉพาะ ${c.orgUnits.join(', ')}` : 'ทุกหน่วยงาน'}</Typography>
              </Box>
              {c.revision === 1 && <Pill tone="active">เนื้อหาตัวอย่าง</Pill>}
              <Typography variant="body2" sx={{ width: 110 }}>{learners.length ? `ผ่าน ${passed} จาก ${learners.length} คน` : 'ยังไม่มีคนเรียน'}</Typography>
              <Button variant="outlined" aria-label={`แก้ไข ${c.title}`} onClick={() => setEditing(c.id)}>แก้ไข</Button>
              <ConfirmButton color="error" aria-label={`ลบ ${c.title}`} title={`ลบหลักสูตร "${c.title}"`} detail="คนที่ยังไม่ผ่านไม่ต้องเรียนบทนี้แล้ว ส่วนคนที่ผ่านแล้วยังมีผลสอบเหมือนเดิม ลบแล้วเรียกคืนไม่ได้" confirm="ลบหลักสูตร" onConfirm={() => run(service.deleteCourse(c.id), 'ลบหลักสูตรแล้ว')}>ลบ</ConfirmButton>
            </Row>
          );
        })}
      </Section>
      <Section title="คนที่เริ่มงานแล้ว" icon={PeopleAltOutlined} count={`${people.length} คน`}>
        <DataTable rows={people.map((p) => ({ p, lessons: lessonsOf(p, all) }))} rowKey={(x) => x.p.id} empty="ยังไม่มีคนเริ่มงาน" columns={[
          { label: 'ชื่อ', minWidth: 170, render: ({ p }) => <MuiLink component={Link} href={`/hr/people/${p.id}?tab=training`} sx={{ color: color.goldDark, fontWeight: 500 }}>{p.name}</MuiLink> },
          { label: 'บทที่ผ่าน', minWidth: 150, render: ({ p, lessons }) => { const v = taskProgress(lessons.map((l) => l.task)); return <ProgressBar value={v} label={`บทเรียนของ ${p.name}`} text={`${v.done}/${v.total} บท`} />; } },
          { label: 'สอบแล้วยังไม่ผ่าน', render: ({ lessons }) => { const failed = lessons.filter((l) => l.result && !l.result.passed); return failed.length ? <Box component="span" sx={{ color: color.red }}>{failed.map((l) => `${l.course.title} ${l.result!.score}/${l.result!.total}`).join(', ')}</Box> : <Box component="span" sx={{ color: color.muted }}>ไม่มี</Box>; } },
          { label: 'ใบรับรอง', render: ({ p }) => (certifiedOn(p) ? <Pill tone="good">ครบทุกบท</Pill> : <Pill tone="quiet">ยังไม่ครบ</Pill>) },
        ]} />
      </Section>
    </>
  );
}
