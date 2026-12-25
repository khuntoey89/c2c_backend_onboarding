'use client';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import { Box, Button, Card, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, LinearProgress, Link as MuiLink, MenuItem, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { GOAL_DAYS, type GoalHealth, goalHealth, goalsWith, lastReport, MAX_GOALS, PROGRESS_STEPS } from '@/domain/goals';
import { addDays, formatShort, probationEnd } from '@/domain/schedule';
import { isActive } from '@/domain/status';
import type { Goal, GoalDay, OnboardingCase } from '@/domain/types';
import { type GoalInput, service, useToday } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import { ConfirmButton, Pill, Row, Section } from './ui';

export type Viewer = 'hire' | 'manager' | 'hr';
export const HEALTH: Record<GoalHealth, { text: string; tone: 'good' | 'bad' | 'active' | 'quiet' }> = {
  planned: { text: 'ยังไม่ถึงช่วง', tone: 'quiet' }, onTrack: { text: 'ตรงแผน', tone: 'good' }, quiet: { text: 'ไม่อัปเดตเกิน 7 วัน', tone: 'bad' },
  late: { text: 'เลยกำหนด', tone: 'bad' }, blocked: { text: 'ติดปัญหา', tone: 'bad' }, waiting: { text: 'รอหัวหน้ายืนยัน', tone: 'active' }, confirmed: { text: 'สำเร็จ', tone: 'good' },
};
export function HealthPill({ c, goal }: { c: OnboardingCase; goal: Goal }) {
  const { text, tone } = HEALTH[goalHealth(c, goal, useToday())];
  return <Pill tone={tone}>{text}</Pill>;
}
export function GoalBar({ goal }: { goal: Goal }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 120 }}>
      <LinearProgress variant="determinate" aria-label={`ความคืบหน้า ${goal.title}`} value={goal.progress} color={goal.status === 'confirmed' ? 'success' : 'primary'} sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: color.graySoft }} />
      <Typography sx={{ width: 44, textAlign: 'right', fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{goal.progress}%</Typography>
    </Box>
  );
}

function FormDialog({ title, detail, confirm, valid, onSubmit, onClose, children }: { title: string; detail?: string; confirm: string; valid: boolean; onSubmit: () => Promise<boolean>; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <Box component="form" onSubmit={async (e: React.FormEvent) => { e.preventDefault(); if (valid && (await onSubmit())) onClose(); }}>
        <DialogTitle>{title}{detail && <Typography variant="body2" color="text.secondary">{detail}</Typography>}</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2.5, pt: '12px !important' }}>{children}</DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}><Button onClick={onClose}>กลับ</Button><Button type="submit" variant="contained" disabled={!valid}>{confirm}</Button></DialogActions>
      </Box>
    </Dialog>
  );
}

