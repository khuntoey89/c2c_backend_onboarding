import { openRound } from './followups';
import { goalsWith } from './goals';
import { dayNumber, evaluationOpens, PROBATION_DAYS } from './schedule';
import { isOpen } from './tasks';
import type { CaseDocument, CaseStatus, OnboardingCase } from './types';

export const isActive = (c: OnboardingCase) => !c.cancelledOn && !c.result;
export const approvedDocs = (c: OnboardingCase) => c.documents.filter((d) => d.status === 'approved').length;
/** สัญญาที่ HR ยังไม่แนบ ไม่นับเป็นสิ่งที่พนักงานค้างส่ง */
export const waitingForContract = (c: OnboardingCase) => !c.contractFile && c.documents.some((d) => d.type === 'contract' && d.status === 'missing');
export const docsToSend = (c: OnboardingCase): CaseDocument[] =>
  c.documents.filter((d) => d.status === 'rejected' || (d.status === 'missing' && !(d.type === 'contract' && !c.contractFile)));
export const policiesToAccept = (c: OnboardingCase) => c.policies.filter((p) => !p.acceptedOn);
export const employeeSubmitted = (c: OnboardingCase) => Boolean(c.profile) && !docsToSend(c).length && !policiesToAccept(c).length;

export function caseStatus(c: OnboardingCase): CaseStatus {
  if (c.cancelledOn) return 'cancelled';
  if (c.result) return 'completed';
  if (c.checkedInOn) return 'inProgress';
  if (!c.reviewedOn) return c.openedOn ? 'pendingReview' : 'received';
  if (!employeeSubmitted(c)) return 'infoRequired';
  return stageDone(c, 'docs') && stageDone(c, 'prep') ? 'ready' : 'preparing';
}

/** สถานะพนักงานในมุม Manpower แยกจากสถานะ Onboarding */
export function employmentLabel(c: OnboardingCase): string {
  if (c.cancelledOn) return 'ไม่ได้เริ่มงาน';
  if (c.result === 'failed') return 'ไม่ผ่านทดลองงาน';
  return c.checkedInOn ? 'ทำงาน' : 'ยังไม่เริ่มงาน';
}

/** docs = ส่วนของพนักงานผ่านครบ, prep = ทุกฝ่ายเตรียมของครบ */
export function stageDone(c: OnboardingCase, stage: 'docs' | 'prep'): boolean {
  if (stage === 'docs') return Boolean(c.profile) && !policiesToAccept(c).length && c.documents.every((d) => d.status === 'approved');
  return Boolean(c.reviewedOn) && c.tasks.filter((t) => t.stage === 'prep').every((t) => !isOpen(t));
}

export const canEvaluate = (c: OnboardingCase, today: string) =>
  isActive(c) && Boolean(c.checkedInOn) && !c.evaluation && today >= evaluationOpens(c.startDate);
export const canConfirmPass = (c: OnboardingCase, today: string) =>
  isActive(c) && Boolean(c.evaluation) && dayNumber(c.startDate, today) >= PROBATION_DAYS;

/** มุมมอง Manpower: ตำแหน่งเต็มจริงเมื่อ HR ยืนยันว่าผ่านทดลองงานเท่านั้น */
export function seatLabel(c: OnboardingCase): string {
  if (c.result === 'passed') return 'เต็มจริง';
  if (!isActive(c)) return 'ว่าง';
  return c.checkedInOn ? 'ทดลองงาน' : 'รอเริ่มงาน';
}

