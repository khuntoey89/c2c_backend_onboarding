import { describe, expect, it } from 'vitest';
import { createCase, createSeed, INCOMING, SEED_TODAY } from '@/data/seed';
import { DEFAULT_COURSES } from '@/data/content';
import { ORG_UNITS } from '@/data/people';
import { extraCases } from '@/data/testCases';
import { DEFAULT_TEMPLATES } from '@/data/templates';
import { linksOf, noticesAt } from '@/components/nav';
import { noticesFor, noticeText, tabAlerts } from './notifications';
import { canEditTask, viewCase } from './permissions';
import { addDays, dayNumber, evaluationOpens, probationEnd, relativeLabel } from './schedule';
import { currentPhase, phaseDone, phaseTasks, PHASES } from './phases';
import { hasProblem, latestScore, openRound, reviewScore, roundState, surveyScore } from './followups';
import { goalHealth } from './goals';
import { caseProgress } from './progress';
import { reportCsv, surveyAverages } from './report';
import { canEvaluate, caseStatus } from './status';
import { createTasks, isOverdue, rescheduleTasks } from './tasks';
import { suggestTemplate } from './templates';
import { certifiedOn, courseProblem, gradeQuiz, lessonsOf, youtubeId } from './training';
import type { Goal, Role } from './types';

const seed = [...createSeed(), ...extraCases()];
const ITEMS = DEFAULT_TEMPLATES[0].items;
const tasksFor = (workplace: 'office' | 'site', orgUnit = ORG_UNITS[0], items = ITEMS) => createTasks(items, DEFAULT_COURSES, { startDate: '2027-01-19', workplace, orgUnit });
const by = (name: string) => seed.find((c) => c.name.startsWith(name))!;
const palm = seed[0];
const min = seed[1];
const hr: Role = { kind: 'hr' };

describe('schedule', () => {
  it('นับวันเริ่มงานเป็นวันที่ 1 และวันที่ 119 คือ +118 วัน', () => {
    expect(dayNumber('2027-01-19', '2027-01-19')).toBe(1);
    expect(probationEnd('2027-01-19')).toBe('2027-05-17');
    expect(dayNumber('2027-01-19', '2027-05-17')).toBe(119);
    expect(evaluationOpens('2027-01-19')).toBe('2027-05-10');
  });
  it('ข้ามปีอธิกสุรทินถูกต้อง', () => expect(addDays('2028-02-28', 2)).toBe('2028-03-01'));
  it('บอกวันแบบอ่านง่าย', () => {
    expect(relativeLabel('2027-01-19', '2027-01-05')).toBe('อีก 14 วัน');
    expect(relativeLabel('2027-01-19', '2027-01-20')).toBe('วันที่ 2');
  });
});

describe('tasks', () => {
  it('งาน PPE และ จป. มีเฉพาะพนักงานไซต์', () => {
    const ids = (w: 'office' | 'site') => tasksFor(w).map((t) => t.id);
    expect(ids('site')).toEqual(expect.arrayContaining(['ga-ppe', 'sf-site']));
    expect(ids('office')).not.toContain('ga-ppe');
    expect(ids('office')).not.toContain('sf-site');
  });
  it('แม่แบบที่ปิดไว้ไม่ถูกสร้าง', () => {
    expect(tasksFor('site', ORG_UNITS[0], ITEMS.map((t) => ({ ...t, active: false })))).toHaveLength(0);
  });
  it('บทเรียนตามตำแหน่งมีเฉพาะของหน่วยงานตัวเอง', () => {
    const jobs = (unit: string) => tasksFor('office', unit).filter((t) => t.courseId?.startsWith('job-')).map((t) => t.courseId);
    expect(ORG_UNITS.map(jobs)).toEqual([['job-it'], ['job-build'], ['job-sales']]);
  });
  it('เลื่อนวันแล้วงานที่เสร็จไม่ขยับ', () => {
    const [a, b] = tasksFor('office');
    const moved = rescheduleTasks([{ ...a, status: 'done' }, b], '2027-01-26');
    expect(moved[0].due).toBe(a.due);
    expect(moved[1].due).toBe(addDays(b.due, 7));
  });
  it('เกินกำหนดเมื่อเลยวัน ไม่ใช่ในวันครบกำหนด', () => {
    const [t] = tasksFor('office');
    expect(isOverdue(t, t.due)).toBe(false);
    expect(isOverdue(t, addDays(t.due, 1))).toBe(true);
    expect(isOverdue({ ...t, status: 'done' }, addDays(t.due, 1))).toBe(false);
  });
});

