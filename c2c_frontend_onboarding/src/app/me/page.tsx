'use client';
import CheckCircle from '@mui/icons-material/CheckCircle';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import { Box, Button, LinearProgress, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';
import { Agenda } from '@/components/Agenda';
import { BoardingPass } from '@/components/BoardingPass';
import { ProgressBar, Row, Section } from '@/components/ui';
import { CRITERIA, DEPARTMENT } from '@/domain/labels';
import { caseProgress, type Progress } from '@/domain/progress';
import { docsToSend, isActive, nextStep, waitingForContract } from '@/domain/status';
import { isOpen } from '@/domain/tasks';
import type { Department, OnboardingCase } from '@/domain/types';
import { useMyCase, useSettings, useToday } from '@/services';
import { color } from '@/theme/theme';

/** สิ่งที่พนักงานทำเอง ครบแล้วไม่ต้องรอใคร */
function myChecklist(c: OnboardingCase): { text: string; detail: string; done: boolean; href: string }[] {
  const toSend = docsToSend(c).length + (waitingForContract(c) ? 1 : 0);
  const accepted = c.policies.filter((p) => p.acceptedOn).length;
  const courses = c.tasks.filter((t) => t.courseId);
  const passed = courses.filter((t) => !isOpen(t)).length;
  return [
    { text: 'กรอกข้อมูลของฉัน', detail: c.profile ? 'กรอกแล้ว' : 'ยังไม่กรอก', done: Boolean(c.profile), href: '/me/profile' },
    { text: 'ส่งเอกสาร', detail: `ส่งแล้ว ${c.documents.length - toSend} จาก ${c.documents.length}`, done: toSend === 0, href: '/me/documents' },
    { text: 'อ่านนโยบาย', detail: `ยอมรับแล้ว ${accepted} จาก ${c.policies.length}`, done: accepted === c.policies.length, href: '/me/policies' },
    { text: 'เรียนบทเรียน', detail: `ผ่านแล้ว ${passed} จาก ${courses.length}`, done: passed === courses.length, href: '/me/training' },
  ];
}

function Checklist({ c, progress }: { c: OnboardingCase; progress: Progress }) {
  return (
    <Section title="รายการของคุณ">
      <ProgressBar value={progress} label="ความคืบหน้าทั้งหมด" text={`ทั้งหมดรวมงานของทุกฝ่าย เสร็จ ${progress.percent}%`} />
      <Box sx={{ mt: 1 }}>
        {myChecklist(c).map((i) => (
          <Row key={i.href} sx={{ flexWrap: 'nowrap' }}>
            {i.done ? <CheckCircle titleAccess="เสร็จแล้ว" sx={{ color: color.green }} /> : <RadioButtonUnchecked titleAccess="ยังไม่เสร็จ" sx={{ color: color.muted }} />}
            <Box><MuiLink component={Link} href={i.href} color="inherit" underline="hover">{i.text}</MuiLink><Typography variant="body2" color="text.secondary">{i.detail}</Typography></Box>
          </Row>
        ))}
      </Box>
    </Section>
  );
}

function HrContact() {
  const { hrContact: h } = useSettings();
  return (
    <Section title="มีคำถาม ถาม HR ได้เลย">
      <Typography>{h.name}</Typography>
      <Typography>{h.phone}</Typography>
      <Typography><MuiLink href={`mailto:${h.email}`} color="inherit">{h.email}</MuiLink></Typography>
      <Typography variant="body2" color="text.secondary">{h.hours}</Typography>
    </Section>
  );
}

export default function MePage() {
  const c = useMyCase();
  const today = useToday();
  if (!c) return null;
  const next = nextStep(c, today);
  const prep = c.tasks.filter((t) => t.stage === 'prep');
  const departments = [...new Set(prep.map((t) => t.department))] as Department[];

  return (
    <Box sx={{ display: 'grid', gap: 3 }}>
      <Typography variant="h1" sx={{ mb: -1 }}>{c.checkedInOn ? 'สวัสดี' : 'ยินดีต้อนรับ'} คุณ{c.name.split(' ')[0]}</Typography>
      <Box component="section" aria-label="สิ่งที่ต้องทำต่อไป" sx={{ bgcolor: color.goldSoft, borderRadius: 1.5, p: { xs: 2.5, sm: 3 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box><Typography variant="h2">{next.title}</Typography><Typography>{next.detail}</Typography></Box>
        {next.href && <Button component={Link} href={next.href} variant="contained" size="large" sx={{ width: { xs: '100%', sm: 'auto' } }}>{next.action}</Button>}
      </Box>
      <BoardingPass c={c} today={today} />
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, gap: 3 }}><Checklist c={c} progress={caseProgress(c)} /><HrContact /></Box>
      {!c.checkedInOn && isActive(c) && (
        <Box sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, gap: 3 }}>
          <Section title="ทีมกำลังเตรียมให้คุณ">
            {departments.map((d) => {
              const list = prep.filter((t) => t.department === d);
              const done = list.filter((t) => t.status === 'done').length;
              return (
                <Row key={d}>
                  <Box sx={{ flex: '1 1 180px' }}><Typography variant="h3" component="p">{DEPARTMENT[d]}</Typography><Typography variant="body2" color="text.secondary">{list.map((t) => t.title).join(' · ')}</Typography></Box>
                  <Box sx={{ width: 110 }}><Typography variant="caption">{done === list.length ? 'พร้อมแล้ว' : `เสร็จ ${done} จาก ${list.length}`}</Typography>
                    <LinearProgress variant="determinate" aria-label={`ความคืบหน้า ${DEPARTMENT[d]}`} color={done === list.length ? 'success' : 'primary'} value={(done / list.length) * 100} sx={{ borderRadius: 2, height: 6, bgcolor: color.graySoft }} /></Box>
                </Row>
              );
            })}
          </Section>
          <Section title="วันแรกของคุณ">
            <Agenda />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>หัวหน้าของคุณคือ {c.managerName}</Typography>
          </Section>
        </Box>
      )}
      {c.result && c.evaluation && (
        <Section title="ผลการประเมิน">
          {CRITERIA.map((k) => <Row key={k.id}><Typography sx={{ flex: 1 }}>{k.label}</Typography><Typography color={c.evaluation!.scores?.[k.id] ? 'success.main' : 'error.main'}>{c.evaluation!.scores?.[k.id] ? 'ผ่าน' : 'ควรพัฒนา'}</Typography></Row>)}
        </Section>
      )}
    </Box>
  );
}
