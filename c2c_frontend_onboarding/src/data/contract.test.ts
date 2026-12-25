import { expect, it } from 'vitest';
import { FOLLOW_UP_DAYS, roundState } from '@/domain/followups';
import { noticesFor, noticeText } from '@/domain/notifications';
import { viewCase } from '@/domain/permissions';
import { caseStatus } from '@/domain/status';
import type { Role } from '@/domain/types';
import { DEFAULT_COURSES, DEFAULT_POLICIES } from './content';
import { BUDDIES, DEFAULT_SETTINGS, HEADCOUNT, LOCATION, MANAGER, ORG_UNITS, STAFF } from './people';
import { createSeed, INCOMING, SEED_TODAY } from './seed';
import { DEFAULT_TEMPLATES } from './templates';
import { extraCases } from './testCases';

/**
 * ไฟล์ใน c2c_backend_onboarding/contract/ ใช้ร่วมกับ c2c_backend_onboarding/Onboarding.Tests เพื่อให้กติกาสองฝั่งตรงกัน และ seed.json คือข้อมูลเดโมที่ API ใส่ลงฐานข้อมูล
 * แก้กติกาหรือข้อมูลเดโมแล้วรัน `npx vitest run -u` จากนั้นรัน test ฝั่ง API
 */
const json = (v: unknown) => `${JSON.stringify(v, null, 1)}\n`;
const file = (name: string) => `../../../c2c_backend_onboarding/contract/${name}`;

it('ข้อมูลเดโมที่ API ใช้ตรงกับหน้าเว็บ', async () => {
  await expect(json({
    today: SEED_TODAY, cases: createSeed(), templates: DEFAULT_TEMPLATES, courses: DEFAULT_COURSES, policies: DEFAULT_POLICIES, settings: DEFAULT_SETTINGS,
    directory: { manager: MANAGER.name, locations: LOCATION, orgUnits: ORG_UNITS.map((name) => ({ name, ...HEADCOUNT[name], buddies: BUDDIES[name] })) },
    incoming: INCOMING, staff: STAFF,
  })).toMatchFileSnapshot(file('seed.json'));
});

it('ผลที่คาดของกติกาแต่ละข้อ', async () => {
  const extra = extraCases();
  const cases = [...createSeed(), ...extra];
  const roles: Role[] = [...STAFF.map((s) => s.role), { kind: 'manager', orgUnits: [ORG_UNITS[1]] }, ...cases.map((c): Role => ({ kind: 'hire', caseId: c.id }))];
  const days = ['2027-01-04', SEED_TODAY, '2027-01-09', '2027-01-17', '2027-01-19', '2027-02-10', '2027-04-20'];
  await expect(json({
    extraCases: extra,
    views: roles.flatMap((role) => cases.map((c) => ({ role, id: c.id, view: viewCase(role, c) }))),
    states: days.flatMap((today) => cases.map((c) => ({ today, id: c.id, status: caseStatus(c), rounds: FOLLOW_UP_DAYS.map((d) => roundState(c, d, today)) }))),
    notices: days.flatMap((today) => roles.map((role) => ({ today, role, lines: noticesFor(role, cases.map((c) => viewCase(role, c)).filter((c) => c !== null), today).map((n) => `${noticeText(n)} -> ${n.href}`) }))),
  })).toMatchFileSnapshot(file('expected.json'));
});
