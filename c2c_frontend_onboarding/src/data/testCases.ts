import type { OnboardingCase } from '@/domain/types';
import { ORG_UNITS } from './people';
import { createCase, fourRounds, hire, progressed, reviewed, SEED_TODAY } from './seed';

const [, BUILD, SALES] = ORG_UNITS;

/** ใช้ใน test เท่านั้น เพิ่มสถานะที่พนักงาน 5 คนในเดโมไม่มี */
export function extraCases(): OnboardingCase[] {
  const dao = progressed(hire(1006, 'ดาวเรือง ทองดี', 'ผู้ประสานงานโครงการ', BUILD, 'site', '2026-09-09'), 'ดาว', { checkedIn: true, rounds: fourRounds });
  dao.evaluation = { scores: { goals: true, learning: true, teamwork: true, discipline: true }, comment: 'ประสานงานกับผู้รับเหมาได้ดี', recommendPass: true, submittedOn: '2027-01-04' };

  const ball = progressed(hire(1007, 'ภาณุพงศ์ มีสุข', 'เจ้าหน้าที่ขาย', SALES, 'office', '2026-08-24'), 'บอล', { checkedIn: true, rounds: fourRounds });
  ball.evaluation = { ...dao.evaluation, comment: 'ทำยอดได้ตามเป้า', submittedOn: '2026-12-18' };
  ball.result = 'passed';
  ball.closedOn = '2026-12-21';

  const niw = progressed(hire(1008, 'นิวัฒน์ ใจงาม', 'นักศึกษาฝึกงานไซต์', BUILD, 'site', '2027-01-14', 'ฝึกงาน'), 'นิว', {
    defaultDoc: 'pending', docs: { contract: 'approved', idCard: 'rejected', tax: 'missing' }, buddy: false,
  });
  const ploy = progressed(hire(1009, 'พลอยใส แก้วมณี', 'ที่ปรึกษาการขาย', SALES, 'office', '2027-01-13'), 'พลอย', { prepared: true });

  const pim = createCase(hire(1010, 'พิมพ์ชนก ดีเลิศ', 'โฟร์แมน', BUILD, 'site', '2027-01-20'), '2027-01-04');
  pim.openedOn = '2027-01-05';
  const tana = createCase(hire(1011, 'ธนา สมบูรณ์', 'ที่ปรึกษาการขาย', SALES, 'office', '2027-01-21'), SEED_TODAY);

  const mek = reviewed(hire(1012, 'เมฆา พงษ์ศรี', 'ผู้ช่วยการตลาด', SALES, 'office', '2027-01-12'));
  mek.cancelledOn = '2027-01-04';
  mek.tasks = mek.tasks.map((t) => ({ ...t, status: 'cancelled' }));
  mek.log = [{ on: '2027-01-04', by: 'HR', text: 'ยกเลิก: ผู้สมัครขอสละสิทธิ์' }, ...mek.log];

  return [dao, ball, niw, ploy, pim, tana, mek];
}
