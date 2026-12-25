'use client';
import ExpandMore from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, Box, Button, type ButtonProps, Card, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import type { SxProps } from '@mui/material/styles';
import type { SvgIconComponent } from '@mui/icons-material';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { CASE_STATUS, DOC_STATUS, TASK_STATUS } from '@/domain/labels';
import type { Progress } from '@/domain/progress';
import { isOverdue } from '@/domain/tasks';
import type { CaseStatus, DocStatus, Role, Task } from '@/domain/types';
import { useRole, useToday } from '@/services';
import { color } from '@/theme/theme';
import { homeOf } from './nav';

type Tone = 'good' | 'bad' | 'active' | 'quiet';
const TONE: Record<Tone, { bgcolor: string; color: string }> = {
  good: { bgcolor: color.greenSoft, color: color.green }, bad: { bgcolor: color.redSoft, color: color.red },
  active: { bgcolor: color.goldSoft, color: color.goldDark }, quiet: { bgcolor: color.graySoft, color: '#5C5A66' },
};
export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Box component="span" sx={{ ...TONE[tone], display: 'inline-block', borderRadius: 4, px: 1.25, py: 0.25, fontSize: 13, whiteSpace: 'nowrap' }}>{children}</Box>;
}
/** จำนวนเรื่องที่ต้องจัดการ ไม่แสดงเมื่อไม่มี */
export function AlertCount({ count, sx }: { count: number; sx?: SxProps }) {
  if (!count) return null;
  return <Box component="span" role="img" aria-label={`ต้องจัดการ ${count} เรื่อง`} sx={{ display: 'inline-grid', placeItems: 'center', minWidth: 20, height: 20, px: 0.75, borderRadius: 5, bgcolor: color.red, color: '#fff', fontSize: 12, fontWeight: 500, lineHeight: 1, flexShrink: 0, ...sx } as SxProps}>{count}</Box>;
}
export function TaskPill({ task }: { task: Task }) {
  const today = useToday();
  if (task.status === 'blocked') return <Pill tone="bad">{TASK_STATUS.blocked}</Pill>;
  if (isOverdue(task, today)) return <Pill tone="bad">เกินกำหนด</Pill>;
  return <Pill tone={task.status === 'done' ? 'good' : task.status === 'doing' ? 'active' : 'quiet'}>{TASK_STATUS[task.status]}</Pill>;
}
const DOC_TONE: Record<DocStatus, Tone> = { missing: 'quiet', pending: 'active', approved: 'good', rejected: 'bad' };
export const DocPill = ({ status }: { status: DocStatus }) => <Pill tone={DOC_TONE[status]}>{DOC_STATUS[status]}</Pill>;

const CASE_TONE: Record<CaseStatus, Tone> = {
  received: 'active', pendingReview: 'active', infoRequired: 'active', preparing: 'active', ready: 'good', inProgress: 'quiet', completed: 'good', cancelled: 'quiet',
};
export const CasePill = ({ status }: { status: CaseStatus }) => <Pill tone={CASE_TONE[status]}>{CASE_STATUS[status]}</Pill>;

export function ProgressBar({ value, label, text }: { value: Progress; label: string; text?: string }) {
  const full = value.total > 0 && value.done === value.total;
  return (
    <Box sx={{ minWidth: 110 }}>
      <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>{text ?? `${value.percent}%`}</Typography>
      <LinearProgress variant="determinate" aria-label={label} value={value.percent} color={full ? 'success' : 'primary'} sx={{ borderRadius: 2, height: 6, bgcolor: color.graySoft }} />
    </Box>
  );
}
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'minmax(96px, auto) 1fr', columnGap: 2, rowGap: 1 }}>
      {items.map(([k, v]) => <Box key={k} sx={{ display: 'contents' }}><Typography component="dt" sx={{ fontWeight: 500 }}>{k}</Typography><Typography component="dd" sx={{ m: 0, overflowWrap: 'anywhere' }}>{v}</Typography></Box>)}
    </Box>
  );
}
/** ปุ่มสำหรับเรื่องที่ย้อนกลับไม่ได้ */
export function ConfirmButton({ title, detail, confirm, onConfirm, children, ...button }: { title: string; detail: string; confirm: string; onConfirm: () => void } & ButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button {...button} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{title}</DialogTitle>
        <DialogContent><Typography>{detail}</Typography></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setOpen(false)}>กลับ</Button><Button variant="contained" onClick={() => { setOpen(false); onConfirm(); }}>{confirm}</Button></DialogActions>
      </Dialog>
    </>
  );
}

