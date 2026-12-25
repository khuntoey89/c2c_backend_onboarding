import { DOCS } from '@/domain/labels';
import { addDays } from '@/domain/schedule';
import { createTasks } from '@/domain/tasks';
import { suggestTemplate } from '@/domain/templates';
import type { ChecklistTemplate, DocStatus, DocType, FollowUp, FollowUpDay, Goal, GoalDay, GoalUpdate, ManpowerData, OnboardingCase, Policy, Profile, SupportRequest, Workplace } from '@/domain/types';
import { DEFAULT_COURSES, DEFAULT_POLICIES } from './content';
import { BUDDIES, LOCATION, MANAGER, ORG_UNITS } from './people';
import { DEFAULT_TEMPLATES } from './templates';

/** ข้อมูลทั้งหมดสมมติขึ้นเพื่อการสาธิต */
export const SEED_TODAY = '2027-01-05';

/** สิ่งที่เกิดเมื่อ Manpower ส่งคนใหม่มา ยังไม่มีงานจนกว่า HR จะตรวจ */
export function createCase(h: ManpowerData, today: string): OnboardingCase {
  const suffix = h.manpowerId.replace(/\D/g, '');
  return {
    ...h, id: h.manpowerId.toLowerCase(), managerName: MANAGER.name,
    inviteToken: `demo-${suffix}`, inviteAccepted: false, checkInCode: `SPL-${suffix}`, receivedOn: today,
    tasks: [], documents: DOCS.map((d) => ({ type: d.type, status: 'missing' })),
    policies: [], quizzes: [], followUps: [], teaching: [], goals: [], requests: [],
    log: [{ on: today, by: 'Manpower', text: 'ส่งข้อมูลพนักงานใหม่เข้าระบบ' }],
  };
}

/** HR ยืนยันข้อมูล: สร้างงานจากแม่แบบ และกำหนดนโยบายที่ต้องยอมรับ */
export function applyReview(c: OnboardingCase, template: ChecklistTemplate, policies: Policy[], today: string): OnboardingCase {
  return {
    ...c, openedOn: c.openedOn ?? today, reviewedOn: today, templateId: template.id,
    tasks: createTasks(template.items, DEFAULT_COURSES, c),
    policies: policies.map((p) => ({ policyId: p.id, version: p.version })),
  };
}

const [IT, BUILD, SALES] = ORG_UNITS;
export const hire = (n: number, name: string, position: string, orgUnit: string, workplace: Workplace, startDate: string, employment = 'พนักงานประจำ'): ManpowerData => ({
  manpowerId: `MP-${n}`, name, position, orgUnit, workplace, startDate, employment,
  location: LOCATION[workplace], email: `demo${n}@example.com`, phone: '0000000000',
});
const profile = (nickname: string): Profile => ({
  nickname, address: 'ที่อยู่ตัวอย่าง กรุงเทพฯ', emergencyName: 'ผู้ติดต่อตัวอย่าง', emergencyPhone: '0000000000',
  bankAccount: '0000001234', shirtSize: 'L', shoeSize: '42', carPlate: '',
});

/** คนที่ HR ตรวจแล้ว แต่ยังไม่ได้เปิดลิงก์เชิญ */
export function reviewed(h: ManpowerData): OnboardingCase {
  const on = addDays(h.startDate, -14);
  const c = applyReview(createCase(h, on), suggestTemplate(DEFAULT_TEMPLATES, h)!, DEFAULT_POLICIES, on);
  return { ...c, contractFile: { name: 'สัญญาจ้างฉบับให้เซ็น' }, log: [{ on, by: 'HR', text: 'ยืนยันข้อมูลและสร้างรายการงาน' }, ...c.log] };
}