describe('permissions', () => {
  it('พนักงานใหม่เห็นเฉพาะของตัวเอง', () => {
    const role: Role = { kind: 'hire', caseId: palm.id };
    expect(seed.filter((c) => viewCase(role, c))).toHaveLength(1);
  });
  it('หัวหน้าเห็นเฉพาะหน่วยงานตัวเอง และไม่เห็นเอกสารหรือข้อมูลส่วนตัว', () => {
    expect(viewCase({ kind: 'manager', orgUnits: [palm.orgUnit] }, min)).toBeNull();
    const v = viewCase({ kind: 'manager', orgUnits: [min.orgUnit] }, min)!;
    expect(v.documents).toEqual([]);
    expect(v.profile).toMatchObject({ address: '', bankAccount: '', emergencyPhone: '' });
  });
  it('Payroll เท่านั้นที่เห็นเลขบัญชีเต็ม', () => {
    const acc = (r: Role) => viewCase(r, min)!.profile!.bankAccount;
    expect(acc({ kind: 'team', department: 'payroll' })).toBe('0000001234');
    expect(acc(hr)).toBe('••••••1234');
    expect(acc({ kind: 'team', department: 'it' })).toBe('');
    expect(acc({ kind: 'team', department: 'ga' })).toBe('');
  });
  it('แก้งานฝ่ายอื่นไม่ได้', () => {
    const laptop = min.tasks.find((t) => t.id === 'it-laptop')!;
    expect(canEditTask({ kind: 'team', department: 'it' }, min, laptop)).toBe(true);
    expect(canEditTask({ kind: 'team', department: 'ga' }, min, laptop)).toBe(false);
    expect(canEditTask(hr, min, laptop)).toBe(false);
  });
});

