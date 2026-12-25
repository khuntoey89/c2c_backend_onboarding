import { FOLLOW_UP_DAYS } from './followups';
import { CASE_STATUS, CORE_SURVEY, DEPARTMENT } from './labels';
import { caseProgress, taskProgress } from './progress';
import { approvedDocs, caseStatus, isActive } from './status';
import { isOverdue } from './tasks';
import type { Department, FollowUpDay, OnboardingCase, SurveyQuestion } from './types';

export function overdueByDepartment(cases: OnboardingCase[], today: string): { department: Department; overdue: number; blocked: number; open: number }[] {
  const tasks = cases.filter(isActive).flatMap((c) => c.tasks);
  return (Object.keys(DEPARTMENT) as Department[])
    .map((department) => {
      const own = tasks.filter((t) => t.department === department && t.status !== 'done' && t.status !== 'cancelled');
      return { department, overdue: own.filter((t) => isOverdue(t, today)).length, blocked: own.filter((t) => t.status === 'blocked').length, open: own.length };
    })
    .filter((r) => r.open > 0)
    .sort((a, b) => b.overdue - a.overdue || b.open - a.open);
}

/** เฉพาะ 3 ข้อที่ถามทุกรอบ จึงเทียบข้ามรอบได้ */
export function surveyAverages(cases: OnboardingCase[]): { day: FollowUpDay; responses: number; average: Partial<Record<SurveyQuestion, number | null>> }[] {
  return FOLLOW_UP_DAYS.map((day) => {
    const answers = cases.flatMap((c) => c.followUps).filter((f) => f.day === day && f.answers).map((f) => f.answers!);
    const avg = (q: SurveyQuestion) => { const v = answers.map((a) => a[q]).filter((x) => x !== undefined); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
    return { day, responses: answers.length, average: Object.fromEntries(CORE_SURVEY.map((q) => [q.id, avg(q.id)])) };
  });
}

/** กัน Excel ตีความข้อความที่ขึ้นต้นด้วย = + - @ เป็นสูตร */
function cell(v: string | number): string {
  const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
export function reportCsv(cases: OnboardingCase[], today: string): string {
  const head = ['รหัส', 'ชื่อ', 'ตำแหน่ง', 'หน่วยงาน', 'วันเริ่มงาน', 'สถานะ', 'ความคืบหน้า %', 'เอกสารผ่าน', 'งานเสร็จ', 'งานทั้งหมด', 'งานเกินกำหนด', 'บทเรียนที่ผ่าน'];
  const rows = cases.map((c) => {
    const t = taskProgress(c.tasks);
    return [c.manpowerId, c.name, c.position, c.orgUnit, c.startDate, CASE_STATUS[caseStatus(c)], caseProgress(c).percent, approvedDocs(c), t.done, t.total, c.tasks.filter((x) => isOverdue(x, today)).length, c.quizzes.filter((q) => q.passed).length];
  });
  // BOM ทำให้ Excel อ่านภาษาไทยถูกต้อง
  return `\uFEFF${[head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')}`;
}