export interface NextStep { title: string; detail: string; href?: string; action?: string }
export function nextStep(c: OnboardingCase, today: string): NextStep {
  if (c.result === 'passed') return { title: 'ยินดีด้วย คุณผ่านทดลองงานแล้ว', detail: 'เป็นพนักงานเต็มตัวของทีมแล้ว' };
  if (c.result === 'failed') return { title: 'สิ้นสุดช่วงทดลองงาน', detail: 'HR จะติดต่อคุณเรื่องขั้นตอนถัดไป' };
  if (c.cancelledOn) return { title: 'การเริ่มงานนี้ถูกยกเลิก', detail: 'หากมีคำถาม ติดต่อ HR ได้เลย' };
  if (!c.checkedInOn && today >= c.startDate)
    return { title: 'แสดงรหัสเช็กอินให้ HR', detail: `รหัสของคุณคือ ${c.checkInCode} อยู่บน Boarding Pass` };
  if (!c.profile) return { title: 'กรอกข้อมูลของคุณ', detail: 'ใช้เวลาไม่กี่นาที แต่ละฝ่ายจะได้เตรียมของให้ถูกไซซ์', href: '/me/profile', action: 'กรอกข้อมูล' };
  const rejected = c.documents.filter((d) => d.status === 'rejected').length;
  if (rejected) return { title: `ส่งเอกสารใหม่ ${rejected} รายการ`, detail: 'ดูเหตุผลจาก HR แล้วแนบไฟล์อีกครั้ง', href: '/me/documents', action: 'ดูเอกสาร' };
  const toSend = docsToSend(c).length;
  if (toSend) return { title: `ส่งเอกสารอีก ${toSend} รายการ`, detail: 'ถ่ายรูปหรือแนบไฟล์จากมือถือได้เลย', href: '/me/documents', action: 'ส่งเอกสาร' };
  const policies = policiesToAccept(c).length;
  if (policies) return { title: `อ่านนโยบาย ${policies} ฉบับ`, detail: 'อ่านแล้วกดยอมรับทีละฉบับ', href: '/me/policies', action: 'อ่านนโยบาย' };
  if (!c.checkedInOn) {
    if (waitingForContract(c)) return { title: 'รอ HR แนบสัญญาจ้าง', detail: 'ส่วนของคุณครบแล้ว เมื่อสัญญามาจะขึ้นตรงนี้' };
    if (!stageDone(c, 'docs')) return { title: 'HR กำลังตรวจเอกสารของคุณ', detail: 'ตอนนี้ยังไม่มีอะไรต้องทำ ถ้าต้องแก้ไขจะขึ้นตรงนี้' };
    return { title: 'คุณพร้อมแล้ว รอเจอกันวันแรก', detail: stageDone(c, 'prep') ? 'ทุกฝ่ายเตรียมของให้คุณครบแล้ว' : 'ทีมกำลังเตรียมของให้ ดูความคืบหน้าได้ด้านล่าง' };
  }
  const round = openRound(c, today);
  if (round) return { title: `ครบ ${round} วันแล้ว เป็นอย่างไรบ้าง`, detail: 'ใช้เวลาราว 2 นาที มีเพียง HR ที่เห็นคำตอบ', href: `/me/check-in/${round}`, action: 'ทำแบบประเมิน' };
  const [goal] = goalsWith(c, today, 'late', 'quiet');
  if (goal) return { title: goal.title, detail: goal.due < today ? 'งานนี้เลยกำหนดแล้ว บอกหัวหน้าว่าถึงไหน หรือติดอะไร' : 'ไม่ได้อัปเดตเกิน 7 วัน บอกหัวหน้าว่าถึงไหนแล้ว', href: '/me/tracking', action: 'อัปเดตงาน' };
  const course = c.tasks.find((t) => t.courseId && isOpen(t));
  if (course) return { title: course.title, detail: 'บทเรียนถัดไปของคุณ', href: `/me/training/${course.courseId}`, action: 'เริ่มเรียน' };
  return c.evaluation
    ? { title: 'หัวหน้าประเมินแล้ว รอ HR ยืนยัน', detail: 'ผลจะขึ้นที่หน้านี้' }
    : { title: 'ตอนนี้ไม่มีอะไรค้าง', detail: 'หัวหน้าจะประเมินเมื่อใกล้ครบ 119 วัน' };
}
