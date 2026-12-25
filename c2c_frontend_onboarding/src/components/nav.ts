import { deptTitle } from '@/domain/labels';
import type { Notice } from '@/domain/notifications';
import type { Role } from '@/domain/types';

export const unitHref = (orgUnit: string) => `/manager?unit=${encodeURIComponent(orgUnit)}`;

export interface NavLink { href: string; label: string }

export function homeOf(role: Role): string {
  if (role.kind === 'hire') return '/me';
  if (role.kind === 'team') return `/team/${role.department}`;
  return `/${role.kind}`;
}
export function linksOf(role: Role | null): NavLink[] {
  switch (role?.kind) {
    case 'hire': return [
      { href: '/me', label: 'หน้าแรก' }, { href: '/me/documents', label: 'เอกสาร' }, { href: '/me/policies', label: 'นโยบาย' },
      { href: '/me/profile', label: 'ข้อมูลของฉัน' }, { href: '/me/first-month', label: 'เส้นทาง' }, { href: '/me/training', label: 'บทเรียน' }, { href: '/me/tracking', label: 'ติดตามงาน' },
    ];
    case 'hr': return [
      { href: '/hr', label: 'ภาพรวม' }, { href: '/hr/people', label: 'พนักงานใหม่' }, { href: '/hr/process', label: 'ขั้นตอน' },
      { href: '/hr/templates', label: 'แม่แบบงาน' }, { href: '/hr/documents', label: 'เอกสาร' }, { href: '/hr/training', label: 'อบรม' },
      { href: '/hr/evaluations', label: 'ติดตามและประเมิน' }, { href: '/hr/reports', label: 'รายงาน' }, { href: '/hr/settings', label: 'ตั้งค่า' },
    ];
    case 'manager': return [{ href: '/manager', label: 'ทีมของฉัน' }];
    case 'team': return [{ href: `/team/${role.department}`, label: `งาน${deptTitle(role.department)}` }];
    default: return [];
  }
}

/** จำนวนแจ้งเตือนของเมนูนี้ ใช้รายการเดียวกับกระดิ่ง */
export const noticesAt = (links: NavLink[], href: string, notices: Notice[]) => notices.filter((n) => activeHref(links, n.href.split('?')[0]) === href).length;

/** เลือกเมนูที่ตรงที่สุด หน้าย่อยยังไฮไลต์เมนูแม่ */
export function activeHref(links: NavLink[], path: string): string | undefined {
  if (links.some((l) => l.href === path)) return path;
  if (path === '/hr/check-in') return '/hr/process';
  if (path.startsWith('/me/check-in/')) return '/me/tracking';
  return links.filter((l) => path.startsWith(`${l.href}/`)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
