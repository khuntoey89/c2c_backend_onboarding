'use client';
import { Box, Button, Checkbox, FormControlLabel, FormGroup, MenuItem, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { Section } from '@/components/ui';
import { COURSE_CATEGORY } from '@/domain/labels';
import { passScore, youtubeId } from '@/domain/training';
import type { Course, CourseCategory, QuizQuestion } from '@/domain/types';
import { service, useOrgUnits } from '@/services';

const BLANK: QuizQuestion = { text: '', choices: ['', '', ''], answer: 0 };
export const newCourse = (): Course => ({ id: `course-${crypto.randomUUID()}`, title: '', category: 'company', minutes: 5, orgUnits: [], content: [], quiz: [{ ...BLANK }] });

export function CourseEditor({ course, onClose }: { course: Course; onClose: () => void }) {
  const run = useAction();
  const units = useOrgUnits();
  const [d, setD] = useState(course);
  const badVideo = Boolean(d.videoUrl?.trim()) && !youtubeId(d.videoUrl!.trim());
  const setQ = (i: number, patch: Partial<QuizQuestion>) => setD({ ...d, quiz: d.quiz.map((q, x) => (x === i ? { ...q, ...patch } : q)) });
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = { ...d, videoUrl: d.videoUrl?.trim() || undefined, content: d.content.map((p) => p.trim()).filter(Boolean) };
    if (await run(service.saveCourse(clean), course.revision ? 'บันทึกหลักสูตรแล้ว' : 'เพิ่มหลักสูตรแล้ว')) onClose();
  };
  return (
    <Box component="form" onSubmit={save} sx={{ display: 'grid', gap: 3, maxWidth: 820 }}>
      <Section title="บทเรียน">
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, my: 1.5 }}>
          <TextField required label="ชื่อหลักสูตร" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} sx={{ flex: '1 1 260px' }} />
          <TextField required type="number" label="เวลาอ่าน (นาที)" value={d.minutes} onChange={(e) => setD({ ...d, minutes: Number(e.target.value) })} slotProps={{ htmlInput: { min: 1, max: 120 } }} sx={{ width: 150 }} />
          <TextField select label="หมวด" value={d.category} onChange={(e) => setD({ ...d, category: e.target.value as CourseCategory })} sx={{ flex: '1 1 220px' }}>{(Object.keys(COURSE_CATEGORY) as CourseCategory[]).map((k) => <MenuItem key={k} value={k}>{COURSE_CATEGORY[k]}</MenuItem>)}</TextField>
          <TextField type="url" label="ลิงก์ YouTube (ไม่บังคับ)" value={d.videoUrl ?? ''} error={badVideo} helperText={badVideo ? 'ใช้ได้เฉพาะลิงก์วิดีโอ YouTube' : undefined} onChange={(e) => setD({ ...d, videoUrl: e.target.value })} sx={{ flex: '2 1 300px' }} />
        </Box>
        <TextField required fullWidth multiline minRows={5} label="เนื้อหา (1 บรรทัดต่อ 1 ย่อหน้า)" helperText="ขึ้นต้นบรรทัดด้วย - เพื่อแสดงเป็นขั้นตอน 1, 2, 3" value={d.content.join('\n')} onChange={(e) => setD({ ...d, content: e.target.value.split('\n') })} />
      </Section>
      <Section title="ใครต้องเรียน">
        <Typography variant="body2" color="text.secondary">ไม่เลือกเลย หมายถึงพนักงานใหม่ทุกคน การเปลี่ยนมีผลกับคนที่ HR ยืนยันข้อมูลหลังจากนี้</Typography>
        <FormGroup row>{units.map((u) => <FormControlLabel key={u.name} label={u.name} control={<Checkbox checked={d.orgUnits.includes(u.name)} onChange={(_, on) => setD({ ...d, orgUnits: on ? [...d.orgUnits, u.name] : d.orgUnits.filter((x) => x !== u.name) })} />} />)}</FormGroup>
      </Section>
      <Section title="แบบทดสอบ" action={<Typography variant="body2" color="text.secondary">ผ่านเมื่อถูก {passScore(d.quiz.length)} จาก {d.quiz.length} ข้อ</Typography>}>
        {d.quiz.map((q, i) => (
          <Box key={i} component="fieldset" sx={{ border: 0, p: 0, m: 0, mb: 3 }}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField required fullWidth size="small" label={`คำถามข้อ ${i + 1}`} value={q.text} onChange={(e) => setQ(i, { text: e.target.value })} />
              {d.quiz.length > 1 && <Button color="error" aria-label={`ลบข้อ ${i + 1}`} onClick={() => setD({ ...d, quiz: d.quiz.filter((_, x) => x !== i) })}>ลบ</Button>}
            </Box>
            <RadioGroup aria-label={`คำตอบที่ถูกของข้อ ${i + 1}`} value={q.answer} onChange={(e) => setQ(i, { answer: Number(e.target.value) })} sx={{ mt: 1, gap: 0.75 }}>
              {q.choices.map((c, x) => (
                <Box key={x} sx={{ display: 'flex', alignItems: 'center' }}>
                  <FormControlLabel value={x} control={<Radio slotProps={{ input: { 'aria-label': `ตัวเลือก ${x + 1} เป็นคำตอบที่ถูก` } }} />} label="" sx={{ mr: 0 }} />
                  <TextField required fullWidth size="small" value={c} onChange={(e) => setQ(i, { choices: q.choices.map((v, y) => (y === x ? e.target.value : v)) })} slotProps={{ htmlInput: { 'aria-label': `ข้อ ${i + 1} ตัวเลือก ${x + 1}` } }} />
                </Box>
              ))}
            </RadioGroup>
          </Box>
        ))}
        <Button variant="outlined" onClick={() => setD({ ...d, quiz: [...d.quiz, { ...BLANK }] })}>เพิ่มคำถาม</Button>
      </Section>
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}><Button onClick={onClose}>กลับ</Button><Button type="submit" variant="contained" disabled={badVideo}>{course.revision ? 'บันทึกหลักสูตร' : 'เพิ่มหลักสูตร'}</Button></Box>
    </Box>
  );
}
