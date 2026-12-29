'use client';
import { useQuery } from '@tanstack/react-query';
import type { ChecklistTemplate, Course, Department, DocType, Evaluation, FollowUpDay, GoalDay, ManpowerData, OnboardingCase, ProblemArea, Profile, Recipient, RequestKind, ReviewCriterion, Role, Settings, SurveyQuestion, TaskStatus } from '@/domain/types';
import { ApiError, command, DEMO, type DemoInfo, loadWorkspace, queryClient, read, send, WORKSPACE, type Workspace } from './api';

export { queryClient } from './api';
export type EmployeePatch = Partial<Pick<ManpowerData, 'name' | 'position' | 'orgUnit' | 'workplace' | 'email' | 'phone' | 'employment'>>;
export interface SurveyInput { answers: Partial<Record<SurveyQuestion, number>>; areas: ProblemArea[]; issue: string; suggestion: string }
export interface GoalInput { day: GoalDay; title: string; detail: string; due: string }
export type DocumentKind = DocType | 'contractToSign';

const one = (caseId: string, path = '') => `/onboarding/${encodeURIComponent(caseId)}${path}`;
const MAX_BYTES = 10 * 1024 * 1024;
const upload = async (path: string, file: File) => {
  // API ตรวจซ้ำอีกชั้น ตรวจที่นี่เพื่อไม่ต้องรอส่งไฟล์ใหญ่จนจบ
  if (file.size > MAX_BYTES) throw new ApiError('ไฟล์ต้องไม่เกิน 10 MB', 413);
  const form = new FormData();
  form.append('file', file);
  return command('POST', path, form);
};

/** คำสั่งทั้งหมดของระบบ API ตรวจสิทธิ์และกติกาทุกครั้ง ข้อความผิดพลาดที่ได้แสดงให้ผู้ใช้ได้เลย */
export const service = {
  receiveFromManpower: () => command('POST', '/demo/manpower'),
  openReview: (id: string) => command('POST', one(id, '/open')),
  updateEmployee: (id: string, patch: EmployeePatch) => command('PATCH', `/employees/${id}`, patch),
  confirmReview: (id: string, templateId: string) => command('POST', one(id, '/confirm'), { templateId }),
  resendInvite: (id: string) => command('POST', one(id, '/invitation')),
  changeStartDate: (id: string, startDate: string) => command('PUT', one(id, '/start-date'), { startDate }),
  cancelCase: (id: string, reason: string) => command('POST', one(id, '/cancel'), { reason }),
  checkIn: (code: string) => command<{ name: string }>('POST', '/onboarding/check-in', { code }),

  saveProfile: (id: string, profile: Profile) => command('PUT', `/employees/${id}/additional-info`, profile),
  acceptPolicy: (id: string, policyId: string, version: number) => command('POST', one(id, `/policies/${policyId}/accept`), { version }),
  submitQuiz: (id: string, courseId: string, answers: number[]) => command<{ score: number; total: number; passed: boolean }>('POST', one(id, `/courses/${courseId}/attempts`), { answers }),
  answerFollowUp: (id: string, day: FollowUpDay, input: SurveyInput) => command('PUT', one(id, `/follow-ups/${day}/answers`), input),
  askForHelp: (id: string, input: { kind: RequestKind; to: Recipient; text: string; goalId?: string }) => command('POST', one(id, '/requests'), input),
  replyRequest: (id: string, request: string, text: string) => command('POST', one(id, `/requests/${request}/messages`), { text }),
  closeRequest: (id: string, request: string) => command('POST', one(id, `/requests/${request}/close`)),

  issueContract: (id: string, file: File) => upload(one(id, '/contract'), file),
  uploadDocument: (id: string, type: DocType, file: File) => upload(one(id, `/documents/${type}`), file),
  reviewDocument: (id: string, type: DocType, approve: boolean, reason?: string) => command('PATCH', one(id, `/documents/${type}/review`), { approve, reason }),
  /** blob ว่าง = ไฟล์ตัวอย่างในข้อมูลเดโม */
  openDocument: async (id: string, kind: DocumentKind): Promise<{ name: string; blob?: Blob }> => {
    const c = queryClient.getQueryData<Workspace | null>(WORKSPACE)?.cases.find((x) => x.id === id);
    const file = kind === 'contractToSign' ? c?.contractFile : c?.documents.find((d) => d.type === kind)?.file;
    const r = await send('GET', one(id, kind === 'contractToSign' ? '/contract' : `/documents/${kind}`));
    return { name: file?.name ?? 'เอกสาร', blob: r.status === 204 ? undefined : await r.blob() };
  },

  updateTask: (id: string, taskId: string, status: TaskStatus, reason?: string) => command('PATCH', one(id, `/tasks/${encodeURIComponent(taskId)}`), { status, reason }),
  addTask: (id: string, input: { title: string; department: Department; due: string }) => command('POST', one(id, '/tasks'), input),
  assignBuddy: (id: string, buddy: string) => command('PUT', one(id, '/buddy'), { buddy }),
  addTeaching: (id: string, input: { date: string; topic: string; trainer: string }) => command('POST', one(id, '/teaching-sessions'), input),
  removeTeaching: (id: string, session: string) => command('DELETE', one(id, `/teaching-sessions/${session}`)),
  addGoal: (id: string, input: GoalInput) => command('POST', one(id, '/goals'), input),
  editGoal: (id: string, goal: string, input: GoalInput) => command('PUT', one(id, `/goals/${goal}`), input),
  reportGoal: (id: string, goal: string, input: { progress: number; text: string; blocked: string; next: string }) => command('POST', one(id, `/goals/${goal}/updates`), input),
  replyGoal: (id: string, goal: string, text: string) => command('POST', one(id, `/goals/${goal}/updates`), { text }),
  decideGoal: (id: string, goal: string, accept: boolean, text?: string) => command('POST', one(id, `/goals/${goal}/decision`), { accept, text }),
  removeGoal: (id: string, goal: string) => command('DELETE', one(id, `/goals/${goal}`)),

  reviewRound: (id: string, day: FollowUpDay, input: { scores: Record<ReviewCriterion, number>; note: string; next: string }) => command('PUT', one(id, `/follow-ups/${day}/review`), input),
  resolveIssue: (id: string, day: FollowUpDay) => command('POST', one(id, `/follow-ups/${day}/resolve`)),
  submitEvaluation: (id: string, input: Required<Omit<Evaluation, 'submittedOn'>>) => command('POST', one(id, '/evaluation'), input),
  confirmProbation: (id: string, passed: boolean) => command('POST', one(id, '/evaluation/confirm'), { passed }),

  saveTemplate: (t: ChecklistTemplate) => command('PUT', `/checklist-templates/${t.id}`, t),
  deleteTemplate: (id: string) => command('DELETE', `/checklist-templates/${id}`),
  saveCourse: (c: Course) => command('PUT', `/courses/${c.id}`, c),
  deleteCourse: (id: string) => command('DELETE', `/courses/${id}`),
  publishPolicy: (id: string, body: string[]) => command('POST', `/policies/${id}/versions`, { body }),
  saveSettings: (s: Settings) => command('PUT', '/settings', s),
};

