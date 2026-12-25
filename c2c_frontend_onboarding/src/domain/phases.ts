import { roundState } from './followups';
import { dayNumber } from './schedule';
import { stageDone } from './status';
import { isOpen } from './tasks';
import type { FollowUpDay, GoalDay, OnboardingCase } from './types';

export type PhaseId = 'pre' | 'day1' | 'week1' | 'month1' | 'day60' | 'day90';
export interface Phase { id: PhaseId; short: string; title: string; range: string; until: number; round?: FollowUpDay; goalDay?: GoalDay }

/** until = วันที่สุดท้ายของช่วง โดยวันเริ่มงานคือวันที่ 1 */
export const PHASES: Phase[] = [
  { id: 'pre', short: 'ก่อนเริ่ม', title: 'ก่อนเริ่มงาน', range: 'เตรียมข้อมูลและเอกสาร', until: 0 },
  { id: 'day1', short: 'วันแรก', title: 'วันแรก', range: 'วันที่ 1', until: 1 },
  { id: 'week1', short: 'สัปดาห์แรก', title: 'สัปดาห์แรก', range: 'วันที่ 2 ถึง 7', until: 7, round: 7 },
  { id: 'month1', short: 'เดือนแรก', title: 'เดือนแรก', range: 'วันที่ 8 ถึง 30', until: 30, round: 30, goalDay: 30 },
  { id: 'day60', short: '60 วัน', title: '60 วัน', range: 'วันที่ 31 ถึง 60', until: 60, round: 60, goalDay: 60 },
  { id: 'day90', short: '90 วัน', title: '90 วัน', range: 'วันที่ 61 ถึง 90', until: 90, round: 90, goalDay: 90 },
];

/** ช่วงที่อยู่ตอนนี้ตามปฏิทิน หลังวันที่ 90 เป็นช่วงประเมินทดลองงาน จึงไม่อยู่ใน 6 ช่วงนี้ */
export function currentPhase(c: OnboardingCase, today: string): PhaseId | 'probation' {
  const day = dayNumber(c.startDate, today);
  if (!c.checkedInOn) return day < 1 ? 'pre' : 'day1';
  return PHASES.find((p) => p.id !== 'pre' && day <= p.until)?.id ?? 'probation';
}
export const phaseTitle = (id: PhaseId | 'probation') => PHASES.find((p) => p.id === id)?.title ?? 'รอประเมิน';

/** งานและบทเรียนของช่วงนั้น เรียงตามกำหนดเดิมจากแม่แบบ การเลื่อนวันจึงไม่ย้ายช่วง */
export function phaseTasks(c: OnboardingCase, id: PhaseId) {
  const i = PHASES.findIndex((p) => p.id === id);
  return c.tasks
    .filter((t) => (t.stage === 'prep' ? id === 'pre' : t.stage === 'day1' ? id === 'day1' : i >= 2 && t.offset + 1 <= PHASES[i].until && (i === 2 || t.offset + 1 > PHASES[i - 1].until)))
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** เสร็จเมื่องานครบ เป้าหมายยืนยันแล้ว และรอบแบบสอบถามปิดแล้ว ต่างจาก currentPhase ที่ดูแค่ปฏิทิน */
export function phaseDone(c: OnboardingCase, id: PhaseId, today: string): boolean {
  if (id === 'pre') return stageDone(c, 'docs') && stageDone(c, 'prep');
  if (!c.checkedInOn) return false;
  if (id === 'day1') return true;
  const { round, goalDay } = PHASES.find((p) => p.id === id)!;
  return phaseTasks(c, id).every((t) => !isOpen(t))
    && c.goals.filter((g) => g.day === goalDay).every((g) => g.status === 'confirmed')
    && ['answered', 'missed'].includes(roundState(c, round!, today));
}
