'use client';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, Checkbox, Typography } from '@mui/material';
import { useParams } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { ViewFile } from '@/components/files';
import { Disclosure, DocPill, Facts, Gate, PageTitle, Pill, ReasonDialog, Stats } from '@/components/ui';
import { deptTitle } from '@/domain/labels';
import { taskProgress } from '@/domain/progress';
import { formatShort, relativeLabel } from '@/domain/schedule';
import { isActive } from '@/domain/status';
import { isOpen, isOverdue } from '@/domain/tasks';
import type { OnboardingCase, Task, TeamDepartment } from '@/domain/types';
import { service, useCases, useToday } from '@/services';
import { color } from '@/theme/theme';

/** ข้อมูลที่ฝ่ายต้องใช้เตรียมงาน viewCase ตัดส่วนที่ฝ่ายไม่มีสิทธิ์เห็นออกแล้ว */
function factsFor(c: OnboardingCase, dept: TeamDepartment, today: string): [string, ReactNode][] {
  const p = c.profile;
  const waiting = 'รอพนักงานกรอก';
  const facts: [string, ReactNode][] = [['เริ่มงาน', `${formatShort(c.startDate)} (${relativeLabel(c.startDate, today)})`], ['ตำแหน่ง', c.position], ['หน่วยงาน', c.orgUnit], ['สถานที่', c.location]];
  if (dept === 'ga') facts.push(['ไซซ์เสื้อ', p?.shirtSize ?? waiting], ['เบอร์รองเท้า', p ? p.shoeSize || 'ไม่ระบุ' : waiting], ['ทะเบียนรถ', p ? p.carPlate || 'ไม่ใช้ที่จอด' : waiting]);
  if (dept === 'payroll') facts.push(['เลขบัญชี', p?.bankAccount ?? waiting]);
  for (const d of c.documents) facts.push(['สมุดบัญชี', <Box key={d.type} sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}><DocPill status={d.status} />{d.file && <ViewFile caseId={c.id} kind={d.type} label={`สมุดบัญชี · ${c.name}`} />}</Box>]);
  return facts;
}

/** เหตุผลที่ฝ่ายยังติ๊กงานนี้เองไม่ได้ */
function lockReason(c: OnboardingCase, t: Task): string | undefined {
  if (!isOpen(t)) return undefined;
  if (t.courseId) return 'ไม่ต้องทำอะไร เสร็จเองเมื่อพนักงานผ่านแบบทดสอบ';
  if (t.stage !== 'prep' && !c.checkedInOn) return 'ติ๊กได้หลังพนักงานเช็กอินวันแรก';
}
const canDo = (c: OnboardingCase, t: Task) => isOpen(t) && !lockReason(c, t);

function CheckRow({ c, task: t }: { c: OnboardingCase; task: Task }) {
  const run = useAction();
  const today = useToday();
  const [asking, setAsking] = useState(false);
  const done = t.status === 'done';
  const lock = lockReason(c, t);
  const late = isOverdue(t, today);
  const id = `${c.id}-${t.id}`;
  const set = (status: Task['status'], text: string, reason?: string) => run(service.updateTask(c.id, t.id, status, reason), text);
  return (
    <Box component="li" sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 1, borderTop: `1px solid ${color.line}` }}>
      <Checkbox
        id={id} checked={done} disabled={Boolean(lock) || Boolean(t.courseId)} color="success" sx={{ ml: -1.25, '& svg': { fontSize: 28 } }}
        onChange={() => (done ? set('todo', 'เอาเครื่องหมายออกแล้ว') : set('done', `${t.title} เสร็จแล้ว`))}
      />
      <Box sx={{ flex: 1, minWidth: 0, pt: 0.75 }}>
        <Typography component="label" htmlFor={id} sx={{ display: 'block', cursor: lock || t.courseId ? 'default' : 'pointer', fontWeight: done || lock ? 400 : 500, color: done || lock ? 'text.secondary' : 'text.primary' }}>{t.title}</Typography>
        <Typography variant="body2" color={late && !lock ? 'error' : 'text.secondary'}>
          {done ? `เสร็จเมื่อ ${formatShort(t.doneOn ?? t.due)}` : lock ?? (late ? `เลยกำหนดแล้ว (${formatShort(t.due)})` : t.due === today ? 'ต้องเสร็จวันนี้' : `ให้เสร็จภายใน ${formatShort(t.due)}`)}
        </Typography>
        {t.status === 'blocked' && <Typography variant="body2" color="error">แจ้ง HR แล้ว: {t.blockedReason}</Typography>}
      </Box>
      {!done && !lock && (t.status === 'blocked'
        ? <Button aria-label={`แก้ปัญหาแล้ว: ${t.title}`} onClick={() => set('todo', 'ทำต่อได้แล้ว')}>แก้ปัญหาแล้ว</Button>
        : <Button aria-label={`แจ้งปัญหา: ${t.title}`} onClick={() => setAsking(true)} sx={{ color: 'text.secondary' }}>แจ้งปัญหา</Button>)}
      <ReasonDialog open={asking} title={t.title} label="ติดปัญหาอะไร HR จะเห็นข้อความนี้" confirm="แจ้งปัญหา" onClose={() => setAsking(false)} onSubmit={(r) => set('blocked', 'แจ้ง HR แล้ว', r)} />
    </Box>
  );
}

