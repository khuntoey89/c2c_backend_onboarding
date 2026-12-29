export type Department = 'hr' | 'it' | 'ga' | 'payroll' | 'training' | 'safety' | 'manager';
export type TeamDepartment = Exclude<Department, 'manager' | 'hr'>;
export type Stage = 'prep' | 'day1' | 'month';
export type Workplace = 'office' | 'site';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'blocked' | 'cancelled';
export type DocStatus = 'missing' | 'pending' | 'approved' | 'rejected';
/** สถานะ Onboarding คำนวณจากเหตุการณ์จริงใน caseStatus() ไม่เก็บซ้ำ และแยกจากสถานะพนักงาน */
export type CaseStatus =
  | 'received' | 'pendingReview' | 'infoRequired' | 'preparing' | 'ready' | 'inProgress' | 'completed' | 'cancelled';
export type DocType =
  | 'contract' | 'idCard' | 'houseReg' | 'education' | 'bankBook' | 'medical' | 'photo' | 'tax';
export type Criterion = 'goals' | 'learning' | 'teamwork' | 'discipline';
export type SurveyQuestion = 'clarity' | 'support' | 'belonging' | 'adapt' | 'autonomy' | 'satisfaction';
export type ProblemArea = 'work' | 'equipment' | 'people' | 'training' | 'benefit' | 'place';
export type ReviewCriterion = 'results' | 'quality' | 'independence';
export type CourseCategory = 'company' | 'culture' | 'rules' | 'tools' | 'job' | 'safety';
export type RequestKind = 'need' | 'advice' | 'other';
export type Recipient = 'manager' | 'hr';
export type FollowUpDay = 7 | 30 | 60 | 90;
export type GoalDay = 30 | 60 | 90;
export type GoalStatus = 'todo' | 'doing' | 'done' | 'confirmed';

export interface TemplateItem {
  id: string;
  department: Department;
  title: string;
  /** จำนวนวันจากวันเริ่มงาน: -3 = D-3, 0 = วันที่ 1 */
  offset: number;
  stage: Stage;
  siteOnly: boolean;
  training: boolean;
  /** งานที่ปิดเองเมื่อพนักงานผ่านแบบทดสอบของหลักสูตรนี้ */
  courseId?: string;
  active: boolean;
}

export interface ChecklistTemplate {
  id: string;
  name: string;
  /** ว่าง = ใช้ได้กับทุกหน่วยงาน/ตำแหน่ง */
  orgUnit: string;
  position: string;
  items: TemplateItem[];
  /** ใช้กันคนสองคนแก้ทับกัน */
  revision?: number;
}

export interface Task {
  id: string;
  templateId: string;
  department: Department;
  title: string;
  offset: number;
  stage: Stage;
  training: boolean;
  courseId?: string;
  due: string;
  status: TaskStatus;
  blockedReason?: string;
  /** คนล่าสุดที่รับงานนี้ */
  handledBy?: string;
  doneOn?: string;
}

export interface FileRef {
  name: string;
  /** ไม่มี id = ไฟล์ตัวอย่างในข้อมูลเดโม */
  id?: string;
}

export interface CaseDocument {
  type: DocType;
  status: DocStatus;
  file?: FileRef;
  reason?: string;
  reviewedOn?: string;
}

export interface Profile {
  nickname: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
  bankAccount: string;
  shirtSize: string;
  shoeSize: string;
  carPlate: string;
}

export interface Policy { id: string; title: string; body: string[]; version: number; publishedOn: string }
/** นโยบายที่คนนี้ต้องยอมรับ เมื่อออกเวอร์ชันใหม่ acceptedOn จะถูกล้าง */
export interface PolicyAcceptance { policyId: string; version: number; acceptedOn?: string }

/** answer ส่งให้เฉพาะ HR */
export interface QuizQuestion { text: string; choices: string[]; answer?: number }
export interface Course {
  id: string;
  title: string;
  category: CourseCategory;
  minutes: number;
  /** ลิงก์ YouTube ที่ HR ใส่ */
  videoUrl?: string;
  /** หน่วยงานที่ต้องเรียน ว่าง = ทุกคน */
  orgUnits: string[];
  /** บรรทัดที่ขึ้นต้นด้วย "- " แสดงเป็นขั้นตอน */
  content: string[];
  quiz: QuizQuestion[];
  /** 1 = เนื้อหาตัวอย่างที่ HR ยังไม่ได้แก้ */
  revision?: number;
  /** HR ลบแล้ว เหลือไว้ให้คนที่ผ่านแล้วเปิดอ่านและดูผลสอบ */
  archived?: boolean;
}
export interface QuizAttempt { score: number; total: number; passed: boolean; on: string }
/** history ส่งให้เฉพาะคนที่เห็นคะแนนได้ เรียงจากครั้งแรก */
export interface QuizResult { courseId: string; score?: number; total: number; attempts: number; passed: boolean; on: string; history: QuizAttempt[] }