describe('status', () => {
  it('ประเมินได้ตั้งแต่ 7 วันก่อนครบกำหนด', () => {
    const jay = seed[4];
    expect(canEvaluate(jay, addDays(evaluationOpens(jay.startDate), -1))).toBe(false);
    expect(canEvaluate(jay, evaluationOpens(jay.startDate))).toBe(true);
  });
  it('ตำแหน่งบนเส้นทางตามวันที่', () => {
    expect(currentPhase(palm, '2027-01-05')).toBe('pre');
    expect(currentPhase(palm, '2027-01-19')).toBe('day1');
    const on = (day: number) => currentPhase({ ...palm, checkedInOn: palm.startDate }, addDays(palm.startDate, day - 1));
    expect([1, 2, 7, 8, 30, 31, 60, 61, 90, 91].map(on)).toEqual(['day1', 'week1', 'week1', 'month1', 'month1', 'day60', 'day60', 'day90', 'day90', 'probation']);
  });
  it('ทุกงานอยู่ในช่วงเดียว', () => {
    for (const c of seed) expect(PHASES.flatMap((p) => phaseTasks(c, p.id)).map((t) => t.id).sort()).toEqual(c.tasks.map((t) => t.id).sort());
  });
  it('ช่วงที่มีเป้าหมายยังไม่ยืนยันถือว่ายังไม่เสร็จ', () => {
    const jay = by('เจตนิพัทธ์');
    const goal: Goal = { id: 'x', day: 90, title: 'x', status: 'done', setOn: SEED_TODAY, due: SEED_TODAY, progress: 100, updates: [] };
    const rest = { ...jay, tasks: jay.tasks.map((t) => ({ ...t, status: 'done' as const })) };
    expect(phaseDone({ ...rest, goals: [goal] }, 'day90', SEED_TODAY)).toBe(false);
    expect(phaseDone({ ...rest, goals: [{ ...goal, status: 'confirmed' }] }, 'day90', SEED_TODAY)).toBe(true);
  });
  it('แจ้งเตือนตามบทบาท', () => {
    const manager: Role = { kind: 'manager', orgUnits: [palm.orgUnit] };
    const mine = seed.map((c) => viewCase(manager, c)).filter((c) => c !== null);
    const texts = noticesFor(manager, mine, SEED_TODAY).map(noticeText).join('|');
    expect(texts).toContain('เจตนิพัทธ์ บุญมา: ประเมินทดลองงาน');
    expect(texts).toContain('ปาณิสรา วัฒนกิจ: ยังไม่ได้เลือก Buddy');
  });
  it('แจ้งเตือนทุกเรื่องของ HR ไปขึ้นที่เมนูใดเมนูหนึ่ง', () => {
    const links = linksOf(hr);
    const notices = noticesFor(hr, seed, SEED_TODAY);
    expect(notices.length).toBeGreaterThan(0);
    expect(links.reduce((n, l) => n + noticesAt(links, l.href, notices), 0)).toBe(notices.length);
  });
  it('แท็บนับงานที่ติดปัญหาหรือเกินกำหนดครั้งเดียว และไม่นับคนที่ยกเลิก', () => {
    const late = { ...min, tasks: min.tasks.map((t, i) => ({ ...t, status: i === 0 ? ('blocked' as const) : ('done' as const), due: '2020-01-01' })) };
    expect(tabAlerts(late, SEED_TODAY).tasks).toBe(1);
    expect(tabAlerts({ ...late, cancelledOn: SEED_TODAY }, SEED_TODAY)).toEqual({ tasks: 0, documents: 0, followups: 0 });
  });
  it('รหัส Manpower ไม่ซ้ำกัน', () => {
    const all = [...seed, ...INCOMING.map((h) => createCase({ ...h, startDate: '2027-01-19' }, SEED_TODAY))];
    expect(new Set(all.map((c) => c.manpowerId)).size).toBe(all.length);
  });
});

describe('สถานะ Onboarding', () => {
  it('เดโมมีพนักงานใหม่ 5 คน', () => expect(createSeed()).toHaveLength(5));
  it('คำนวณได้ครบทั้ง 8 สถานะ', () => {
    expect(Object.fromEntries(seed.map((c) => [c.name.split(' ')[0], caseStatus(c)]))).toEqual({
      ปาณิสรา: 'infoRequired', มินตรา: 'preparing', ก้องภพ: 'ready', ฝนทิพย์: 'inProgress', เจตนิพัทธ์: 'inProgress', ดาวเรือง: 'inProgress',
      ภาณุพงศ์: 'completed', นิวัฒน์: 'infoRequired', พลอยใส: 'ready', พิมพ์ชนก: 'pendingReview', ธนา: 'received', เมฆา: 'cancelled',
    });
  });
  it('รอสัญญาจาก HR ไม่ถือว่าพนักงานค้างส่ง', () => {
    const c = { ...by('พลอยใส'), contractFile: undefined };
    const documents = c.documents.map((d) => (d.type === 'contract' ? { type: d.type, status: 'missing' as const } : d));
    expect(caseStatus({ ...c, documents })).toBe('preparing');
    expect(caseStatus({ ...c, documents, contractFile: { name: 'x' } })).toBe('infoRequired');
  });
  it('นโยบายเวอร์ชันใหม่ทำให้ต้องยอมรับอีกครั้ง', () => {
    const c = by('พลอยใส');
    expect(caseStatus({ ...c, policies: c.policies.map((p, i) => (i ? p : { policyId: p.policyId, version: 2 })) })).toBe('infoRequired');
  });
  it('ความคืบหน้า 0 ก่อนตรวจ และ 100 เมื่อจบ', () => {
    expect(caseProgress(by('ธนา')).percent).toBe(0);
    expect(caseProgress(by('ภาณุพงศ์')).percent).toBe(100);
    const palmP = caseProgress(palm);
    expect(palmP.total).toBe(palm.tasks.length + 8 + 1 + 3);
    expect(palmP.done).toBe(0);
  });
});

