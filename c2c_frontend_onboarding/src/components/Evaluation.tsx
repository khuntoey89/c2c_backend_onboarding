'use client';
import { Box, Button, Typography } from '@mui/material';
import { CRITERIA } from '@/domain/labels';
import { formatShort, probationEnd } from '@/domain/schedule';
import { canConfirmPass, isActive } from '@/domain/status';
import { isOpen } from '@/domain/tasks';
import type { OnboardingCase } from '@/domain/types';
import { service, useToday } from '@/services';
import { useAction } from './ActionProvider';
import { ConfirmButton } from './ui';

/** ผลจากหัวหน้า พร้อมปุ่มยืนยันของ HR */
export function EvaluationResult({ c }: { c: OnboardingCase }) {
  const today = useToday();
  const run = useAction();
  if (!c.evaluation) return null;
  const ready = canConfirmPass(c, today);
  const open = c.tasks.filter(isOpen).length;
  return (
    <Box>
      <Typography>หัวหน้าเห็นควร{c.evaluation.recommendPass ? 'ให้ผ่าน' : 'ไม่ให้ผ่าน'}{c.evaluation.comment && `: ${c.evaluation.comment}`}</Typography>
      <Typography color="text.secondary">{CRITERIA.map((k) => `${k.label} ${c.evaluation!.scores?.[k.id] ? 'ผ่าน' : 'ควรพัฒนา'}`).join(' · ')}</Typography>
      {isActive(c) && open > 0 && <Typography color="error" sx={{ mt: 1 }}>ยังมีงานไม่เสร็จ {open} งาน เมื่อยืนยันแล้วจะแก้งานเหล่านี้ไม่ได้</Typography>}
      {isActive(c) && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mt: 2 }}>
          <Button variant="contained" disabled={!ready} onClick={() => run(service.confirmProbation(c.id, true), 'ยืนยันผ่านทดลองงานแล้ว อัตรากำลังเต็มจริง')}>ยืนยันผ่านทดลองงาน</Button>
          <ConfirmButton color="error" title={`${c.name} ไม่ผ่านทดลองงาน`} detail="เมื่อยืนยันแล้วจะปิดรายการนี้ และแก้ผลภายหลังไม่ได้" confirm="ยืนยันไม่ผ่าน" onConfirm={() => run(service.confirmProbation(c.id, false), 'บันทึกผลไม่ผ่านทดลองงานแล้ว')}>ไม่ผ่านทดลองงาน</ConfirmButton>
          {!ready && <Typography variant="body2" color="text.secondary">ยืนยันผ่านได้ตั้งแต่ {formatShort(probationEnd(c.startDate))}</Typography>}
        </Box>
      )}
    </Box>
  );
}