interface Options {
  docs?: Partial<Record<DocType, DocStatus>>;
  defaultDoc?: DocStatus;
  buddy?: boolean;
  open?: string[];
  /** ให้งานก่อนเริ่มงานเสร็จก่อนกำหนด */
  prepared?: boolean;
  checkedIn?: boolean;
  rounds?: Partial<Record<FollowUpDay, Partial<FollowUp>>>;
}
export function progressed(h: ManpowerData, nickname: string, o: Options = {}): OnboardingCase {
  const c = reviewed(h);
  c.inviteAccepted = true;
  c.profile = profile(nickname);
  c.policies = c.policies.map((p) => ({ ...p, acceptedOn: addDays(h.startDate, -12) }));
  c.documents = DOCS.map(({ type }) => {
    const status = o.docs?.[type] ?? o.defaultDoc ?? 'approved';
    return {
      type, status, file: status === 'missing' ? undefined : { name: `${type}-ตัวอย่าง` },
      reason: status === 'rejected' ? 'ภาพเบลอ อ่านเลขที่ไม่ออก' : undefined, reviewedOn: status === 'approved' ? addDays(h.startDate, -10) : undefined,
    };
  });
  if (o.buddy !== false) c.buddy = BUDDIES[h.orgUnit][0];
  c.tasks = c.tasks.map((t) => {
    const early = (o.prepared && t.stage === 'prep') || (t.templateId === 'mgr-buddy' && c.buddy);
    return !o.open?.includes(t.id) && (t.due < SEED_TODAY || early) ? { ...t, status: 'done', doneOn: t.due < SEED_TODAY ? t.due : SEED_TODAY } : t;
  });
  c.quizzes = c.tasks.filter((t) => t.courseId && t.status === 'done').map((t) => {
    const total = DEFAULT_COURSES.find((x) => x.id === t.courseId)!.quiz.length;
    // บทกฎระเบียบให้ทำ 2 ครั้ง เพื่อให้เห็นประวัติ
    const scores = t.courseId === 'rules' ? [1, 3] : [3];
    return { courseId: t.courseId!, score: 3, total, attempts: scores.length, passed: true, on: t.due, history: scores.map((score) => ({ score, total, passed: score === 3, on: t.due })) };
  });
  if (o.checkedIn) c.checkedInOn = h.startDate;
  c.followUps = Object.entries(o.rounds ?? {}).map(([day, f]) => {
    const on = addDays(h.startDate, Number(day));
    return { day: Number(day) as FollowUpDay, areas: [], answeredOn: on, review: { scores: { results: 4, quality: 4, independence: Number(day) < 60 ? 3 : 4 }, note: 'คุยเรื่องงานและเป้าหมายรอบถัดไปแล้ว', next: 'สรุปงานที่ทำเสร็จส่งทุกวันศุกร์', on }, ...f };
  });
  return c;
}

const uid = (person: number, n: number) => `00000000-0000-4000-8000-0000000${person}000${n}`;
const goal = (person: number, n: number, day: GoalDay, title: string, setOn: string, due: string, updates: GoalUpdate[] = [], more: Partial<Goal> = {}): Goal => {
  const progress = updates.at(-1)?.progress ?? 0;
  return { id: uid(person, n), day, title, setOn, due, progress, status: progress === 100 ? 'done' : progress ? 'doing' : 'todo', updates, ...more };
};
const report = (on: string, progress: number, text: string, more: Partial<GoalUpdate> = {}): GoalUpdate => ({ by: 'hire', on, progress, text, ...more });
const reply = (on: string, progress: number, text: string): GoalUpdate => ({ by: 'manager', on, progress, text });
const request = (person: number, n: number, r: Omit<SupportRequest, 'id' | 'openedOn'>): SupportRequest => ({ id: uid(person, n), openedOn: r.messages[0].on, ...r });
export const fourRounds: Options['rounds'] = {
  7: { answers: { clarity: 3, support: 4, belonging: 3, adapt: 3 } },
  30: { answers: { clarity: 3, support: 4, belonging: 4 } },
  60: { answers: { clarity: 4, support: 4, belonging: 4, autonomy: 4 } },
  90: { answers: { clarity: 4, support: 5, belonging: 5, satisfaction: 5 } },
};