describe('แม่แบบ', () => {
  const pick = (orgUnit: string, position: string) => suggestTemplate(DEFAULT_TEMPLATES, { orgUnit, position })?.id;
  it('ตำแหน่งมาก่อนหน่วยงาน แล้วจึงแบบทั่วไป', () => {
    expect(pick('ฝ่ายขาย', 'ที่ปรึกษาการขาย')).toBe('sales');
    expect(pick('ฝ่ายเทคโนโลยีสารสนเทศ', 'QA Tester')).toBe('tech');
    expect(pick('ฝ่ายก่อสร้าง', 'โฟร์แมน')).toBe('general');
  });
});

describe('แบบทดสอบ', () => {
  const course = DEFAULT_COURSES[0];
  const right = course.quiz.map((q) => q.answer!);
  const wrong = right.map((a) => (a + 1) % 3);
  it('ผ่านที่ 2 จาก 3 และผ่านแล้วไม่ตกกลับ', () => {
    expect(gradeQuiz(course, [right[0], wrong[1], wrong[2]], undefined, SEED_TODAY)).toMatchObject({ score: 1, passed: false, attempts: 1 });
    const ok = gradeQuiz(course, [right[0], right[1], wrong[2]], undefined, SEED_TODAY);
    expect(ok).toMatchObject({ score: 2, passed: true });
    const again = gradeQuiz(course, wrong, ok, SEED_TODAY);
    expect(again).toMatchObject({ score: 0, passed: true, attempts: 2 });
    expect(again.history.map((h) => [h.score, h.passed])).toEqual([[2, true], [0, false]]);
  });
  it('ใบรับรองออกเมื่อผ่านครบทุกบทของตัวเอง', () => {
    const [fon, jay] = [by('ฝนทิพย์'), by('เจตนิพัทธ์')];
    expect(certifiedOn(jay)).toBe('2026-09-28');
    expect(certifiedOn(fon)).toBeUndefined();
    expect(lessonsOf(fon, DEFAULT_COURSES).map((l) => l.course.id)).toEqual(['org', 'rules', 'culture', 'safety', 'systems', 'benefit', 'job-sales']);
  });
  it('รับเฉพาะลิงก์ YouTube', () => {
    for (const url of ['https://www.youtube.com/watch?v=abcdefghijk', 'https://youtu.be/abcdefghijk?t=5', 'https://m.youtube.com/watch?list=x&v=abcdefghijk']) expect(youtubeId(url)).toBe('abcdefghijk');
    for (const url of ['http://youtu.be/abcdefghijk', 'https://youtube.com.evil.example/watch?v=abcdefghijk', 'https://vimeo.com/1', 'javascript:alert(1)']) expect(courseProblem({ ...course, videoUrl: url })).toContain('YouTube');
  });
});

describe('ติดตาม 7/30/60/90', () => {
  const c = { ...palm, checkedInOn: palm.startDate };
  it('เปิดตามวัน และปิดเมื่อถึงรอบถัดไป', () => {
    expect(openRound(c, '2027-01-24')).toBeUndefined();
    expect(openRound(c, '2027-01-25')).toBe(7);
    expect(roundState(c, 7, '2027-02-17')).toBe('missed');
    expect(openRound(c, '2027-02-17')).toBe(30);
  });
  it('หัวหน้าเห็นแค่ว่าตอบแล้ว ฝ่ายอื่นไม่เห็นเลย', () => {
    const jay = by('เจตนิพัทธ์');
    const m = viewCase({ kind: 'manager', orgUnits: [jay.orgUnit] }, jay)!;
    expect(m.followUps.at(-1)).toMatchObject({ day: 90, answeredOn: expect.any(String) });
    expect(JSON.stringify(m)).not.toContain('จอเสริม');
    expect(m.followUps.every((f) => !f.answers)).toBe(true);
    expect(m.quizzes.every((q) => q.score === undefined)).toBe(true);
    expect(viewCase({ kind: 'team', department: 'it' }, jay)!.followUps).toEqual([]);
  });
});

