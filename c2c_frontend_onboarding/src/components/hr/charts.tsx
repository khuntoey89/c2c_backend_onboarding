'use client';
import { Box, Tooltip, Typography } from '@mui/material';
import { CORE_SURVEY, DEPARTMENT } from '@/domain/labels';
import type { overdueByDepartment, surveyAverages } from '@/domain/report';
import { color } from '@/theme/theme';

const NEUTRAL = '#CFC6B6';
const Key = ({ fill, children }: { fill: string; children: string }) => (
  <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontSize: 13 }}><Box component="span" sx={{ width: 12, height: 12, borderRadius: 0.5, bgcolor: fill }} />{children}</Box>
);

export function OverdueChart({ rows }: { rows: ReturnType<typeof overdueByDepartment> }) {
  const max = Math.max(1, ...rows.map((r) => r.open));
  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 3, mb: 2 }}><Key fill={color.red}>เกินกำหนด</Key><Key fill={NEUTRAL}>ยังอยู่ในกำหนด</Key></Box>
      {rows.length === 0 && <Typography color="text.secondary">ไม่มีงานค้าง</Typography>}
      {rows.map((r) => (
        <Tooltip key={r.department} title={`${DEPARTMENT[r.department]}: เกินกำหนด ${r.overdue} · ติดปัญหา ${r.blocked} · ยังไม่เสร็จทั้งหมด ${r.open}`} followCursor>
          <Box tabIndex={0} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr auto', sm: '112px 1fr 132px' }, alignItems: 'center', columnGap: 1.5, rowGap: 0.5, py: 0.75 }}>
            <Typography variant="body2">{DEPARTMENT[r.department].replace(' (จป.)', '')}</Typography>
            <Box sx={{ display: 'flex', gap: '2px', height: 16, order: { xs: 3, sm: 0 }, gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
              {r.overdue > 0 && <Box sx={{ width: `${(r.overdue / max) * 100}%`, bgcolor: color.red, borderRadius: r.overdue === r.open ? '0 4px 4px 0' : 0 }} />}
              {r.open > r.overdue && <Box sx={{ width: `${((r.open - r.overdue) / max) * 100}%`, bgcolor: NEUTRAL, borderRadius: '0 4px 4px 0' }} />}
            </Box>
            <Typography variant="body2" sx={{ fontVariantNumeric: 'tabular-nums' }}>{r.overdue ? `เกิน ${r.overdue} จาก ${r.open}` : `ค้าง ${r.open}`}</Typography>
          </Box>
        </Tooltip>
      ))}
    </Box>
  );
}

const W = 260, H = 130, LEFT = 22, RIGHT = 16, TOP = 16, BOTTOM = 24;
/** 3 คำถามแยก 3 ช่อง ใช้แกน 1 ถึง 5 เท่ากัน รอบที่ไม่มีคำตอบจะเว้นว่าง */
export function SurveyChart({ rows }: { rows: ReturnType<typeof surveyAverages> }) {
  const x = (i: number) => LEFT + 14 + (i * (W - LEFT - RIGHT - 28)) / (rows.length - 1);
  const y = (v: number) => TOP + ((5 - v) / 4) * (H - TOP - BOTTOM);
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'repeat(3, 1fr)' }, gap: 3 }}>
      {CORE_SURVEY.map((q) => {
        const points = rows.map((r, i) => ({ r, i, v: r.average[q.id] })).filter((p): p is typeof p & { v: number } => p.v != null);
        return (
          <Box key={q.id}>
            <Typography sx={{ mb: 0.5 }}>{q.text}</Typography>
            <Box component="svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${q.text}: ${points.map((p) => `วันที่ ${p.r.day} เฉลี่ย ${p.v.toFixed(1)}`).join(', ') || 'ยังไม่มีคำตอบ'}`} sx={{ width: '100%', maxWidth: 380, display: 'block', overflow: 'visible' }}>
              {[1, 3, 5].map((v) => <g key={v}><line x1={LEFT} x2={W - RIGHT} y1={y(v)} y2={y(v)} stroke={color.line} /><text x={LEFT - 8} y={y(v) + 4} fontSize="11" textAnchor="end" fill={color.muted}>{v}</text></g>)}
              {rows.map((r, i) => <text key={r.day} x={x(i)} y={H - 6} fontSize="11" textAnchor="middle" fill={color.muted}>วันที่ {r.day}</text>)}
              {points.slice(1).map((p, k) => p.i - points[k].i === 1 && <line key={p.i} x1={x(points[k].i)} y1={y(points[k].v)} x2={x(p.i)} y2={y(p.v)} stroke={color.goldDark} strokeWidth="2" strokeLinecap="round" />)}
              {points.map((p) => (
                <Tooltip key={p.i} title={`วันที่ ${p.r.day}: เฉลี่ย ${p.v.toFixed(1)} จาก ${p.r.responses} คน`}>
                  <g tabIndex={0}><circle cx={x(p.i)} cy={y(p.v)} r="14" fill="transparent" /><circle cx={x(p.i)} cy={y(p.v)} r="5" fill={color.goldDark} stroke="#fff" strokeWidth="2" />
                    {p === points.at(-1) && <text x={x(p.i)} y={y(p.v) - 10} fontSize="12" fontWeight="600" textAnchor="middle" fill={color.ink}>{p.v.toFixed(1)}</text>}</g>
                </Tooltip>
              ))}
            </Box>
          </Box>
        );
      })}
    </Box>
  );
}
