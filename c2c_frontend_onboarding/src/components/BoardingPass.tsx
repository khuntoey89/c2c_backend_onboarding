'use client';
import FlightIcon from '@mui/icons-material/Flight';
import { Box, Typography } from '@mui/material';
import { QRCodeSVG } from 'qrcode.react';
import { currentPhase, phaseDone, PHASES } from '@/domain/phases';
import { formatShort, PROBATION_DAYS, probationEnd, relativeLabel } from '@/domain/schedule';
import type { OnboardingCase } from '@/domain/types';
import { color } from '@/theme/theme';

const Field = ({ label, value }: { label: string; value: string }) => (
  <Box><Typography variant="caption" color="text.secondary">{label}</Typography><Typography sx={{ fontWeight: 500, lineHeight: 1.45 }}>{value}</Typography></Box>
);

function Journey({ c, today }: { c: OnboardingCase; today: string }) {
  const now = currentPhase(c, today);
  const at = c.result === 'passed' || now === 'probation' ? PHASES.length - 1 : PHASES.findIndex((p) => p.id === now);
  const step = 100 / PHASES.length;
  return (
    <Box component="ol" aria-label="เส้นทาง 6 ช่วง" sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', position: 'relative' }}>
      <Box aria-hidden component="li" sx={{ position: 'absolute', top: 57, left: `${step / 2}%`, right: `${step / 2}%`, borderTop: `2px dashed ${color.line}` }} />
      <Box aria-hidden component="li" sx={{ position: 'absolute', top: 57, left: `${step / 2}%`, width: `${at * step}%`, borderTop: `2px solid ${color.gold}`, transition: 'width .6s ease-out' }} />
      <Box aria-hidden component="li" sx={{ position: 'absolute', top: 0, left: `${step / 2 + at * step}%`, transform: 'translateX(-50%)', transition: 'left .6s ease-out', color: color.goldDark }}>
        <FlightIcon sx={{ transform: 'rotate(90deg)', fontSize: 28 }} />
      </Box>
      {PHASES.map((s, i) => {
        const done = phaseDone(c, s.id, today);
        return (
          <Box component="li" key={s.id} aria-current={i === at ? 'step' : undefined} sx={{ textAlign: 'center', pt: 4.5, position: 'relative' }}>
            <Box sx={{ width: 44, height: 44, mx: 'auto', borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 600, bgcolor: '#fff', ...(done
              ? { color: color.green, border: `2px solid ${color.green}`, outline: `1px solid ${color.green}`, outlineOffset: 2, transform: 'rotate(-12deg)' }
              : { color: color.muted, border: `2px ${i === at ? 'solid' : 'dashed'} ${i === at ? color.gold : '#D8D0C2'}` }) }}>
              {done ? 'ผ่าน' : i + 1}
            </Box>
            <Typography sx={{ mt: 1, fontSize: { xs: 12, sm: 14 }, lineHeight: 1.4, fontWeight: i === at ? 600 : 500 }}>{s.short}</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

export function BoardingPass({ c, today }: { c: OnboardingCase; today: string }) {
  const notch = { content: '""', position: 'absolute', width: 24, height: 24, borderRadius: '50%', bgcolor: color.page, border: `1px solid ${color.line}`, zIndex: 1 } as const;
  return (
    <Box component="section" aria-label="Boarding Pass" sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 250px' }, border: `1px solid ${color.line}`, borderRadius: 1.5, overflow: 'hidden', bgcolor: '#fff', boxShadow: '0 6px 20px rgb(138 106 43 / 0.08)' }}>
      <Box>
        <Box sx={{ bgcolor: color.gold, px: { xs: 2, sm: 3 }, py: 1, display: 'flex', justifyContent: 'space-between', fontWeight: 500, fontSize: 14 }}>
          <span>Boarding Pass</span><span>{c.manpowerId}</span>
        </Box>
        <Box sx={{ px: { xs: 2, sm: 3 }, py: 3 }}>
          <Typography component="h2" sx={{ fontSize: { xs: 22, sm: 26 }, fontWeight: 600, lineHeight: 1.35 }}>{c.name}</Typography>
          <Typography color="text.secondary">{c.position} · {c.orgUnit}</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, my: 3 }}>
            <Box><Typography variant="caption" color="text.secondary">จาก</Typography><Typography sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 600, lineHeight: 1.3 }}>ผ่านคัดเลือก</Typography></Box>
            <Box sx={{ flex: 1, borderTop: `2px dotted ${color.gold}`, position: 'relative', mt: 2 }}>
              <Box component="span" sx={{ position: 'absolute', left: '50%', top: 0, transform: 'translate(-50%,-50%)', bgcolor: '#fff', px: 1.5, fontSize: 14, whiteSpace: 'nowrap' }}>{PROBATION_DAYS} วัน</Box>
            </Box>
            <Box><Typography variant="caption" color="text.secondary">ถึง</Typography><Typography sx={{ fontSize: { xs: 20, sm: 24 }, fontWeight: 600, lineHeight: 1.3 }}>ผ่านโปร</Typography></Box>
          </Box>
          <Journey c={c} today={today} />
        </Box>
      </Box>
      <Box sx={{ position: 'relative', p: 3, borderTop: { xs: `2px dashed ${color.line}`, md: 0 }, borderLeft: { md: `2px dashed ${color.line}` },
        '&::before': { ...notch, top: -13, left: -13 }, '&::after': { ...notch, top: { xs: -13, md: 'auto' }, bottom: { md: -13 }, left: { xs: 'auto', md: -13 }, right: { xs: -13, md: 'auto' } } }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5 }}>
          <Field label="วันเริ่มงาน" value={formatShort(c.startDate)} />
          <Field label="ตอนนี้" value={relativeLabel(c.startDate, today)} />
          <Box sx={{ gridColumn: '1 / -1' }}><Field label="จุดนัดพบ" value={c.location} /></Box>
          <Box sx={{ gridColumn: '1 / -1' }}><Field label="Buddy" value={c.buddy ?? 'หัวหน้ากำลังเลือกให้'} /></Box>
        </Box>
        <Box sx={{ mt: 2, textAlign: 'center' }}>
          {c.checkedInOn ? (
            <Typography variant="body2" sx={{ color: color.green, py: 2 }}>เช็กอินแล้วเมื่อ {formatShort(c.checkedInOn)}<br />ครบ 119 วัน {formatShort(probationEnd(c.startDate))}</Typography>
          ) : (
            <><QRCodeSVG value={c.checkInCode} size={112} title="QR เช็กอินวันแรก" /><Typography sx={{ fontWeight: 600 }}>{c.checkInCode}</Typography><Typography variant="caption" color="text.secondary">แสดงให้ HR ในวันแรก</Typography></>
          )}
        </Box>
      </Box>
    </Box>
  );
}
