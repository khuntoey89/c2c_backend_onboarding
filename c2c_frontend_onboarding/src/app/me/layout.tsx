'use client';
import type { ReactNode } from 'react';
import { Gate } from '@/components/ui';

export default function MeLayout({ children }: { children: ReactNode }) {
  return <Gate allow={(r) => r.kind === 'hire'}>{children}</Gate>;
}