/** โหลดหน้าใหม่ทั้งหมด ข้อมูลของคนเดิมจึงไม่ค้างในหน่วยความจำ */
const freshPage = (href: string) => { window.location.href = href; };

/** โหลดข้อมูลของคนที่เพิ่งเข้าระบบให้พร้อมก่อนเปลี่ยนหน้า */
async function signedIn(): Promise<Role> {
  const w = await queryClient.fetchQuery({ queryKey: WORKSPACE, queryFn: loadWorkspace, staleTime: 0 });
  if (!w) throw new ApiError('เข้าสู่ระบบไม่สำเร็จ ตรวจว่าเบราว์เซอร์เปิดใช้คุกกี้', 401);
  return w.role;
}
export const auth = {
  login: async (email: string, password: string) => { await send('POST', '/auth/login', { email, password }); return signedIn(); },
  requestCode: (email: string) => send('POST', '/auth/otp', { email }),
  verifyCode: async (email: string, code: string) => { await send('POST', '/auth/otp/verify', { email, code }); return signedIn(); },
  requestInviteCode: (token: string) => send('POST', `/invitations/${encodeURIComponent(token)}/otp`),
  verifyInviteCode: async (token: string, code: string) => { await send('POST', `/invitations/${encodeURIComponent(token)}/verify`, { code }); return signedIn(); },
  logout: async () => { await send('POST', '/auth/logout'); freshPage('/'); },
};

/** เครื่องมือสำหรับการสาธิต API ไม่เปิดส่วนนี้ในระบบจริง */
export const demo = {
  enter: async (key: string): Promise<Role | null> => {
    const { href } = await (await send('POST', '/demo/login', { key })).json() as { href: string };
    // คนที่ยังไม่เคยยืนยันตัวตนต้องเข้าผ่านลิงก์เชิญก่อน
    if (href.startsWith('/invite/')) { freshPage(href); return null; }
    return signedIn();
  },
  setToday: async (date: string) => { await command('POST', '/demo/date', { date }); await queryClient.invalidateQueries({ queryKey: DEMO }); },
  reset: async () => { await send('POST', '/demo/reset'); freshPage('/'); },
};

export const useWorkspace = () => useQuery({ queryKey: WORKSPACE, queryFn: loadWorkspace, refetchInterval: (q) => (q.state.data ? 30_000 : false) });
export const useDemo = () => useQuery({ queryKey: DEMO, queryFn: () => read<DemoInfo>('/demo'), staleTime: 60_000 }).data;

const NONE: never[] = [];
/** AppShell แสดงหน้าหลังข้อมูลมาแล้วเท่านั้น ค่าเริ่มต้นใช้เฉพาะหน้าที่ยังไม่เข้าระบบ */
export const useToday = () => useWorkspace().data?.today ?? '';
export const useRole = (): Role | null => useWorkspace().data?.role ?? null;
export const useTemplates = () => useWorkspace().data?.templates ?? NONE;
export const useCourses = () => useWorkspace().data?.courses ?? NONE;
export const usePolicies = () => useWorkspace().data?.policies ?? NONE;
export const useSettings = () => useWorkspace().data!.settings;
export const useOrgUnits = () => useWorkspace().data?.orgUnits ?? NONE;
export const useCases = (): OnboardingCase[] => useWorkspace().data?.cases ?? NONE;
export function useMyCase(): OnboardingCase | undefined {
  const w = useWorkspace().data;
  return w?.role.kind === 'hire' ? w.cases[0] : undefined;
}
export function useHeadcount(orgUnit: string) {
  const { quota = 0, filled = 0 } = useOrgUnits().find((u) => u.name === orgUnit) ?? {};
  return { quota, filled, vacant: quota - filled };
}

export interface Invite { name: string; position: string; email: string; ready: boolean }
/** data เป็น null เมื่อลิงก์ใช้ไม่ได้ */
export const useInvite = (token: string) => useQuery({
  queryKey: ['invite', token],
  queryFn: () => read<Invite>(`/invitations/${encodeURIComponent(token)}`).catch((e) => { if (e instanceof ApiError && e.status === 404) return null; throw e; }),
});