export function createSeed(): OnboardingCase[] {
  const palm = reviewed(hire(1001, 'ปาณิสรา วัฒนกิจ', 'Frontend Developer', IT, 'office', '2027-01-19'));

  const min = progressed(hire(1002, 'มินตรา ศรีสุวรรณ', 'วิศวกรสนาม', BUILD, 'site', '2027-01-11'), 'มิน', { open: ['it-email'], docs: { medical: 'pending' } });
  min.tasks = min.tasks.map((t) =>
    t.id === 'it-laptop' ? { ...t, status: 'blocked', blockedReason: 'รุ่นที่ใช้หน้างานหมดสต็อก รอของเข้า' } : t.id === 'ga-card' ? { ...t, status: 'doing' } : t);

  const kong = progressed(hire(1003, 'ก้องภพ เจริญทรัพย์', 'ที่ปรึกษาการขาย', SALES, 'office', SEED_TODAY), 'ก้อง', { prepared: true });
  const fon = progressed(hire(1004, 'ฝนทิพย์ แสงทอง', 'ผู้ช่วยการตลาด', SALES, 'office', '2026-12-28', 'สัญญาจ้าง'), 'ฝน', { checkedIn: true });
  const jay = progressed(hire(1005, 'เจตนิพัทธ์ บุญมา', 'QA Tester', IT, 'office', '2026-09-14'), 'เจ', { checkedIn: true, rounds: { ...fourRounds, 90: { answers: { clarity: 4, support: 3, belonging: 4, satisfaction: 4 }, areas: ['equipment'], issue: 'อยากได้จอเสริมสำหรับทดสอบหลายหน้าจอ', suggestion: 'อยากให้มีคู่มือระบบทดสอบกลางให้คนใหม่ทุกคน' } } });

  // ฝนทิพย์: ตรงแผน 1 เลยกำหนด 1 ยังไม่ถึงช่วง 1 ส่วนเจตนิพัทธ์: ติดปัญหา 1 รอยืนยัน 1
  fon.goals = [
    goal(4, 1, 30, 'เขียนโพสต์โครงการ 2 ชิ้น', '2026-12-28', '2027-01-15', [
      report('2027-01-04', 50, 'ร่างโพสต์แรกเสร็จและส่งให้ทีมดูแล้ว', { next: 'เริ่มโพสต์ที่สองวันพรุ่งนี้' }),
      reply('2027-01-04', 50, 'ภาพรวมดี ปรับหัวเรื่องให้สั้นลงอีกนิด'),
    ], { detail: 'เลือกโครงการละ 1 ชิ้น พร้อมภาพประกอบและข้อความไม่เกิน 5 บรรทัด' }),
    goal(4, 2, 30, 'สรุปขั้นตอนขออนุมัติงานสื่อ', '2026-12-28', '2027-01-04', [report('2026-12-31', 25, 'คุยกับทีมสื่อแล้ว 1 คน', { next: 'นัดฝ่ายกฎหมาย' })], { detail: 'ทำเป็นแผนผัง 1 หน้า ให้คนใหม่คนถัดไปใช้ต่อได้' }),
    goal(4, 3, 60, 'ดูแลปฏิทินคอนเทนต์ของทีม', '2026-12-28', '2027-02-25'),
  ];
  fon.requests = [
    request(4, 5, { kind: 'advice', to: 'manager', goalId: uid(4, 2), messages: [{ by: 'hire', on: '2027-01-04', text: 'ฝ่ายกฎหมายยังไม่ว่างจนถึงสัปดาห์หน้า ควรรอหรือสรุปเท่าที่มีก่อนดีคะ' }] }),
    request(4, 6, { kind: 'other', to: 'hr', messages: [{ by: 'hire', on: '2027-01-04', text: 'ขอสอบถามวันที่บัตรประกันกลุ่มจะเริ่มใช้ได้ค่ะ' }] }),
  ];
  jay.goals = [
    goal(5, 1, 30, 'ทดสอบระบบจองตามคู่มือ', '2026-09-14', '2026-10-13', [report('2026-10-09', 100, 'ทดสอบครบทุกหน้าแล้ว')], { status: 'confirmed', confirmedOn: '2026-10-12' }),
    goal(5, 2, 60, 'เขียนชุดทดสอบอัตโนมัติ 20 กรณี', '2026-10-13', '2026-11-12', [report('2026-10-28', 50, 'เสร็จ 10 กรณี'), report('2026-11-10', 100, 'เสร็จครบ 20 กรณีและรันผ่านทั้งหมด')], { status: 'confirmed', confirmedOn: '2026-11-11' }),
    goal(5, 3, 90, 'ดูแลรอบทดสอบก่อนปล่อยงานได้เอง', '2026-11-12', '2026-12-12', [report('2026-12-11', 100, 'ดูแลรอบทดสอบเดือนธันวาคมจนปล่อยงานสำเร็จ')]),
    goal(5, 4, 90, 'ทำคู่มือทดสอบส่งต่อทีม', '2026-12-14', '2027-01-08', [report('2027-01-04', 75, 'เขียนเนื้อหาครบแล้ว', { blocked: 'ยังเข้าเครื่องทดสอบใหม่ไม่ได้ จึงถ่ายภาพหน้าจอไม่ได้', next: 'ใส่ภาพประกอบเมื่อได้สิทธิ์' })]),
  ];
  jay.requests = [
    request(5, 5, { kind: 'need', to: 'manager', goalId: uid(5, 4), messages: [
      { by: 'hire', on: '2027-01-04', text: 'ขอสิทธิ์เข้าเครื่องทดสอบใหม่ครับ' },
      { by: 'manager', on: '2027-01-05', text: 'ขอให้ฝ่าย IT เปิดให้แล้ว น่าจะใช้ได้พรุ่งนี้' },
    ] }),
  ];
  return [palm, min, kong, fon, jay];
}

/** คนที่ Manpower จะส่งมาเมื่อกดปุ่มจำลอง วันเริ่มงานนับจากวันที่จำลอง */
export const INCOMING: ManpowerData[] = [
  hire(1013, 'กานดา พูนผล', 'Data Analyst', IT, 'office', ''),
  hire(1014, 'ภูผา รักษ์ไทย', 'วิศวกรสนาม', BUILD, 'site', ''),
];
