import type { Course, OnboardingCase, QuizResult } from './types';

export const PASS_RATIO = 2 / 3;
export const passScore = (total: number) => Math.ceil(total * PASS_RATIO);

/** ผ่านแล้วถือว่าผ่านตลอด แม้ทำซ้ำแล้วได้คะแนนน้อยลง */
export function gradeQuiz(course: Course, answers: number[], previous: QuizResult | undefined, on: string): QuizResult {
  const total = course.quiz.length;
  const score = course.quiz.filter((q, i) => q.answer === answers[i]).length;
  const passed = score >= passScore(total);
  return { courseId: course.id, score, total, attempts: (previous?.attempts ?? 0) + 1, passed: Boolean(previous?.passed) || passed, on, history: [...(previous?.history ?? []), { score, total, passed, on }] };
}

const YOUTUBE = /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/]\S*)?$/;
export const youtubeId = (url: string | undefined) => url?.match(YOUTUBE)?.[1];

export const coursesFor = (courses: Course[], orgUnit: string) => courses.filter((c) => !c.orgUnits.length || c.orgUnits.includes(orgUnit));
/** บทเรียนของคนนี้ เรียงตามกำหนด */
export const lessonsOf = (c: OnboardingCase, courses: Course[]) => c.tasks
  .filter((t) => t.courseId && t.status !== 'cancelled')
  .sort((a, b) => a.due.localeCompare(b.due))
  .flatMap((task) => {
    const course = courses.find((x) => x.id === task.courseId);
    return course ? [{ task, course, result: c.quizzes.find((q) => q.courseId === course.id) }] : [];
  });
/** ผ่านครบทุกบท คืนวันที่ผ่านบทสุดท้าย */
export function certifiedOn(c: OnboardingCase): string | undefined {
  const own = c.tasks.filter((t) => t.courseId && t.status !== 'cancelled');
  return own.length && own.every((t) => t.status === 'done') ? own.map((t) => t.doneOn ?? t.due).sort().at(-1) : undefined;
}

export function courseProblem(c: Course): string | null {
  if (!c.title.trim()) return 'กรุณาตั้งชื่อหลักสูตร';
  if (!c.content.some((p) => p.trim())) return 'กรุณาใส่เนื้อหา';
  if (c.videoUrl && !youtubeId(c.videoUrl)) return 'ใช้ได้เฉพาะลิงก์วิดีโอ YouTube';
  if (!c.quiz.length) return 'ต้องมีคำถามอย่างน้อย 1 ข้อ';
  if (c.quiz.some((q) => !q.text.trim() || q.choices.length < 2 || q.choices.some((x) => !x.trim()) || q.answer === undefined || !q.choices[q.answer])) return 'กรอกคำถาม ตัวเลือก และคำตอบให้ครบ';
  return null;
}