function RowStatus({ c }: { c: OnboardingCase }) {
  const today = useToday();
  const open = c.tasks.filter(isOpen);
  const ready = open.filter((t) => canDo(c, t));
  const late = ready.filter((t) => isOverdue(t, today)).length;
  const due = ready.map((t) => t.due).sort()[0];
  if (!open.length) return <Pill tone="good">เสร็จครบ</Pill>;
  if (!due) return <Pill tone="quiet">{open.every((t) => t.courseId) ? 'รอพนักงานเรียน' : 'รอเช็กอินวันแรก'}</Pill>;
  return (
    <>
      {ready.some((t) => t.status === 'blocked') && <Pill tone="bad">ติดปัญหา</Pill>}
      {late > 0 ? <Pill tone="bad">{`เลยกำหนด ${late} งาน`}</Pill> : <Pill tone="active">{due === today ? 'ต้องเสร็จวันนี้' : `ให้เสร็จภายใน ${formatShort(due)}`}</Pill>}
    </>
  );
}

function Block({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return <Box component="section"><Typography variant="h3" component="h4" sx={{ mb: 1 }}>{title}{count !== undefined && ` ${count} งาน`}</Typography>{children}</Box>;
}

function Person({ c, dept, open, onToggle }: { c: OnboardingCase; dept: TeamDepartment; open: boolean; onToggle: () => void }) {
  const today = useToday();
  const tasks = [...c.tasks].sort((a, b) => a.due.localeCompare(b.due));
  const p = taskProgress(tasks);
  const groups = [
    { title: 'ต้องทำ', tasks: tasks.filter((t) => canDo(c, t)) },
    { title: 'ยังทำไม่ได้', tasks: tasks.filter((t) => lockReason(c, t)) },
    { title: 'เสร็จแล้ว', tasks: tasks.filter((t) => t.status === 'done') },
  ].filter((g) => g.tasks.length);
  return (
    <Disclosure
      id={`person-${c.id}`} title={c.name} sub={`${c.position} · เริ่มงาน ${formatShort(c.startDate)}`} open={open} onToggle={onToggle}
      side={<><RowStatus c={c} /><Typography component="span" variant="body2" sx={{ minWidth: 92, textAlign: { sm: 'right' }, fontVariantNumeric: 'tabular-nums' }}>เสร็จ {p.done} จาก {p.total}</Typography></>}
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 2fr) minmax(0, 3fr)' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ bgcolor: color.page, border: `1px solid ${color.line}`, borderRadius: 1.25, p: 2 }}><Block title="ข้อมูลพนักงาน"><Facts items={factsFor(c, dept, today)} /></Block></Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 3 }}>
          {groups.map((g) => <Block key={g.title} title={g.title} count={g.tasks.length}><Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>{g.tasks.map((t) => <CheckRow key={t.id} c={c} task={t} />)}</Box></Block>)}
        </Box>
      </Box>
    </Disclosure>
  );
}

function Queue({ dept }: { dept: TeamDepartment }) {
  const today = useToday();
  // เก็บไว้ที่นี่เพื่อให้แถวยังเปิดอยู่เมื่อติ๊กงานแล้วคนนั้นย้ายกลุ่ม
  const [opened, setOpened] = useState<string[]>([]);
  const toggle = (id: string) => setOpened((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  const cases = useCases().filter((c) => isActive(c) && c.tasks.length);
  const nextDue = (c: OnboardingCase) => c.tasks.filter((t) => canDo(c, t)).map((t) => t.due).sort()[0];
  const now = cases.filter(nextDue).sort((a, b) => nextDue(a).localeCompare(nextDue(b)));
  const later = cases.filter((c) => !nextDue(c) && c.tasks.some(isOpen)).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const done = cases.filter((c) => !c.tasks.some(isOpen));
  const todo = now.flatMap((c) => c.tasks.filter((t) => canDo(c, t)));
  const late = todo.filter((t) => isOverdue(t, today)).length;
  return (
    <>
      <PageTitle sub="กดชื่อพนักงานเพื่อดูข้อมูลและติ๊กงานที่เสร็จ ถ้าทำต่อไม่ได้ให้กดแจ้งปัญหา">{`งาน${deptTitle(dept)}`}</PageTitle>
      <Stats items={[
        { label: 'ทำได้ตอนนี้', value: String(todo.length), unit: 'งาน', icon: ChecklistOutlined },
        { label: 'เลยกำหนด', value: String(late), unit: 'งาน', icon: EventBusyOutlined, alert: late > 0 },
        { label: 'ต้องเตรียมให้', value: String(now.length), unit: 'คน', icon: PeopleAltOutlined },
      ]} />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 4 }}>
        {[{ title: 'ต้องเตรียมให้', people: now }, { title: 'ยังไม่ต้องทำอะไร', people: later }, { title: 'เสร็จครบแล้ว', people: done }].map((g) => g.people.length > 0 && (
          <Box component="section" key={g.title}>
            <Typography variant="h2" sx={{ mb: 1.5 }}>{g.title} {g.people.length} คน</Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>{g.people.map((c) => <Person key={c.id} c={c} dept={dept} open={opened.includes(c.id)} onToggle={() => toggle(c.id)} />)}</Box>
          </Box>
        ))}
      </Box>
    </>
  );
}

export default function TeamPage() {
  const { dept } = useParams<{ dept: string }>();
  return <Gate allow={(r) => r.kind === 'team' && r.department === dept}><Queue dept={dept as TeamDepartment} /></Gate>;
}
