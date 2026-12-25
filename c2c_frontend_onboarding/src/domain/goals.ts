import { addDays, diffDays } from './schedule';
import type { Goal, GoalDay, OnboardingCase } from './types';

export const GOAL_DAYS: GoalDay[] = [30, 60, 90];
export const MAX_GOALS = 3;
export const PROGRESS_STEPS = [0, 25, 50, 75, 100];
/** ไม่มีอัปเดตนานกว่านี้ถือว่าเงียบเกินไป */
export const QUIET_DAYS = 7;

/** late = เลยกำหนด, quiet = ไม่อัปเดตเกิน 7 วัน, planned = ยังไม่ถึงช่วงของงานนี้ */
export type GoalHealth = 'planned' | 'onTrack' | 'quiet' | 'late' | 'blocked' | 'waiting' | 'confirmed';

export const lastReport = (g: Goal) => g.updates.filter((u) => u.by === 'hire').at(-1);
const phaseStart = (c: OnboardingCase, day: GoalDay) => addDays(c.startDate, day - 30);

export function goalHealth(c: OnboardingCase, g: Goal, today: string): GoalHealth {
  if (g.status === 'confirmed') return 'confirmed';
  if (g.status === 'done') return 'waiting';
  const last = lastReport(g);
  if (last?.blocked) return 'blocked';
  if (!c.checkedInOn) return 'planned';
  if (g.due < today) return 'late';
  const starts = phaseStart(c, g.day);
  if (!last && today < starts) return 'planned';
  const since = [g.setOn, starts, last?.on ?? ''].sort().at(-1)!;
  return diffDays(since, today) > QUIET_DAYS ? 'quiet' : 'onTrack';
}
export const goalsWith = (c: OnboardingCase, today: string, ...states: GoalHealth[]) => c.goals.filter((g) => states.includes(goalHealth(c, g, today)));