function ReportDialog({ c, goal: g, onClose }: { c: OnboardingCase; goal: Goal; onClose: () => void }) {
  const run = useAction();
  const [d, setD] = useState({ progress: g.progress, text: '', blocked: '', next: '' });
  const finished = d.progress === 100;
  return (
    <FormDialog title={g.title} detail={`กำหนดส่ง ${formatShort(g.due)}`} confirm={finished ? 'ส่งให้หัวหน้ายืนยัน' : 'ส่งอัปเดต'} valid={Boolean(d.text.trim())} onClose={onClose}
      onSubmit={() => run(service.reportGoal(c.id, g.id, { ...d, blocked: finished ? '' : d.blocked }), finished ? 'ส่งให้หัวหน้ายืนยันแล้ว' : 'ส่งอัปเดตแล้ว')}>
      <Box>
        <Typography id="progress" sx={{ fontWeight: 500, mb: 1 }}>ทำไปถึงไหนแล้ว</Typography>
        <ToggleButtonGroup exclusive fullWidth aria-labelledby="progress" value={d.progress} onChange={(_, v: number | null) => v !== null && setD({ ...d, progress: v })}>
          {PROGRESS_STEPS.map((p) => <ToggleButton key={p} value={p} sx={{ minHeight: 44, fontSize: 15, '&.Mui-selected, &.Mui-selected:hover': { bgcolor: color.gold, color: color.ink } }}>{p}%</ToggleButton>)}
        </ToggleButtonGroup>
      </Box>
      <TextField required multiline minRows={2} label="ทำอะไรไปแล้ว" value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      {!finished && <TextField multiline minRows={2} label="ติดอะไรอยู่ (ไม่บังคับ)" helperText="เขียนช่องนี้แล้วงานจะขึ้นว่าติดปัญหา หัวหน้าได้รับแจ้ง" value={d.blocked} onChange={(e) => setD({ ...d, blocked: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />}
      <TextField multiline label="จะทำอะไรต่อ (ไม่บังคับ)" value={d.next} onChange={(e) => setD({ ...d, next: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
    </FormDialog>
  );
}

/** หัวหน้าตอบกลับ (ปิดงานพร้อมกันได้) หรือให้ทำต่อพร้อมเหตุผล */
function ReplyDialog({ c, goal: g, back, onClose }: { c: OnboardingCase; goal: Goal; back: boolean; onClose: () => void }) {
  const run = useAction();
  const [text, setText] = useState('');
  const [finish, setFinish] = useState(false);
  const send = () => back ? run(service.decideGoal(c.id, g.id, false, text), 'แจ้งให้ทำต่อแล้ว')
    : finish ? run(service.decideGoal(c.id, g.id, true, text), 'ตอบกลับและปิดงานแล้ว') : run(service.replyGoal(c.id, g.id, text), 'ตอบกลับแล้ว');
  return (
    <FormDialog title={back ? 'ให้ทำต่อ' : 'ตอบกลับ'} detail={g.title} confirm={back ? 'ส่งกลับให้ทำต่อ' : finish ? 'ส่งและปิดงาน' : 'ส่งข้อความ'} valid={Boolean(text.trim())} onClose={onClose}
      onSubmit={send}>
      <TextField autoFocus required multiline minRows={3} label={back ? 'ต้องทำอะไรเพิ่ม' : 'ข้อความถึงพนักงาน'} value={text} onChange={(e) => setText(e.target.value)} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      {!back && (
        <Box>
          <FormControlLabel control={<Checkbox checked={finish} onChange={(e) => setFinish(e.target.checked)} />} label="ปิดงานนี้เลย ถือว่าสำเร็จ" />
          <Typography variant="body2" color="text.secondary">{finish ? 'ปิดแล้วเปิดใหม่ไม่ได้ พนักงานอัปเดตงานนี้ต่อไม่ได้' : 'ถ้าไม่เลือก จะส่งแค่ข้อความ งานยังเปิดอยู่'}</Typography>
        </Box>
      )}
    </FormDialog>
  );
}

function GoalDialog({ c, goal: g, day: first, onClose }: { c: OnboardingCase; goal?: Goal; day: GoalDay; onClose: () => void }) {
  const run = useAction();
  const today = useToday();
  const endOf = (day: number) => { const end = addDays(c.startDate, day - 1); return end < today ? probationEnd(c.startDate) : end; };
  const [d, setD] = useState<GoalInput>({ day: g?.day ?? first, title: g?.title ?? '', detail: g?.detail ?? '', due: g?.due ?? endOf(first) });
  return (
    <FormDialog title={g ? 'แก้งาน' : 'มอบงานใหม่'} detail={c.name} confirm={g ? 'บันทึก' : 'มอบงาน'} valid={Boolean(d.title.trim() && d.due)} onClose={onClose}
      onSubmit={() => run(g ? service.editGoal(c.id, g.id, d) : service.addGoal(c.id, d), g ? 'แก้งานแล้ว' : 'มอบงานแล้ว')}>
      <TextField autoFocus required label="ชื่องาน" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
      <TextField multiline minRows={2} label="รายละเอียด งานแบบไหนถือว่าเสร็จ" value={d.detail} onChange={(e) => setD({ ...d, detail: e.target.value })} slotProps={{ htmlInput: { maxLength: 1000 } }} />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
        <TextField select label="ช่วง" value={d.day} onChange={(e) => { const day = Number(e.target.value) as GoalDay; setD({ ...d, day, due: g ? d.due : endOf(day) }); }}>{GOAL_DAYS.map((x) => <MenuItem key={x} value={x}>{x} วัน</MenuItem>)}</TextField>
        <TextField required type="date" label="กำหนดส่ง" value={d.due} onChange={(e) => setD({ ...d, due: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: g && g.due < today ? g.due : today > c.startDate ? today : c.startDate, max: probationEnd(c.startDate) } }} />
      </Box>
    </FormDialog>
  );
}

function Thread({ goal: g }: { goal: Goal }) {
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, mt: 1, p: 0, display: 'grid', gap: 1 }}>
      {[...g.updates].reverse().map((u, i) => (
        <Box component="li" key={g.updates.length - i} sx={{ bgcolor: u.by === 'manager' ? color.goldSoft : color.page, border: `1px solid ${color.line}`, borderRadius: 1, p: 1.5, ml: u.by === 'manager' ? { xs: 2, sm: 4 } : 0 }}>
          <Typography variant="body2" color="text.secondary">{u.by === 'manager' ? 'หัวหน้า' : `พนักงาน · ${u.progress}%`} · {formatShort(u.on)}</Typography>
          <Typography sx={{ overflowWrap: 'anywhere' }}>{u.text}</Typography>
          {u.blocked && <Typography color="error" sx={{ overflowWrap: 'anywhere' }}>ติดปัญหา: {u.blocked}</Typography>}
          {u.next && <Typography color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>ทำต่อ: {u.next}</Typography>}
        </Box>
      ))}
    </Box>
  );
}

export function GoalCard({ c, goal: g, as }: { c: OnboardingCase; goal: Goal; as: Viewer }) {
  const run = useAction();
  const today = useToday();
  const [dialog, setDialog] = useState<'report' | 'reply' | 'back' | 'edit' | null>(null);
  const state = goalHealth(c, g, today);
  const open = isActive(c) && g.status !== 'confirmed';
  const blocked = state === 'blocked' && lastReport(g)?.blocked;
  const close = () => setDialog(null);
  return (
    <Card component="article" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 1 }}>
        <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
          <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>{g.title}</Typography>
          <Typography variant="body2" color={state === 'late' ? 'error' : 'text.secondary'}>{g.status === 'confirmed' && g.confirmedOn ? `ยืนยันเมื่อ ${formatShort(g.confirmedOn)}` : `กำหนดส่ง ${formatShort(g.due)}`} · ช่วง {g.day} วัน</Typography>
        </Box>
        <HealthPill c={c} goal={g} />
      </Box>
      {g.detail && <Typography sx={{ mt: 1, overflowWrap: 'anywhere' }}>{g.detail}</Typography>}
      <Box sx={{ mt: 1.5 }}><GoalBar goal={g} /></Box>
      {blocked && <Box sx={{ mt: 1.5, p: 1.25, borderRadius: 1, bgcolor: color.redSoft, color: color.red, display: 'flex', gap: 1 }}><ErrorOutline fontSize="small" sx={{ mt: 0.25 }} /><Typography sx={{ overflowWrap: 'anywhere' }}>{blocked}</Typography></Box>}
      {g.updates.length > 0 && (
        <Box component="details" sx={{ mt: 1 }}>
          <Typography component="summary" variant="body2" sx={{ cursor: 'pointer', py: 1, color: color.goldDark }}>อัปเดตทั้งหมด {g.updates.length} ครั้ง ล่าสุด {formatShort(g.updates.at(-1)!.on)}</Typography>
          <Thread goal={g} />
        </Box>
      )}
      {open && as !== 'hr' && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
          {as === 'hire' && (c.checkedInOn ? <Button variant={['done', 'todo'].includes(g.status) ? 'outlined' : 'contained'} aria-label={`อัปเดตงาน ${g.title}`} onClick={() => setDialog('report')}>{g.status === 'done' ? 'แก้อัปเดต' : 'อัปเดตงาน'}</Button> : <Typography variant="body2" color="text.secondary">อัปเดตได้หลังเช็กอินวันแรก</Typography>)}
          {as === 'manager' && <>
            {g.status === 'done' && <><Button variant="contained" aria-label={`ยืนยัน ${g.title}`} onClick={() => run(service.decideGoal(c.id, g.id, true), 'ยืนยันงานแล้ว')}>ยืนยันว่าเสร็จ</Button><Button variant="outlined" aria-label={`ให้ทำต่อ ${g.title}`} onClick={() => setDialog('back')}>ให้ทำต่อ</Button></>}
            {c.checkedInOn && g.status !== 'done' && <Button variant="outlined" aria-label={`ตอบกลับ ${g.title}`} onClick={() => setDialog('reply')}>ตอบกลับ</Button>}
            <Button aria-label={`แก้ ${g.title}`} onClick={() => setDialog('edit')}>แก้</Button>
            <ConfirmButton color="error" aria-label={`ลบ ${g.title}`} title={`ลบงาน "${g.title}"`} detail="อัปเดตทั้งหมดของงานนี้จะถูกลบไปด้วย" confirm="ลบงาน" onConfirm={() => run(service.removeGoal(c.id, g.id), 'ลบงานแล้ว')}>ลบ</ConfirmButton>
          </>}
        </Box>
      )}
      {dialog === 'report' && <ReportDialog c={c} goal={g} onClose={close} />}
      {(dialog === 'reply' || dialog === 'back') && <ReplyDialog c={c} goal={g} back={dialog === 'back'} onClose={close} />}
      {dialog === 'edit' && <GoalDialog c={c} goal={g} day={g.day} onClose={close} />}
    </Card>
  );
}

