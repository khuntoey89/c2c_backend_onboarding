'use client';
import type { ReactNode } from 'react';
import { Gate } from '@/components/ui';

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <Gate allow={(r) => r.kind === 'manager'}>{children}</Gate>;
}
