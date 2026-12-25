import type { ChecklistTemplate, Department, Stage, TemplateItem } from '@/domain/types';

const t = (id: string, department: Department, title: string, offset: number, stage: Stage, extra: Partial<TemplateItem> = {}): TemplateItem =>
  ({ id, department, title, offset, stage, siteOnly: false, training: false, active: true, ...extra });

const GENERAL: TemplateItem[] = [
  t('it-email', 'it', 'สร้างอีเมลบริษัท', -7, 'prep'),
  t('it-laptop', 'it', 'เตรียมโน้ตบุ๊ก', -3, 'prep'),
  t('it-access', 'it', 'เปิดสิทธิ์ระบบภายใน', -2, 'prep'),
  t('it-handover', 'it', 'ส่งมอบโน้ตบุ๊กและบัญชี', 0, 'day1'),
  t('ga-desk', 'ga', 'จัดโต๊ะทำงาน', -3, 'prep'),
  t('ga-card', 'ga', 'ทำบัตรพนักงาน', -3, 'prep'),
  t('ga-parking', 'ga', 'จัดที่จอดรถ', -3, 'prep'),
  t('ga-uniform', 'ga', 'เบิกยูนิฟอร์ม', -3, 'prep'),
  t('ga-ppe', 'ga', 'เบิกอุปกรณ์ PPE', -3, 'prep', { siteOnly: true }),
  t('ga-handover', 'ga', 'ส่งมอบบัตรและอุปกรณ์', 0, 'day1'),
  t('pay-bank', 'payroll', 'ตรวจหน้าบัญชีเงินเดือน', -5, 'prep'),
  t('pay-benefit', 'payroll', 'ลงทะเบียนสวัสดิการ', 14, 'month'),
  t('mgr-buddy', 'manager', 'เลือก Buddy', -7, 'prep'),
  t('mgr-plan', 'manager', 'เตรียมแผนงาน 30 วันแรก', -3, 'prep'),
  t('mgr-intro', 'manager', 'แนะนำทีมงาน', 0, 'day1'),
  t('tr-orient', 'training', 'จัดปฐมนิเทศวันแรก', 0, 'day1'),
  t('tr-org', 'training', 'รู้จักศุภาลัยและทีมของคุณ', 0, 'month', { training: true, courseId: 'org' }),
  t('sf-site', 'safety', 'อบรมความปลอดภัยก่อนเข้าไซต์', 1, 'month', { training: true, siteOnly: true }),
  t('tr-rules', 'training', 'กฎระเบียบและการลา', 2, 'month', { training: true, courseId: 'rules' }),
  t('tr-culture', 'training', 'ทำงานร่วมกันแบบเรา', 4, 'month', { training: true, courseId: 'culture' }),
  t('tr-safety', 'training', 'ความปลอดภัยในที่ทำงานและข้อมูล', 5, 'month', { training: true, courseId: 'safety' }),
  t('tr-systems', 'training', 'ระบบงานที่ใช้ทุกวัน', 7, 'month', { training: true, courseId: 'systems' }),
  t('tr-benefit', 'training', 'สวัสดิการที่ใช้ได้เมื่อไหร่', 10, 'month', { training: true, courseId: 'benefit' }),
  // ใส่ครบทุกฝ่าย แต่สร้างให้เฉพาะคนในหน่วยงานของบทเรียนนั้น
  t('tr-job-it', 'training', 'เริ่มงานฝ่ายเทคโนโลยีสารสนเทศ', 14, 'month', { training: true, courseId: 'job-it' }),
  t('tr-job-build', 'training', 'เริ่มงานฝ่ายก่อสร้าง', 14, 'month', { training: true, courseId: 'job-build' }),
  t('tr-job-sales', 'training', 'เริ่มงานฝ่ายขาย', 14, 'month', { training: true, courseId: 'job-sales' }),
];

export const DEFAULT_TEMPLATES: ChecklistTemplate[] = [
  { id: 'general', name: 'แบบทั่วไป', orgUnit: '', position: '', items: GENERAL },
  { id: 'tech', name: 'ฝ่ายเทคโนโลยีสารสนเทศ', orgUnit: 'ฝ่ายเทคโนโลยีสารสนเทศ', position: '', items: [...GENERAL, t('it-code', 'it', 'เปิดสิทธิ์คลังโค้ดและระบบทดสอบ', -2, 'prep')] },
  { id: 'sales', name: 'ที่ปรึกษาการขาย', orgUnit: '', position: 'ที่ปรึกษาการขาย', items: [...GENERAL, t('it-crm', 'it', 'เปิดสิทธิ์ระบบลูกค้า', -2, 'prep'), t('mgr-visit', 'manager', 'พาดูโครงการตัวอย่าง', 4, 'month')] },
];
