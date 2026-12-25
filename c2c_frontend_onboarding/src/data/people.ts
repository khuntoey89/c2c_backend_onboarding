import { deptTitle } from '@/domain/labels';
import type { Role, Settings } from '@/domain/types';

/** รายชื่อสมมติ ระบบจริงอ่านจากข้อมูลพนักงานกลาง */
export const ORG_UNITS = ['ฝ่ายเทคโนโลยีสารสนเทศ', 'ฝ่ายก่อสร้าง', 'ฝ่ายขาย'];
/** เดโมมีหัวหน้าคนเดียวดูแลทุกหน่วยงาน ระบบจริงหัวหน้าเห็นเฉพาะหน่วยงานที่ดูแล */
export const MANAGER = { name: 'วรพล สุขเกษม', orgUnits: ORG_UNITS };
export const BUDDIES: Record<string, string[]> = {
  'ฝ่ายเทคโนโลยีสารสนเทศ': ['ณัฐวุฒิ อินทร์แก้ว · Backend Developer', 'แพรวา จันทร์เพ็ญ · UX/UI Designer'],
  'ฝ่ายก่อสร้าง': ['เอกชัย พรหมมา · วิศวกรสนาม', 'หทัยรัตน์ คงดี · ผู้ประสานงานโครงการ'],
  'ฝ่ายขาย': ['ธนกฤต ชัยมงคล · ที่ปรึกษาการขาย', 'อรอนงค์ สายทอง · ผู้ช่วยผู้จัดการขาย'],
};
/** อัตรากำลังจาก Manpower ไม่รวมคนที่อยู่ในระบบ Onboarding */
export const HEADCOUNT: Record<string, { quota: number; existing: number }> = {
  'ฝ่ายเทคโนโลยีสารสนเทศ': { quota: 7, existing: 5 },
  'ฝ่ายก่อสร้าง': { quota: 13, existing: 9 },
  'ฝ่ายขาย': { quota: 11, existing: 6 },
};
export const LOCATION = { office: 'สำนักงานใหญ่ ชั้น 5', site: 'ไซต์โครงการตัวอย่าง A' };
/** บัญชีทีมภายในของเดโม รหัสผ่านอยู่ใน .env */
export const STAFF: { email: string; name: string; role: Role }[] = [
  { email: 'hr@example.com', name: 'HR', role: { kind: 'hr' } },
  { email: 'manager@example.com', name: 'หัวหน้างาน', role: { kind: 'manager', orgUnits: ORG_UNITS } },
  ...(['it', 'ga', 'payroll', 'training', 'safety'] as const).map((d) => ({ email: `${d}@example.com`, name: deptTitle(d), role: { kind: 'team' as const, department: d } })),
];
export const DEFAULT_SETTINGS: Settings = {
  hrContact: { name: 'อรทัย วงศ์สว่าง', phone: '02-000-0000 ต่อ 101', email: 'hr@example.com', hours: 'จันทร์ถึงศุกร์ 08:30 ถึง 17:30' },
};
