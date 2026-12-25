'use client';
import { useRouter } from 'next/navigation';
import { deptTitle } from '@/domain/labels';
import type { Role, TeamDepartment } from '@/domain/types';
import { demo, useDemo } from '@/services';
import { useAction } from './ActionProvider';
import { homeOf } from './nav';

const TEAMS: TeamDepartment[] = ['it', 'ga', 'payroll', 'training', 'safety'];

export interface RoleOption { key: string; label: string; detail?: string }

export const keyOf = (r: Role | null) => (!r ? '' : r.kind === 'hire' ? `hire:${r.caseId}` : r.kind === 'team' ? `team:${r.department}` : r.kind);

const STAFF_OPTIONS: RoleOption[] = [{ key: 'hr', label: 'HR' }, { key: 'manager', label: 'หัวหน้างาน' }, ...TEAMS.map((d) => ({ key: `team:${d}`, label: deptTitle(d) }))];

/** ตัวเลือกบทบาทของเดโม ใช้ร่วมกันระหว่างหน้าเข้าสู่ระบบกับแถบสาธิต */
export function useRoleOptions() {
  const router = useRouter();
  const run = useAction();
  const hireOptions = (useDemo()?.hires ?? []).map((h): RoleOption => ({ key: `hire:${h.id}`, label: h.name, detail: h.position }));
  const enter = (key: string) => run(demo.enter(key).then((role) => { if (role) router.push(homeOf(role)); }), '');
  return { staffOptions: STAFF_OPTIONS, hireOptions, enter };
}
