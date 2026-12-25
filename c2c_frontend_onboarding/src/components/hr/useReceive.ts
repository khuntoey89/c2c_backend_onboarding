'use client';
import { useAction } from '@/components/ActionProvider';
import { service, useDemo } from '@/services';

/** แทนการที่ Manpower เรียก API เข้ามา มีเฉพาะโหมดสาธิต */
export function useReceive() {
  const run = useAction();
  const enabled = useDemo()?.enabled;
  return enabled ? () => void run(service.receiveFromManpower(), 'รับพนักงานใหม่จาก Manpower แล้ว รอตรวจข้อมูล') : undefined;
}
