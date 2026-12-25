'use client';
import type { ReactNode } from 'react';
import { Gate } from '@/components/ui';

export default function HrLayout({ children }: { children: ReactNode }) {
  return <Gate allow={(r) => r.kind === 'hr'}>{children}</Gate>;
}