describe('งานและเรื่องที่ขอความช่วยเหลือ', () => {
  it('บอกได้ว่างานตรงแผน ช้า เงียบ หรือติดปัญหา', () => {
    const [fon, jay] = [by('ฝนทิพย์'), by('เจตนิพัทธ์')];
    const all = (c: typeof fon, today: string) => c.goals.map((g) => goalHealth(c, g, today));
    expect(all(fon, SEED_TODAY)).toEqual(['onTrack', 'late', 'planned']);
    expect(all(fon, '2027-01-13')).toEqual(['quiet', 'late', 'planned']);
    expect(all(jay, SEED_TODAY)).toEqual(['confirmed', 'confirmed', 'waiting', 'blocked']);
  });
  it('หัวหน้าไม่รู้ว่ามีเรื่องที่ส่งถึง HR และ HR เห็นแค่จำนวนของหัวหน้า', () => {
    const fon = by('ฝนทิพย์');
    const manager = JSON.stringify(viewCase({ kind: 'manager', orgUnits: [fon.orgUnit] }, fon));
    expect(manager).toContain('ฝ่ายกฎหมายยังไม่ว่าง');
    expect(manager).not.toContain('บัตรประกันกลุ่ม');
    const v = viewCase(hr, fon)!;
    expect(JSON.stringify(v)).not.toContain('ฝ่ายกฎหมายยังไม่ว่าง');
    expect([v.requests.length, v.managerRequestsOpen]).toEqual([1, 1]);
    expect(viewCase({ kind: 'team', department: 'it' }, fon)!.requests).toEqual([]);
  });
  it('ให้ 1 ถึง 2 ดาวถือว่าติดปัญหา', () => {
    expect(hasProblem({ day: 7, areas: [], answers: { clarity: 2, support: 5 } })).toBe(true);
    expect(hasProblem({ day: 7, areas: [], answers: { clarity: 3, support: 5 } })).toBe(false);
  });
});

describe('รายงาน', () => {
  it('ค่าเฉลี่ยไม่นับรอบที่ไม่มีคำตอบ', () => {
    expect(surveyAverages([palm])[0]).toMatchObject({ responses: 0, average: { clarity: null } });
    expect(surveyAverages(seed)[0]).toMatchObject({ responses: 3, average: { clarity: 3 } });
  });
  it('คะแนนรายรอบเทียบกับรอบก่อนที่มีคะแนน', () => {
    const answers = (day: 7 | 30 | 60, v: number, extra = {}) => ({ day, areas: [], answers: { clarity: v, support: 4, belonging: 4, ...extra } });
    const c = { ...palm, followUps: [answers(7, 3, { adapt: 1 }), answers(60, 2)] };
    expect(surveyScore(c.followUps[0])).toBeCloseTo(11 / 3);
    expect(latestScore(c, surveyScore)).toEqual({ day: 60, value: 3.3, before: { day: 7, change: -0.4 } });
    expect(latestScore(c, reviewScore)).toBeUndefined();
    expect(latestScore({ ...palm, followUps: [answers(7, 4)] }, surveyScore)).toEqual({ day: 7, value: 4, before: undefined });
  });
  it('CSV มี BOM ครอบเครื่องหมาย และกันสูตร', () => {
    const csv = reportCsv([{ ...palm, name: '=1+1', position: 'a,"b"' }], SEED_TODAY);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain('"a,""b"""');
  });
});