const URGENCY: GoalHealth[] = ['blocked', 'late', 'quiet', 'waiting', 'onTrack', 'planned', 'confirmed'];
/** งานที่ต้องสนใจก่อนอยู่บน งานที่สำเร็จแล้วพับไว้ */
export function GoalsSection({ c, as }: { c: OnboardingCase; as: Viewer }) {
  const today = useToday();
  const [adding, setAdding] = useState(false);
  const rank = (g: Goal) => URGENCY.indexOf(goalHealth(c, g, today));
  const sorted = [...c.goals].sort((a, b) => rank(a) - rank(b) || a.due.localeCompare(b.due));
  const live = sorted.filter((g) => g.status !== 'confirmed');
  const done = sorted.filter((g) => g.status === 'confirmed');
  const free = GOAL_DAYS.filter((day) => c.goals.filter((g) => g.day === day).length < MAX_GOALS);
  const cards = (list: Goal[]) => <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>{list.map((g) => <GoalCard key={g.id} c={c} goal={g} as={as} />)}</Box>;
  return (
    <Section title={as === 'hire' ? 'งานที่ต้องส่ง' : 'งานที่มอบให้'} icon={AssignmentOutlined} urgent={isActive(c) && goalsWith(c, today, 'blocked', 'late', 'quiet').length > 0} count={c.goals.length ? `สำเร็จ ${done.length}/${c.goals.length}` : undefined}
      action={as === 'manager' && isActive(c) && free.length > 0 && <Button variant="outlined" onClick={() => setAdding(true)}>มอบงาน</Button>}>
      {c.goals.length === 0 && <Typography color="text.secondary">{as === 'manager' ? `มอบงานได้ช่วงละไม่เกิน ${MAX_GOALS} งาน พนักงานจะรายงานความคืบหน้าให้คุณที่นี่` : 'หัวหน้ายังไม่ได้มอบงาน'}</Typography>}
      {cards(live)}
      {done.length > 0 && <Box component="details" open={live.length === 0} sx={{ mt: live.length ? 1.5 : 0 }}><Typography component="summary" sx={{ cursor: 'pointer', py: 1 }}>สำเร็จแล้ว {done.length} งาน</Typography>{cards(done)}</Box>}
      {adding && <GoalDialog c={c} day={free.find((day) => addDays(c.startDate, day - 1) >= today) ?? free[0]} onClose={() => setAdding(false)} />}
    </Section>
  );
}

/** สรุปสั้นในหน้าเส้นทาง รายละเอียดอยู่ที่หน้าติดตามงาน */
export function GoalSummary({ c, day }: { c: OnboardingCase; day: GoalDay }) {
  const goals = c.goals.filter((g) => g.day === day);
  if (!goals.length) return <Typography variant="body2" color="text.secondary" sx={{ py: 1 }}>หัวหน้ายังไม่ได้มอบงานช่วงนี้</Typography>;
  return goals.map((g) => (
    <Row key={g.id}>
      <Box sx={{ flex: '1 1 200px', minWidth: 0 }}><MuiLink component={Link} href="/me/tracking" color="inherit" underline="hover" sx={{ overflowWrap: 'anywhere' }}>{g.title}</MuiLink><Typography variant="body2" color="text.secondary">กำหนดส่ง {formatShort(g.due)} · {g.progress}%</Typography></Box>
      <HealthPill c={c} goal={g} />
    </Row>
  ));
}
