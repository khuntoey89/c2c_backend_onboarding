import { addDays } from './schedule';
import type { Course, ManpowerData, Task, TemplateItem } from './types';

/** ข้ามงานหน้าไซต์ของคนประจำสำนักงาน และบทเรียนของหน่วยงานอื่น */
export function createTasks(items: TemplateItem[], courses: Course[], { startDate, workplace, orgUnit }: Pick<ManpowerData, 'startDate' | 'workplace' | 'orgUnit'>): Task[] {
  const others = courses.filter((c) => c.orgUnits.length && !c.orgUnits.includes(orgUnit)).map((c) => c.id);
  return items
    .filter((t) => t.active && (!t.siteOnly || workplace === 'site') && !others.includes(t.courseId ?? ''))
    .map((t) => ({
      id: t.id, templateId: t.id, department: t.department, title: t.title, offset: t.offset,
      stage: t.stage, training: t.training, courseId: t.courseId, due: addDays(startDate, t.offset), status: 'todo',
    }));
}

/** เลื่อนเฉพาะงานที่ยังไม่เสร็จ งานที่เสร็จแล้วเก็บกำหนดเดิมไว้เป็นประวัติ */
export const rescheduleTasks = (tasks: Task[], startDate: string): Task[] =>
  tasks.map((t) => (t.status === 'done' || t.status === 'cancelled' ? t : { ...t, due: addDays(startDate, t.offset) }));

export const isOpen = (task: Task) => task.status !== 'done' && task.status !== 'cancelled';
export const isOverdue = (task: Task, today: string) => isOpen(task) && task.due < today;
export const isStuck = (task: Task, today: string) => task.status === 'blocked' || isOverdue(task, today);
