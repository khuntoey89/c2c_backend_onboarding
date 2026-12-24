import type { ActionType, AssigneeRole, CaseStatus, EmploymentType, JourneyStop, TaskStatus, WorkLocationType, ProbationStatus, SurveyKind, Me } from "./types";

const TZ = "Asia/Bangkok";
const toDate = (d: string | Date) => (typeof d === "string" && d.length === 10 ? new Date(`${d}T00:00:00+07:00`) : new Date(d));

/** 24 ธ.ค. 2569 (Buddhist era, as Thai staff read dates) */
export const thDate = (d?: string | Date | null) => d ? toDate(d).toLocaleDateString("th-TH", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }) : "-";
export const thDateLong = (d?: string | Date | null) => d ? toDate(d).toLocaleDateString("th-TH", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" }) : "-";
export const thDateTime = (d?: string | Date | null) => d ? toDate(d).toLocaleString("th-TH", { timeZone: TZ, day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "-";
export const thDayMonth = (d?: string | Date | null) => d ? toDate(d).toLocaleDateString("th-TH", { timeZone: TZ, day: "numeric", month: "short" }) : "-";

export const daysLabel = (n: number) => n > 0 ? `อีก ${n} วัน` : n === 0 ? "วันนี้" : `ผ่านมา ${-n} วัน`;

export const caseStatusLabel: Record<CaseStatus, string> = { PREBOARDING: "เตรียมความพร้อม", IN_PROGRESS: "กำลังดำเนินการ", COMPLETED: "เสร็จสิ้น", CANCELLED: "ยกเลิก" };
export const caseStatusColor: Record<CaseStatus, "warning" | "info" | "success" | "default"> = { PREBOARDING: "warning", IN_PROGRESS: "info", COMPLETED: "success", CANCELLED: "default" };
export const taskStatusLabel: Record<TaskStatus, string> = { TODO: "รอดำเนินการ", IN_PROGRESS: "กำลังทำ", DONE: "เสร็จแล้ว", SKIPPED: "ข้าม", CANCELLED: "ยกเลิก" };
export const roleLabel: Record<AssigneeRole, string> = { HR: "HR", IT: "IT", GA: "ธุรการ (GA)", FINANCE: "การเงิน", SAFETY: "ความปลอดภัย", TRAINING: "ฝึกอบรม", SUPERVISOR: "หัวหน้างาน", BUDDY: "บัดดี้", NEW_HIRE: "พนักงานใหม่" };
export const roleColor: Record<AssigneeRole, string> = { HR: "#9A6A2C", IT: "#3C6E8F", GA: "#6B7F3A", FINANCE: "#7A4E8C", SAFETY: "#C0453A", TRAINING: "#B5762A", SUPERVISOR: "#2B2118", BUDDY: "#D08A1E", NEW_HIRE: "#C3893F" };
export const employmentLabel: Record<EmploymentType, string> = { PERMANENT: "พนักงานประจำ", CONTRACT: "สัญญาจ้าง", INTERN: "นักศึกษาฝึกงาน" };
export const locationLabel: Record<WorkLocationType, string> = { OFFICE: "สำนักงาน", SITE: "ไซต์ก่อสร้าง" };
export const stopLabel: Record<JourneyStop, string> = { D14: "D-14 เอกสาร", D7: "D-7 เตรียมตัว", DAY1: "วันแรก", MONTH1: "เดือนแรก", DAY119: "วันที่ 119" };
export const groupLabel: Record<string, string> = { BEFORE_START: "ก่อนวันเริ่มงาน", DAY1: "วันแรก", WEEK1: "สัปดาห์แรก", DAY30: "ภายใน 30 วัน", PROBATION: "ช่วงทดลองงาน" };
export const groupOrder = ["BEFORE_START", "DAY1", "WEEK1", "DAY30", "PROBATION"];
export const probationLabel: Record<ProbationStatus, string> = { PENDING: "รอประเมิน", PASSED: "ผ่านทดลองงาน", FAILED: "ไม่ผ่าน", EXTENDED: "ขยายเวลา" };
export const surveyLabel: Record<SurveyKind, string> = { PULSE: "เช็กความรู้สึก", WEEK1: "แบบสอบถาม 7 วัน", DAY30: "แบบสอบถาม 30 วัน" };
export const moodEmoji = ["", "😣", "😕", "😐", "🙂", "😄"];
export const teamOptions: AssigneeRole[] = ["HR", "IT", "GA", "FINANCE", "SAFETY", "TRAINING", "SUPERVISOR", "BUDDY", "NEW_HIRE"];
export const actionLabel: Record<ActionType, string> = { NONE: "ไม่มี (กดเสร็จเอง)", PROFILE_FORM: "กรอกข้อมูลส่วนตัว", SELECT_BUDDY: "เลือกบัดดี้", SURVEY_WEEK1: "แบบสอบถาม 7 วัน", SURVEY_DAY30: "แบบสอบถาม 30 วัน", PROBATION_EVAL: "ประเมินทดลองงาน", ORIENTATION: "ปฐมนิเทศ", PAYROLL_REVIEW: "ตรวจบัญชีเงินเดือน", PARKING_REQUEST: "ขอที่จอดรถ" };
/** What the signed-in person does, shown instead of their name: "HR", "IT", "หัวหน้างาน · บัดดี้". */
export const myRoleLabel = (me: Me) => {
  const linked = (["HR", "SUPERVISOR", "BUDDY"] as const).filter(r => me.roles.includes(r));
  return [...new Set<AssigneeRole>([...linked, ...me.teams])].map(r => roleLabel[r]).join(" · ") || "พนักงาน";
};
export const offsetLabel = (o: number) => o === 0 ? "วันเริ่มงาน" : o < 0 ? `ก่อน ${-o} วัน` : `หลัง ${o} วัน`;
export const fileSize = (b: number) => b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