/** หัวกล่องแยกจากเนื้อหาด้วยเส้น urgent ใช้เฉพาะเรื่องที่ต้องรีบจัดการ */
export function Section({ title, icon: Icon, count, urgent, action, children, sx }: { title?: string; icon?: SvgIconComponent; count?: string; urgent?: boolean; action?: ReactNode; children: ReactNode; sx?: SxProps }) {
  return (
    <Card component="section" sx={{ ...(urgent && { borderColor: color.red }), ...sx } as SxProps}>
      {title && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.25, px: { xs: 2, md: 3 }, py: 1.5, minHeight: 60, borderBottom: `1px solid ${color.line}` }}>
          {Icon && <IconBox icon={Icon} urgent={urgent} />}
          <Typography variant="h2" sx={{ fontSize: '1.125rem' }}>{title}</Typography>
          {count && <Pill tone={urgent ? 'bad' : 'quiet'}>{count}</Pill>}
          {action && <Box sx={{ ml: 'auto' }}>{action}</Box>}
        </Box>
      )}
      <Box sx={{ px: { xs: 2, md: 3 }, py: title ? 2 : { xs: 2, md: 3 } }}>{children}</Box>
    </Card>
  );
}
export function IconBox({ icon: Icon, urgent, size = 36 }: { icon: SvgIconComponent; urgent?: boolean; size?: number }) {
  return <Box aria-hidden sx={{ width: size, height: size, flexShrink: 0, borderRadius: 1.25, display: 'grid', placeItems: 'center', bgcolor: urgent ? color.redSoft : color.goldSoft, color: urgent ? color.red : color.goldDark }}><Icon sx={{ fontSize: size * 0.58 }} /></Box>;
}
export function Row({ children, sx }: { children: ReactNode; sx?: SxProps }) {
  return <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, py: 1.5, borderTop: `1px solid ${color.line}`, '&:first-of-type': { borderTop: 0 }, ...sx } as SxProps}>{children}</Box>;
}
/** แถวที่กดแล้วเลื่อนลงมาดูรายละเอียด side อยู่ขวาบนจอใหญ่ และอยู่ใต้ชื่อบนมือถือ */
export function Disclosure({ id, title, sub, side, open, onToggle, children }: { id: string; title: string; sub?: string; side?: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <Accordion disableGutters expanded={open} onChange={onToggle} slotProps={{ transition: { unmountOnExit: true } }} sx={{ border: `1px solid ${open ? color.gold : color.line}`, '&&': { borderRadius: 1.5 }, overflow: 'hidden', '&::before': { display: 'none' } }}>
      <AccordionSummary id={`${id}-head`} aria-controls={`${id}-body`} expandIcon={<ExpandMore />} sx={{ fontFamily: 'inherit', px: { xs: 2, md: 3 }, minHeight: 64, '&:hover': { bgcolor: color.page }, '&.Mui-focusVisible': { bgcolor: color.goldSoft }, '& .MuiAccordionSummary-content': { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 1, my: 1.5, mr: 1.5 } }}>
        <Box component="span" sx={{ flex: '1 1 220px', minWidth: 0 }}>
          <Typography component="span" sx={{ display: 'block', fontWeight: 600, fontSize: '1rem' }}>{title}</Typography>
          {sub && <Typography component="span" variant="body2" color="text.secondary" sx={{ display: 'block' }}>{sub}</Typography>}
        </Box>
        {side && <Box component="span" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>{side}</Box>}
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 2, md: 3 }, py: 2.5, borderTop: `1px solid ${color.line}` }}>{children}</AccordionDetails>
    </Accordion>
  );
}
export function PageTitle({ children, sub, action }: { children: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 3 }}>
      <Box><Typography variant="h1">{children}</Typography>{sub && <Typography color="text.secondary" sx={{ mt: 0.25, maxWidth: 680 }}>{sub}</Typography>}</Box>
      {action}
    </Box>
  );
}
export interface Stat { label: string; value: string; unit?: string; hint?: string; icon: SvgIconComponent; href?: string; alert?: boolean }
/** ตัวเลขสรุปของหน้า กล่องละเรื่อง กล่องที่มี href กดไปดูรายการได้ */
export function Stats({ items }: { items: Stat[] }) {
  return (
    <Box sx={{ mb: 3, display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', md: `repeat(${items.length}, 1fr)` }, gap: { xs: 1.5, md: 2 } }}>
      {items.map((s) => {
        const body = (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}><IconBox icon={s.icon} urgent={s.alert} /><Typography variant="body2" sx={{ fontWeight: 500, lineHeight: 1.4 }}>{s.label}</Typography></Box>
            <Typography component="p" sx={{ mt: 1.25, fontSize: { xs: 26, md: 30 }, fontWeight: 600, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums', color: s.alert ? color.red : undefined }}>{s.value}{s.unit && <Box component="span" sx={{ fontSize: 15, fontWeight: 400, ml: 0.75, color: 'text.secondary' }}>{s.unit}</Box>}</Typography>
            {s.hint && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>{s.hint}</Typography>}
          </>
        );
        const sx = { p: { xs: 1.75, md: 2.25 }, minWidth: 0, borderColor: s.alert ? color.red : undefined };
        return s.href
          ? <Card key={s.label} component={Link} href={s.href} sx={{ ...sx, color: 'inherit', textDecoration: 'none', '&:hover': { borderColor: s.alert ? color.red : color.gold }, '&:focus-visible': { outline: `2px solid ${color.goldDark}`, outlineOffset: 2 } }}>{body}</Card>
          : <Card key={s.label} sx={sx}>{body}</Card>;
      })}
    </Box>
  );
}

export interface Column<T> { label: string; render: (row: T) => ReactNode; align?: 'right'; minWidth?: number }
/** ตารางบนจอใหญ่ บนมือถือแต่ละแถวเป็นการ์ด คอลัมน์แรกเป็นหัวการ์ด */
export function DataTable<T>({ columns, rows, rowKey, empty }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T) => string; empty: string }) {
  if (!rows.length) return <Typography color="text.secondary">{empty}</Typography>;
  return (
    <Box sx={{ overflowX: { md: 'auto' }, mx: { xs: 0, md: -3 }, my: { md: -2 } }}>
      <Table role="table" sx={{ display: { xs: 'block', md: 'table' }, '& td, & th': { px: { md: 1.5 } }, '& td:first-of-type, & th:first-of-type': { pl: { md: 3 } }, '& td:last-of-type, & th:last-of-type': { pr: { md: 3 } }, '& tbody tr:last-of-type td': { borderBottom: { md: 0 } } }}>
        <TableHead role="rowgroup" sx={{ display: { xs: 'none', md: 'table-header-group' } }}><TableRow role="row">{columns.map((k) => <TableCell role="columnheader" key={k.label} align={k.align}>{k.label}</TableCell>)}</TableRow></TableHead>
        <TableBody role="rowgroup" sx={{ display: { xs: 'grid', md: 'table-row-group' }, gap: 1.5 }}>
          {rows.map((row) => (
            <TableRow role="row" key={rowKey(row)} sx={{ display: { xs: 'block', md: 'table-row' }, border: { xs: `1px solid ${color.line}`, md: 0 }, borderRadius: 1.25, p: { xs: 1.75, md: 0 }, '&:hover': { bgcolor: { md: color.page } } }}>
              {columns.map((k, i) => (
                <TableCell role="cell" key={k.label} align={k.align} sx={{
                  display: { xs: 'flex', md: 'table-cell' }, justifyContent: 'space-between', alignItems: 'center', gap: 2, p: { xs: 0, md: 2 }, pt: { xs: i > 0 ? 1 : 0, md: 2 }, borderBottom: { xs: 0, md: `1px solid ${color.line}` }, minWidth: { md: k.minWidth },
                  '&::before': { content: `"${i ? k.label : ''}"`, display: { xs: i ? 'block' : 'none', md: 'none' }, color: color.muted, flexShrink: 0 },
                }}><Box sx={{ textAlign: { xs: i ? 'right' : 'left', md: 'inherit' }, width: { xs: i ? 'auto' : '100%', md: 'auto' } }}>{k.render(row)}</Box></TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
export function Message({ title, detail, href = '/', action = 'ไปหน้าเข้าสู่ระบบ' }: { title: string; detail: string; href?: string; action?: string }) {
  return (
    <Box sx={{ maxWidth: 460, mx: 'auto', textAlign: 'center', py: 8 }}>
      <Typography variant="h1">{title}</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>{detail}</Typography>
      <Button component={Link} href={href} variant="contained">{action}</Button>
    </Box>
  );
}
export function Gate({ allow, children }: { allow: (r: Role) => boolean; children: ReactNode }) {
  const role = useRole();
  if (!role) return null;
  if (!allow(role)) return <Message title="คุณไม่มีสิทธิ์ดูหน้านี้" detail="หน้านี้เป็นของบทบาทอื่น" href={homeOf(role)} action="กลับหน้าหลักของฉัน" />;
  return children;
}
export function ReasonDialog({ open, title, label, confirm, onClose, onSubmit }: { open: boolean; title: string; label: string; confirm: string; onClose: () => void; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  const close = () => { setReason(''); onClose(); };
  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
      <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); onSubmit(reason); close(); }}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent><TextField autoFocus fullWidth required multiline minRows={2} margin="dense" label={label} value={reason} onChange={(e) => setReason(e.target.value)} /></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={close}>กลับ</Button>
          <Button type="submit" variant="contained" disabled={!reason.trim()}>{confirm}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
