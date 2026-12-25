'use client';
import { Box, Button, GlobalStyles, Typography } from '@mui/material';
import { PageTitle } from '@/components/ui';
import { formatLong } from '@/domain/schedule';
import { certifiedOn, lessonsOf } from '@/domain/training';
import { useCourses, useDemo, useMyCase } from '@/services';
import { color } from '@/theme/theme';

export default function CertificatePage() {
  const c = useMyCase();
  const courses = useCourses();
  const demo = useDemo()?.enabled;
  if (!c) return null;
  const on = certifiedOn(c);
  const lessons = lessonsOf(c, courses);
  if (!on) return <PageTitle sub={`ผ่านอีก ${lessons.filter((l) => l.task.status !== 'done').length} บทแล้วกลับมาที่หน้านี้`}>ใบรับรองยังไม่พร้อม</PageTitle>;
  return (
    <>
      <GlobalStyles styles={{ '@page': { size: 'A4 landscape', margin: '10mm' }, '@media print': { 'header, [data-screen-only]': { display: 'none !important' }, main: { padding: '0 !important', maxWidth: 'none !important' }, body: { background: '#fff !important', printColorAdjust: 'exact' } } }} />
      <Box data-screen-only><PageTitle sub="กดพิมพ์แล้วเลือกบันทึกเป็น PDF ได้" action={<Button variant="contained" onClick={() => window.print()}>พิมพ์หรือบันทึก PDF</Button>}>ใบรับรองการอบรม</PageTitle></Box>
      <Box component="article" sx={{ bgcolor: '#fff', border: `2px solid ${color.gold}`, borderRadius: 1.5, p: { xs: 3, md: 7 }, textAlign: 'center', '@media print': { minHeight: '180mm', display: 'grid', alignContent: 'center', breakInside: 'avoid' } }}>
        <Typography sx={{ fontFamily: 'var(--font-wordmark)', fontSize: { xs: 34, md: 44 }, fontWeight: 700, color: '#A87B34', lineHeight: 1.2 }}>Supalai</Typography>
        <Typography variant="h2" component="h1" sx={{ mt: 2 }}>ใบรับรองการอบรมพนักงานใหม่</Typography>
        <Typography color="text.secondary" sx={{ mt: 2 }}>มอบให้</Typography>
        <Typography sx={{ fontSize: { xs: 26, md: 38 }, fontWeight: 600, lineHeight: 1.5 }}>{c.name}</Typography>
        <Typography>{c.position} · {c.orgUnit}</Typography>
        <Typography sx={{ mt: 2.5 }}>ผ่านแบบทดสอบครบ {lessons.length} บทเรียน เมื่อวันที่ {formatLong(on)}</Typography>
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0, mt: 2.5, mx: 'auto', maxWidth: 720, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 3, rowGap: 0.5 }}>{lessons.map((l) => <Typography component="li" variant="body2" color="text.secondary" key={l.course.id}>{l.course.title}</Typography>)}</Box>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 4 }}>รหัส {c.manpowerId} · ออกโดยระบบ Onboarding{demo && ' · เอกสารตัวอย่างจากโหมดสาธิต'}</Typography>
      </Box>
    </>
  );
}
