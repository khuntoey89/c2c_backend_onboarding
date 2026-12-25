import type { OnboardingCase, Recipient, SupportRequest } from './types';

/** พนักงานเขียนล่าสุด ผู้รับจึงต้องตอบ */
export const waitingFor = (r: SupportRequest): 'recipient' | 'hire' | 'closed' =>
  r.closedOn ? 'closed' : r.messages.at(-1)!.by === 'hire' ? 'recipient' : 'hire';
export const toAnswer = (c: OnboardingCase, to: Recipient) => c.requests.filter((r) => r.to === to && waitingFor(r) === 'recipient');