export interface FollowUp {
  day: FollowUpDay;
  answers?: Partial<Record<SurveyQuestion, number>>;
  /** ด้านที่พนักงานเลือกว่าติดปัญหา */
  areas: ProblemArea[];
  issue?: string;
  suggestion?: string;
  issueResolvedOn?: string;
  answeredOn?: string;
  review?: RoundReview;
}
/** ผลประเมินรอบนี้ของหัวหน้า พนักงานเห็นเฉพาะ next */
export interface RoundReview { scores?: Record<ReviewCriterion, number>; note?: string; next?: string; on: string }

/** งานที่หัวหน้ามอบให้ พนักงานรายงานความคืบหน้า แล้วหัวหน้ายืนยัน ไม่ใช้ตัดสินผลทดลองงานอัตโนมัติ */
export interface Goal {
  id: string;
  day: GoalDay;
  title: string;
  detail?: string;
  setOn: string;
  due: string;
  /** 0, 25, 50, 75 หรือ 100 ที่ 100 สถานะเป็น done รอหัวหน้ายืนยัน */
  progress: number;
  status: GoalStatus;
  confirmedOn?: string;
  /** เรียงจากเก่าไปใหม่ */
  updates: GoalUpdate[];
}
export interface GoalUpdate { by: 'hire' | 'manager'; on: string; progress: number; text: string; blocked?: string; next?: string }

/** เรื่องที่พนักงานเขียนถึงหัวหน้าหรือ HR เห็นเฉพาะเจ้าตัวกับผู้รับ */
export interface SupportRequest {
  id: string;
  kind: RequestKind;
  to: Recipient;
  goalId?: string;
  openedOn: string;
  closedOn?: string;
  /** เรียงจากเก่าไปใหม่ ข้อความแรกคือเรื่องที่ขอ */
  messages: { by: 'hire' | Recipient; on: string; text: string }[];
}

export interface TeachingSession { id: string; date: string; topic: string; trainer: string }

export interface Evaluation {
  /** ไม่มีเมื่อผู้ดูยังไม่มีสิทธิ์เห็นผล */
  scores?: Record<Criterion, boolean>;
  comment: string;
  recommendPass?: boolean;
  submittedOn: string;
}

export interface LogEntry { on: string; by: string; text: string }

/** ข้อมูลที่ Manpower ส่งมา */
export interface ManpowerData {
  manpowerId: string;
  name: string;
  position: string;
  orgUnit: string;
  workplace: Workplace;
  location: string;
  employment: string;
  email: string;
  phone: string;
  startDate: string;
}

export interface OnboardingCase extends ManpowerData {
  id: string;
  managerName: string;
  buddy?: string;
  inviteToken: string;
  inviteAccepted: boolean;
  checkInCode: string;
  receivedOn: string;
  openedOn?: string;
  reviewedOn?: string;
  checkedInOn?: string;
  result?: 'passed' | 'failed';
  closedOn?: string;
  cancelledOn?: string;
  templateId?: string;
  profile?: Profile;
  tasks: Task[];
  documents: CaseDocument[];
  /** สัญญาฉบับให้เซ็นที่ HR แนบ */
  contractFile?: FileRef;
  policies: PolicyAcceptance[];
  quizzes: QuizResult[];
  followUps: FollowUp[];
  teaching: TeachingSession[];
  goals: Goal[];
  requests: SupportRequest[];
  /** ส่งให้เฉพาะ HR ซึ่งรู้ได้แค่จำนวนเรื่องที่หัวหน้ายังไม่ปิด */
  managerRequestsOpen?: number;
  evaluation?: Evaluation;
  log: LogEntry[];
}

export interface Settings {
  hrContact: { name: string; phone: string; email: string; hours: string };
}

export type Role =
  | { kind: 'hire'; caseId: string }
  | { kind: 'hr' }
  | { kind: 'manager'; orgUnits: string[] }
  | { kind: 'team'; department: TeamDepartment };
