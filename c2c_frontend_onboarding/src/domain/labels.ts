import type { CaseStatus, CourseCategory, Criterion, Department, DocStatus, DocType, FollowUpDay, GoalStatus, ProblemArea, Recipient, RequestKind, ReviewCriterion, Role, SurveyQuestion, TaskStatus } from './types';

export const DEPARTMENT: Record<Department, string> = {
  hr: 'HR', it: 'IT', ga: 'ธุรการ', payroll: 'Payroll', training: 'ฝึกอบรม', safety: 'ความปลอดภัย (จป.)', manager: 'หัวหน้างาน',
};
export const GOAL_STATUS: Record<GoalStatus, string> = { todo: 'ยังไม่เริ่ม', doing: 'กำลังทำ', done: 'รอหัวหน้ายืนยัน', confirmed: 'สำเร็จ' };
export const TASK_STATUS: Record<TaskStatus, string> = { todo: 'รอทำ', doing: 'กำลังทำ', done: 'เสร็จ', blocked: 'ติดปัญหา', cancelled: 'ยกเลิก' };
export const DOC_STATUS: Record<DocStatus, string> = { missing: 'ยังไม่ส่ง', pending: 'รอตรวจ', approved: 'ผ่าน', rejected: 'ส่งใหม่' };
export const CASE_STATUS: Record<CaseStatus, string> = {
  received: 'ได้รับข้อมูล', pendingReview: 'รอ HR ตรวจ', infoRequired: 'รอข้อมูลจากพนักงาน', preparing: 'กำลังเตรียม',
  ready: 'พร้อมเริ่มงาน', inProgress: 'เริ่มงานแล้ว', completed: 'เสร็จสิ้น', cancelled: 'ยกเลิก',
};
export const CASE_STATUSES = Object.keys(CASE_STATUS) as CaseStatus[];
/** ข้อที่ไม่มี day ถามทุกรอบเพื่อดูแนวโน้ม */
export const SURVEY: { id: SurveyQuestion; short: string; text: string; day?: FollowUpDay }[] = [
  { id: 'clarity', short: 'เข้าใจหน้าที่', text: 'ฉันรู้ว่าต้องทำอะไรและส่งเมื่อไหร่' },
  { id: 'support', short: 'ได้ความช่วยเหลือ', text: 'ฉันได้ความช่วยเหลือจากหัวหน้าเพียงพอ' },
  { id: 'belonging', short: 'เป็นส่วนหนึ่งของทีม', text: 'ฉันรู้สึกเป็นส่วนหนึ่งของทีม' },
  { id: 'adapt', short: 'ปรับตัวได้', text: 'ฉันปรับตัวเข้ากับงานใหม่ได้', day: 7 },
  { id: 'autonomy', short: 'ทำงานเองได้', text: 'ฉันทำงานหลักได้ด้วยตัวเอง', day: 60 },
  { id: 'satisfaction', short: 'พึงพอใจโดยรวม', text: 'ฉันพอใจกับการทำงานที่นี่โดยรวม', day: 90 },
];
export const CORE_SURVEY = SURVEY.filter((q) => !q.day);
export const surveyFor = (day: FollowUpDay) => SURVEY.filter((q) => !q.day || q.day === day);
export const STARS = ['ไม่จริงเลย', 'ไม่ค่อยจริง', 'พอใช้', 'จริง', 'จริงมาก'];
export const REVIEW_STARS = ['ต้องช่วยมาก', 'ต่ำกว่าที่คาด', 'ตามที่คาด', 'ดีกว่าที่คาด', 'ดีมาก'];
export const REVIEW: { id: ReviewCriterion; text: string }[] = [
  { id: 'results', text: 'ผลงานตามเป้า' },
  { id: 'quality', text: 'คุณภาพงาน' },
  { id: 'independence', text: 'ทำงานได้ด้วยตัวเอง' },
];
export const PROBLEM_AREA: Record<ProblemArea, string> = {
  work: 'งานที่ได้รับ', equipment: 'อุปกรณ์และระบบ', people: 'ทีมและการสื่อสาร', training: 'การสอนงาน', benefit: 'เงินเดือนและสวัสดิการ', place: 'สถานที่ทำงาน',
};
export const COURSE_CATEGORY: Record<CourseCategory, string> = {
  company: 'แนะนำบริษัท', culture: 'วัฒนธรรมและค่านิยม', rules: 'กฎระเบียบและสวัสดิการ', tools: 'เครื่องมือและระบบงาน', job: 'งานตามตำแหน่ง', safety: 'ความปลอดภัย',
};
export const REQUEST_KIND: Record<RequestKind, string> = { need: 'ต้องการของหรือสิทธิ์', advice: 'ขอคำแนะนำ', other: 'เรื่องอื่น ๆ' };
export const RECIPIENT: Record<Recipient, string> = { manager: 'หัวหน้างาน', hr: 'HR' };
export const DOCS: { type: DocType; label: string; hint: string }[] = [
  { type: 'contract', label: 'สัญญาจ้าง', hint: 'ฉบับที่เซ็นแล้ว ครบทุกหน้า' },
  { type: 'idCard', label: 'บัตรประชาชน', hint: 'ด้านหน้า 1 ไฟล์ เห็นตัวอักษรชัด' },
  { type: 'houseReg', label: 'ทะเบียนบ้าน', hint: 'หน้าที่มีชื่อของคุณ' },
  { type: 'education', label: 'วุฒิการศึกษา', hint: 'ใบปริญญาหรือใบรับรองจบ' },
  { type: 'bankBook', label: 'สมุดบัญชี', hint: 'หน้าแรกที่เห็นชื่อและเลขบัญชี' },
  { type: 'medical', label: 'ใบรับรองแพทย์', hint: 'ออกโดยโรงพยาบาลหรือคลินิก' },
  { type: 'photo', label: 'รูปถ่าย', hint: 'หน้าตรง ใช้ทำบัตรพนักงาน' },
  { type: 'tax', label: 'ลดหย่อนภาษี', hint: 'แบบแจ้งรายการลดหย่อน' },
];
export const CRITERIA: { id: Criterion; label: string }[] = [
  { id: 'goals', label: 'ทำงานได้ตามเป้าหมาย' },
  { id: 'learning', label: 'เรียนรู้ระบบงานได้ดี' },
  { id: 'teamwork', label: 'ทำงานร่วมกับทีม' },
  { id: 'discipline', label: 'วินัยและการมาทำงาน' },
];
export const docLabel = (t: DocType) => DOCS.find((d) => d.type === t)!.label;

/** ชื่อไทยเขียนติดกับคำว่าฝ่าย ชื่ออังกฤษเว้นวรรค */
export const deptTitle = (d: Department) => (/^[A-Z]/.test(DEPARTMENT[d]) ? `ฝ่าย ${DEPARTMENT[d]}` : `ฝ่าย${DEPARTMENT[d]}`);

export function roleLabel(role: Role): string {
  if (role.kind === 'hire') return 'พนักงานใหม่';
  if (role.kind === 'hr') return 'HR';
  if (role.kind === 'manager') return 'หัวหน้างาน';
  return deptTitle(role.department);
}
