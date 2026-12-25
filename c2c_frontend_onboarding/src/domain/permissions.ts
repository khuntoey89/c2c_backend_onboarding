import type { Evaluation, FollowUp, OnboardingCase, Profile, Role, Task } from './types';

export function canSeeCase(role: Role, c: OnboardingCase): boolean {
  switch (role.kind) {
    case 'hr': return true;
    case 'hire': return c.id === role.caseId;
    case 'manager': return Boolean(c.reviewedOn) && role.orgUnits.includes(c.orgUnit);
    case 'team': return c.tasks.some((t) => t.department === role.department);
  }
}

export function canEditTask(role: Role, c: OnboardingCase, task: Task): boolean {
  if (!canSeeCase(role, c) || task.courseId) return false;
  if (role.kind === 'team') return task.department === role.department;
  return role.kind === task.department;
}

export const maskAccount = (v: string) => (v.length <= 4 ? v : `${'•'.repeat(v.length - 4)}${v.slice(-4)}`);

function profileFor(role: Role, p: Profile): Profile {
  const none: Profile = { nickname: p.nickname, address: '', emergencyName: '', emergencyPhone: '', bankAccount: '', shirtSize: '', shoeSize: '', carPlate: '' };
  if (role.kind === 'hire') return p;
  if (role.kind === 'hr') return { ...p, bankAccount: maskAccount(p.bankAccount) };
  if (role.kind === 'team' && role.department === 'payroll') return { ...none, bankAccount: p.bankAccount };
  if (role.kind === 'team' && role.department === 'ga') return { ...none, shirtSize: p.shirtSize, shoeSize: p.shoeSize, carPlate: p.carPlate };
  return none;
}

/** คำตอบแบบประเมินเห็นได้เฉพาะ HR และเจ้าตัว หัวหน้าเห็นแค่ว่าตอบแล้ว ส่วนพนักงานเห็นเฉพาะสิ่งที่หัวหน้าแนะนำให้ทำต่อ */
function followUpFor(role: Role, f: FollowUp): FollowUp {
  if (role.kind === 'hr') return f;
  if (role.kind === 'hire') return { ...f, review: f.review?.next ? { next: f.review.next, on: f.review.on } : undefined };
  return { day: f.day, areas: [], answeredOn: f.answeredOn, review: f.review };
}

/** พนักงานเห็นผลเมื่อ HR ยืนยันแล้ว ก่อนหน้านั้นรู้แค่ว่าหัวหน้าส่งผลแล้ว */
function evaluationFor(role: Role, c: OnboardingCase): Evaluation | undefined {
  if (!c.evaluation || role.kind === 'team') return undefined;
  if (role.kind !== 'hire') return c.evaluation;
  return c.result ? { ...c.evaluation, comment: '' } : { submittedOn: c.evaluation.submittedOn, comment: '' };
}

/** ตัดข้อมูลที่บทบาทนี้ไม่จำเป็นต้องเห็นออก ตัวจริงบังคับที่ API (c2c_backend_onboarding/Onboarding.Api/Domain/Visibility.cs) ชุดนี้เป็นต้นแบบให้ test เทียบ */
export function viewCase(role: Role, c: OnboardingCase): OnboardingCase | null {
  if (!canSeeCase(role, c)) return null;
  const full = role.kind === 'hr' || role.kind === 'hire';
  const team = role.kind === 'team' ? role.department : null;
  const seesScores = full || team === 'training';
  return {
    ...c,
    email: team ? '' : c.email,
    phone: team ? '' : c.phone,
    profile: c.profile && profileFor(role, c.profile),
    documents: full ? c.documents : c.documents.filter((d) => team === 'payroll' && d.type === 'bankBook'),
    contractFile: full ? c.contractFile : undefined,
    tasks: team ? c.tasks.filter((t) => t.department === team) : c.tasks,
    quizzes: seesScores ? c.quizzes : c.quizzes.map((q) => ({ ...q, score: undefined, history: [] })),
    followUps: team ? [] : c.followUps.map((f) => followUpFor(role, f)),
    goals: team ? [] : c.goals,
    // เรื่องที่ส่งถึง HR หัวหน้าต้องไม่รู้ว่ามีอยู่ และ HR รู้แค่จำนวนเรื่องที่หัวหน้ายังไม่ปิด
    requests: c.requests.filter((r) => role.kind === 'hire' || r.to === role.kind),
    managerRequestsOpen: role.kind === 'hr' ? c.requests.filter((r) => r.to === 'manager' && !r.closedOn).length : undefined,
    evaluation: evaluationFor(role, c),
    log: role.kind === 'hr' ? c.log : [],
    inviteToken: full ? c.inviteToken : '',
    checkInCode: full ? c.checkInCode : '',
  };
}
