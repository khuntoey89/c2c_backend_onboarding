'use client';
import { Box, Button, Typography } from '@mui/material';
import { useState } from 'react';
import { formatShort, offsetLabel } from '@/domain/schedule';
import { isOverdue, isStuck } from '@/domain/tasks';
import type { Task } from '@/domain/types';
import { service, useToday } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import { ReasonDialog, Row, TaskPill } from './ui';

/** locked = ดูอย่างเดียว */
export function TaskRow({ caseId, task, locked }: { caseId: string; task: Task; locked?: boolean }) {
  const run = useAction();
  const today = useToday();
  const [asking, setAsking] = useState(false);
  const set = (status: Task['status'], text: string, reason?: string) => run(service.updateTask(caseId, task.id, status, reason), text);
  const closed = task.status === 'done' || task.status === 'cancelled';
  const automatic = Boolean(task.courseId);
  return (
    <Row sx={isStuck(task, today) ? { mx: { xs: -2, md: -3 }, px: { xs: 2, md: 3 }, bgcolor: color.redTint, boxShadow: `inset 4px 0 ${color.red}` } : undefined}>
      <Box sx={{ flex: '1 1 240px' }}>
        <Typography>{task.title}</Typography>
        <Typography variant="body2" color={isOverdue(task, today) ? 'error' : 'text.secondary'}>กำหนด {formatShort(task.due)} ({offsetLabel(task.offset)}){automatic && !closed && ' · ปิดเองเมื่อผ่านแบบทดสอบ'}{task.handledBy && ` · รับผิดชอบโดย ${task.handledBy}`}</Typography>
        {task.blockedReason && <Typography variant="body2" color="error">{task.blockedReason}</Typography>}
      </Box>
      <TaskPill task={task} />
      {!locked && !automatic && task.status !== 'cancelled' && (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          {task.status === 'done' ? <Button onClick={() => set('doing', 'เปิดงานอีกครั้งแล้ว')}>เปิดงานใหม่</Button> : (
            <>
              {task.status !== 'blocked' && <Button onClick={() => setAsking(true)}>ติดปัญหา</Button>}
              {task.status !== 'doing' && <Button onClick={() => set('doing', 'เริ่มทำแล้ว')}>เริ่มทำ</Button>}
              <Button variant="contained" aria-label={`เสร็จ: ${task.title}`} onClick={() => set('done', `${task.title} เสร็จแล้ว`)}>เสร็จ</Button>
            </>
          )}
        </Box>
      )}
      <ReasonDialog open={asking} title={task.title} label="ติดปัญหาอะไร HR จะเห็นข้อความนี้" confirm="แจ้งปัญหา" onClose={() => setAsking(false)} onSubmit={(r) => set('blocked', 'แจ้ง HR แล้ว', r)} />
    </Row>
  );
}
