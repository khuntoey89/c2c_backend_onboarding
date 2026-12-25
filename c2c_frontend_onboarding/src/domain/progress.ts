import { approvedDocs } from './status';
import type { OnboardingCase, Task } from './types';

export interface Progress { done: number; total: number; percent: number }
const of = (done: number, total: number): Progress => ({ done, total, percent: total ? Math.round((done / total) * 100) : 0 });

export function taskProgress(tasks: Task[]): Progress {
  const live = tasks.filter((t) => t.status !== 'cancelled');
  return of(live.filter((t) => t.status === 'done').length, live.length);
}

/** งานทุกฝ่าย (รวมบทเรียน) + เอกสาร + ข้อมูลส่วนตัว + นโยบาย ก่อน HR ตรวจยังไม่มีงาน จึงเป็น 0% */
export function caseProgress(c: OnboardingCase): Progress {
  if (!c.reviewedOn) return of(0, 0);
  const tasks = taskProgress(c.tasks);
  return of(
    tasks.done + approvedDocs(c) + (c.profile ? 1 : 0) + c.policies.filter((p) => p.acceptedOn).length,
    tasks.total + c.documents.length + 1 + c.policies.length,
  );
}
