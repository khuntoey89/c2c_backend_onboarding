'use client';
import { Box, Button, Card, Typography } from '@mui/material';
import Link from 'next/link';
import { PageTitle, Pill, ProgressBar } from '@/components/ui';
import { noticesFor } from '@/domain/notifications';
import { caseProgress } from '@/domain/progress';
import { formatShort, relativeLabel } from '@/domain/schedule';
import { approvedDocs, caseStatus, policiesToAccept } from '@/domain/status';
import { isOpen } from '@/domain/tasks';
import type { CaseStatus, OnboardingCase } from '@/domain/types';
import { useCases, useToday } from '@/services';
import { color } from '@/theme/theme';

const STEPS: { title: string; detail: string; states: CaseStatus[] }[] = [
  { title: 'รอ HR ตรวจ', detail: 'ตรวจข้อมูลและเลือกแม่แบบ', states: ['received', 'pendingReview'] },
  { title: 'รอพนักงาน', detail: 'ข้อมูล เอกสาร และนโยบาย', states: ['infoRequired'] },
  { title: 'กำลังเตรียม', detail: 'ตรวจเอกสาร และเตรียมของ', states: ['preparing'] },
  { title: 'พร้อมเริ่มงาน', detail: 'รอเช็กอินวันแรก', states: ['ready'] },
  { title: 'เริ่มงานแล้ว', detail: 'อบรม ติดตาม และประเมิน', states: ['inProgress'] },
];
const CLOSED: { title: string; state: CaseStatus }[] = [{ title: 'เสร็จสิ้น', state: 'completed' }, { title: 'ยกเลิก', state: 'cancelled' }];

/** สิ่งที่ยังขาดก่อนจะไปขั้นถัดไป */
function remaining(c: OnboardingCase): string {
  const docs = c.documents.length - approvedDocs(c);
  const prep = c.tasks.filter((t) => t.stage === 'prep' && isOpen(t)).length;
  const list = (...parts: (string | false)[]) => parts.filter(Boolean).join(' · ');
  switch (caseStatus(c)) {
    case 'received': return 'ยังไม่ได้เปิดดู';
    case 'pendingReview': return 'รอยืนยันข้อมูล';
    case 'infoRequired': return list(!c.profile && 'ยังไม่กรอกข้อมูล', docs > 0 && `เอกสารเหลือ ${docs}`, policiesToAccept(c).length > 0 && `นโยบายเหลือ ${policiesToAccept(c).length}`);
    case 'preparing': return list(docs > 0 && `เอกสารเหลือ ${docs}`, prep > 0 && `งานเตรียมเหลือ ${prep}`);
    case 'ready': return 'ครบทุกอย่างแล้ว';
    default: { const open = c.tasks.filter(isOpen).length; return open ? `งานเหลือ ${open}` : 'งานครบแล้ว'; }
  }
}

function PersonCard({ c }: { c: OnboardingCase }) {
  const today = useToday();
  const notices = noticesFor({ kind: 'hr' }, [c], today);
  return (
    <Card component={Link} href={`/hr/people/${c.id}`} sx={{ display: 'block', p: 1.75, color: 'inherit', textDecoration: 'none', borderColor: notices.length ? color.red : undefined, '&:hover': { borderColor: notices.length ? color.red : color.gold }, '&:focus-visible': { outline: `2px solid ${color.goldDark}`, outlineOffset: 2 } }}>
      <Typography variant="h3" component="p">{c.name}</Typography>
      <Typography variant="body2" color="text.secondary">{c.position}</Typography>
      <Typography variant="body2" sx={{ mt: 1 }}>เริ่ม {formatShort(c.startDate)} · {relativeLabel(c.startDate, today)}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: c.reviewedOn ? 1 : 0 }}>{remaining(c)}</Typography>
      {notices.map((n) => <Typography key={n.id} variant="body2" color="error" sx={{ mb: 0.5 }}>{n.what}</Typography>)}
      {c.reviewedOn && <ProgressBar value={caseProgress(c)} label={`ความคืบหน้าของ ${c.name}`} />}
    </Card>
  );
}

export default function ProcessPage() {
  const cases = useCases();
  const inStates = (states: CaseStatus[]) => cases.filter((c) => states.includes(caseStatus(c))).sort((a, b) => a.startDate.localeCompare(b.startDate));
  return (
    <>
      <PageTitle sub="สถานะเปลี่ยนเองตามงานที่เสร็จจริง กดที่ชื่อเพื่อดูรายละเอียด" action={<Button component={Link} href="/hr/check-in" variant="contained">เช็กอินวันแรก</Button>}>พนักงานใหม่อยู่ขั้นไหน</PageTitle>
      <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'repeat(5, minmax(0, 1fr))' }, gap: 1.5 }}>
        {STEPS.map((step, i) => {
          const people = inStates(step.states);
          return (
            <Box component="li" key={step.title} sx={{ display: 'flex', flexDirection: 'column', bgcolor: color.graySoft, borderRadius: 1.5, p: 1.25, minHeight: { lg: 380 } }}>
              <Box sx={{ px: 0.5, pt: 0.5, pb: 1.25, minHeight: { lg: 88 } }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}><Typography variant="h3" component="h2">{i + 1}. {step.title}</Typography><Pill tone={people.length ? 'active' : 'quiet'}>{people.length} คน</Pill></Box>
                <Typography variant="caption" color="text.secondary">{step.detail}</Typography>
              </Box>
              <Box sx={{ display: 'grid', gap: 1.25, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'minmax(0, 1fr)' } }}>
                {people.map((c) => <PersonCard key={c.id} c={c} />)}
                {people.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ px: 0.5, pb: 0.5 }}>ยังไม่มีคนในขั้นนี้</Typography>}
              </Box>
            </Box>
          );
        })}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, gap: 1.5, mt: 1.5 }}>
        {CLOSED.map(({ title, state }) => {
          const people = inStates([state]);
          return (
            <Card key={state} sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><Typography variant="h3" component="h2">{title}</Typography><Pill tone="quiet">{people.length} คน</Pill></Box>
              {people.length > 0 && <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, mt: 0.5 }}>{people.map((c) => <Button key={c.id} component={Link} href={`/hr/people/${c.id}`} sx={{ px: 0 }}>{c.name}</Button>)}</Box>}
            </Card>
          );
        })}
      </Box>
    </>
  );
}
