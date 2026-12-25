import { FOLLOW_UP_DAYS, followUpOf, openRound, roundDate, unresolvedIssues } from './followups';
import { goalsWith } from './goals';
import { docLabel, RECIPIENT } from './labels';
import { toAnswer, waitingFor } from './requests';
import { addDays, diffDays, formatShort, probationEnd } from './schedule';
import { canConfirmPass, canEvaluate, docsToSend, isActive, policiesToAccept, stageDone, waitingForContract } from './status';
import { isOverdue, isStuck } from './tasks';
import { viewCase } from './permissions';
import type { OnboardingCase, Role } from './types';

/** who คือคนที่เรื่องนี้พูดถึง พนักงานใหม่เห็นแต่เรื่องของตัวเองจึงไม่มี */
export interface Notice { id: string; who?: string; what: string; href: string }
export const noticeText = (n: Notice) => (n.who ? `${n.who}: ${n.what}` : n.what);
/** ให้ส่งเอกสารครบก่อนเริ่มงาน 7 วัน */
export const DOC_DUE_OFFSET = -7;

/** คำนวณจากสถานะปัจจุบัน จึงหายไปเองเมื่อเรื่องนั้นจัดการแล้ว */
export function noticesFor(role: Role, cases: OnboardingCase[], today: string): Notice[] {
  const out: Notice[] = [];
  for (const c of cases.filter(isActive)) {
    const add = (key: string, what: string, href: string) => out.push({ id: `${c.id}-${key}`, who: role.kind === 'hire' ? undefined : c.name, what, href });
    const left = diffDays(today, c.startDate);
    const late = c.tasks.filter((t) => isOverdue(t, today));
    if (role.kind === 'hr') {
      const href = `/hr/people/${c.id}`;
      if (!c.reviewedOn) { add('new', 'เข้าระบบใหม่ รอตรวจข้อมูล', href); continue; }
      const pending = c.documents.filter((d) => d.status === 'pending').length;
      if (!c.checkedInOn && left <= 0) add('checkin', 'ถึงวันเริ่มงานแล้ว รอเช็กอิน', '/hr/check-in');
      if (canConfirmPass(c, today)) add('confirm', 'รอยืนยันผลทดลองงาน', '/hr/evaluations');
      if (waitingForContract(c)) add('contract', 'ยังไม่แนบสัญญาจ้างฉบับให้เซ็น', `${href}?tab=documents`);
      if (pending) add('docs', `มีเอกสารรอตรวจ ${pending} รายการ`, '/hr/documents');
      for (const t of c.tasks.filter((t) => t.status === 'blocked')) add(t.id, `${t.title} ติดปัญหา`, `${href}?tab=tasks`);
      if (late.length) add('late', `มีงานเกินกำหนด ${late.length} รายการ`, `${href}?tab=tasks`);
      const asks = toAnswer(c, 'hr').length;
      if (asks) add('ask', `มีเรื่องรอ HR ตอบ ${asks} เรื่อง`, `${href}?tab=followups`);
      for (const f of unresolvedIssues(c)) add(`issue-${f.day}`, `ติดปัญหาในรอบวันที่ ${f.day}`, `${href}?tab=followups`);
      if (!c.checkedInOn && left > 0 && left <= 3 && !(stageDone(c, 'docs') && stageDone(c, 'prep'))) add('soon', `เริ่มงานในอีก ${left} วัน แต่ยังไม่พร้อม`, href);
    } else if (role.kind === 'manager') {
      const href = `/manager/people/${c.id}`;
      if (canEvaluate(c, today)) add('eval', `ประเมินทดลองงาน ภายใน ${formatShort(probationEnd(c.startDate))}`, `/manager/evaluate/${c.id}`);
      if (!c.buddy && !c.checkedInOn) add('buddy', 'ยังไม่ได้เลือก Buddy', href);
      if (!c.checkedInOn && left > 0 && left <= 3) add('soon', `เริ่มงานในอีก ${left} วัน`, href);
      const asks = toAnswer(c, 'manager').length;
      if (asks) add('ask', `มีเรื่องรอคุณตอบ ${asks} เรื่อง`, href);
      const count = (...states: Parameters<typeof goalsWith>[2][]) => goalsWith(c, today, ...states).length;
      if (count('waiting')) add('goals', `มีงานรอยืนยัน ${count('waiting')} งาน`, href);
      if (count('blocked')) add('blocked', `มีงานติดปัญหา ${count('blocked')} งาน`, href);
      if (count('late')) add('late', `มีงานเลยกำหนด ${count('late')} งาน`, href);
      if (count('quiet')) add('quiet', `มีงานไม่อัปเดตเกิน 7 วัน ${count('quiet')} งาน`, href);
      const talk = FOLLOW_UP_DAYS.filter((d) => c.checkedInOn && today >= roundDate(c, d)).at(-1);
      if (talk && !followUpOf(c, talk).review) add('talk', `ถึงรอบประเมินวันที่ ${talk}`, href);
    } else if (role.kind === 'team') {
      const href = `/team/${role.department}`;
      const fresh = c.tasks.filter((t) => t.status === 'todo' && !t.courseId).length;
      if (fresh && c.reviewedOn && diffDays(c.reviewedOn, today) <= 1) add('new', `มีงานใหม่ ${fresh} รายการ`, href);
      if (late.length) add('late', `มีงานเกินกำหนด ${late.length} รายการ`, href);
    } else {
      for (const d of c.documents.filter((d) => d.status === 'rejected')) add(d.type, `${docLabel(d.type)}ต้องส่งใหม่: ${d.reason}`, '/me/documents');
      const toSend = docsToSend(c).filter((d) => d.status === 'missing').length;
      const dueOn = addDays(c.startDate, DOC_DUE_OFFSET);
      if (toSend && !c.checkedInOn && diffDays(today, dueOn) <= 7) add('docs', `ส่งเอกสารอีก ${toSend} รายการ ภายใน ${formatShort(dueOn)}`, '/me/documents');
      const policies = policiesToAccept(c).length;
      if (policies) add('policy', `มีนโยบายรอให้อ่าน ${policies} ฉบับ`, '/me/policies');
      const round = openRound(c, today);
      const [late, quiet] = [goalsWith(c, today, 'late').length, goalsWith(c, today, 'quiet').length];
      if (late) add('goal-late', `มีงานเลยกำหนด ${late} งาน`, '/me/tracking');
      if (quiet) add('goal-quiet', `มีงานที่ไม่ได้อัปเดตเกิน 7 วัน ${quiet} งาน`, '/me/tracking');
      for (const to of ['manager', 'hr'] as const) {
        const answered = c.requests.filter((r) => r.to === to && waitingFor(r) === 'hire').length;
        if (answered) add(`ask-${to}`, `${RECIPIENT[to]}ตอบเรื่องของคุณแล้ว ${answered} เรื่อง`, '/me/tracking');
      }
      if (round) add(`round-${round}`, `แบบประเมินครบ ${round} วันรอคุณอยู่`, `/me/check-in/${round}`);
      if (left > 0 && left <= 7) {
        const prep = c.tasks.filter((t) => t.stage === 'prep');
        add('soon', `อีก ${left} วันเจอกัน ทีมเตรียมของให้คุณแล้ว ${prep.filter((t) => t.status === 'done').length} จาก ${prep.length} รายการ`, '/me');
      }
    }
  }
  return out;
}

/** จำนวนเรื่องที่ HR ต้องสนใจในแต่ละแท็บของหน้ารายคน เรื่องที่จบแล้วไม่นับ */
export function tabAlerts(c: OnboardingCase, today: string): { tasks: number; documents: number; followups: number } {
  if (!isActive(c)) return { tasks: 0, documents: 0, followups: 0 };
  return {
    tasks: c.tasks.filter((t) => isStuck(t, today)).length,
    documents: c.documents.filter((d) => d.status === 'pending' || d.status === 'rejected').length + Number(waitingForContract(c)),
    followups: toAnswer(c, 'hr').length + unresolvedIssues(c).length + goalsWith(c, today, 'late', 'quiet', 'blocked').length + Number(canConfirmPass(c, today)),
  };
}

export interface EmailPreview { to: string; lines: string[] }
/** รวมเป็นฉบับเดียวต่อผู้รับต่อวัน */
export function emailDigest(people: { to: string; role: Role }[], cases: OnboardingCase[], today: string): EmailPreview[] {
  return people
    .map(({ to, role }) => ({ to, lines: noticesFor(role, cases.map((c) => viewCase(role, c)).filter((c) => c !== null), today).map(noticeText) }))
    .filter((e) => e.lines.length);
}
