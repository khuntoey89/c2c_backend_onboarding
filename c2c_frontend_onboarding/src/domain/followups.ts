import { CORE_SURVEY } from './labels';
import { addDays, PROBATION_DAYS } from './schedule';
import type { FollowUp, FollowUpDay, OnboardingCase } from './types';

export const FOLLOW_UP_DAYS: FollowUpDay[] = [7, 30, 60, 90];
export type RoundState = 'upcoming' | 'open' | 'answered' | 'missed';

export const roundDate = (c: OnboardingCase, day: number) => addDays(c.startDate, day - 1);
export const followUpOf = (c: OnboardingCase, day: FollowUpDay): FollowUp => c.followUps.find((f) => f.day === day) ?? { day, areas: [] };

/** แต่ละรอบเปิดให้ตอบจนกว่าจะถึงรอบถัดไป */
export function roundState(c: OnboardingCase, day: FollowUpDay, today: string): RoundState {
  if (followUpOf(c, day).answeredOn) return 'answered';
  if (!c.checkedInOn || today < roundDate(c, day)) return 'upcoming';
  const next = FOLLOW_UP_DAYS[FOLLOW_UP_DAYS.indexOf(day) + 1] ?? PROBATION_DAYS;
  return !c.result && today < roundDate(c, next) ? 'open' : 'missed';
}
export const openRound = (c: OnboardingCase, today: string) => FOLLOW_UP_DAYS.find((d) => roundState(c, d, today) === 'open');
export const canNote = (c: OnboardingCase, day: FollowUpDay, today: string) => Boolean(c.checkedInOn) && !c.result && today >= roundDate(c, day);
/** เลือกด้านที่ติดปัญหา เขียนปัญหา หรือให้ 1 ถึง 2 ดาว ถือว่า HR ต้องติดตาม */
export const hasProblem = (f: FollowUp) => Boolean(f.issue) || f.areas.length > 0 || Object.values(f.answers ?? {}).some((v) => v <= 2);
export const unresolvedIssues = (c: OnboardingCase) => c.followUps.filter((f) => hasProblem(f) && !f.issueResolvedOn);

const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
/** เฉลี่ยเฉพาะ 3 ข้อที่ถามทุกรอบ จึงเทียบข้ามรอบได้ */
export const surveyScore = (f: FollowUp) => mean(CORE_SURVEY.map((q) => f.answers?.[q.id]).filter((v) => v !== undefined));
export const reviewScore = (f: FollowUp) => mean(Object.values(f.review?.scores ?? {}));

/** รอบล่าสุดที่มีคะแนน เทียบกับรอบก่อนหน้าที่มีคะแนน ปัดหนึ่งตำแหน่งให้ตรงกับที่แสดง */
export function latestScore(c: OnboardingCase, score: (f: FollowUp) => number | null) {
  const rounds = FOLLOW_UP_DAYS.flatMap((day) => { const v = score(followUpOf(c, day)); return v === null ? [] : [{ day, value: Math.round(v * 10) / 10 }]; });
  const last = rounds.at(-1);
  const before = rounds.at(-2);
  return last && { ...last, before: before && { day: before.day, change: Math.round((last.value - before.value) * 10) / 10 } };
}
