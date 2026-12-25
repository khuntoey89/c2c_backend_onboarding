import { QueryClient } from '@tanstack/react-query';
import type { ChecklistTemplate, Course, OnboardingCase, Policy, Role, Settings } from '@/domain/types';

export interface OrgUnit { name: string; quota: number; filled: number; buddies: string[] }
/** ทุกอย่างที่ผู้ใช้ปัจจุบันเห็นได้ API ตัดส่วนที่ไม่มีสิทธิ์ออกให้แล้ว */
export interface Workspace {
  today: string;
  role: Role & { name: string };
  cases: OnboardingCase[];
  templates: ChecklistTemplate[];
  courses: Course[];
  policies: Policy[];
  settings: Settings;
  orgUnits: OrgUnit[];
}
export interface DemoInfo { enabled: boolean; mailUrl: string; today?: string; hires: { id: string; name: string; position: string }[] }

export class ApiError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 5_000 } } });
export const WORKSPACE = ['workspace'];
export const DEMO = ['demo'];

const OFFLINE = 'เชื่อมต่อระบบไม่ได้ ลองอีกครั้งในอีกสักครู่';

export async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const form = body instanceof FormData;
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, headers: body && !form ? { 'Content-Type': 'application/json' } : undefined, body: form ? body : body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(OFFLINE, 0);
  }
  if (r.ok) return r;
  // ถ้า API ไม่ทำงาน ตัวส่งต่อจะตอบเป็นข้อความธรรมดา ไม่ใช่ JSON
  const problem = await r.json().catch(() => null) as { message?: string } | null;
  throw new ApiError(problem?.message ?? OFFLINE, r.status);
}
export async function read<T>(path: string): Promise<T> {
  return (await send('GET', path)).json();
}

/** ส่งคำสั่งแล้วโหลดข้อมูลใหม่ก่อนบอกว่าสำเร็จ แม้ไม่สำเร็จก็โหลด เพราะอาจมีคนอื่นแก้ไปก่อน */
export async function command<T = void>(method: string, path: string, body?: unknown): Promise<T> {
  try {
    const text = await (await send(method, path, body)).text();
    return (text ? JSON.parse(text) : undefined) as T;
  } finally {
    await queryClient.invalidateQueries({ queryKey: WORKSPACE });
  }
}

/** null = ยังไม่ได้เข้าสู่ระบบ หรือหมดเวลาแล้ว */
export async function loadWorkspace(): Promise<Workspace | null> {
  try {
    return await read<Workspace>('/workspace');
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return null;
    throw e;
  }
}
