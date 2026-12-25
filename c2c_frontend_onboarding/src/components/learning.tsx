'use client';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import { Box, ButtonBase, Typography } from '@mui/material';
import { useState } from 'react';
import { formatShort } from '@/domain/schedule';
import { youtubeId } from '@/domain/training';
import type { CourseCategory, QuizResult } from '@/domain/types';
import { color } from '@/theme/theme';
import { Pill } from './ui';

const G = color.gold, D = color.goldDark, W = '#fff';
/** ภาพปกวาดเองแยกตามหมวด ใช้สีของระบบ */
const ART: Record<CourseCategory, { bg: string; art: React.ReactNode }> = {
  company: { bg: '#F3E7CF', art: <><rect x="60" y="62" width="46" height="98" fill={G} /><rect x="112" y="34" width="58" height="126" fill={D} /><rect x="176" y="78" width="72" height="82" fill="#D9BE8A" />{[48, 68, 88, 108, 128].map((y) => [124, 146].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="12" height="10" fill="#F3E7CF" />))}{[92, 112, 132].map((y) => [188, 208, 228].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="10" height="9" fill={W} />))}</> },
  culture: { bg: '#E6EFE6', art: <><circle cx="122" cy="84" r="42" fill={color.green} opacity=".85" /><circle cx="168" cy="70" r="42" fill={G} opacity=".85" /><circle cx="196" cy="106" r="42" fill="#8FB59B" opacity=".85" /></> },
  rules: { bg: '#EFEAE2', art: <><rect x="126" y="26" width="86" height="112" rx="6" fill="#D9BE8A" transform="rotate(7 169 82)" /><rect x="110" y="26" width="86" height="112" rx="6" fill={W} />{[48, 64, 80, 96].map((y) => <rect key={y} x="124" y={y} width={y === 96 ? 34 : 58} height="6" rx="3" fill="#CFC6B6" />)}<path d="M126 116l8 8 14-16" fill="none" stroke={color.green} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></> },
  tools: { bg: '#E4E5EC', art: <><rect x="84" y="32" width="152" height="98" rx="8" fill={color.ink} /><rect x="92" y="50" width="136" height="72" rx="3" fill={W} /><circle cx="95" cy="41" r="3" fill={G} /><circle cx="105" cy="41" r="3" fill="#D9BE8A" /><rect x="102" y="60" width="34" height="52" rx="3" fill={color.goldSoft} /><rect x="146" y="60" width="72" height="10" rx="3" fill={G} /><rect x="146" y="78" width="52" height="8" rx="3" fill="#CFC6B6" /><rect x="146" y="94" width="62" height="8" rx="3" fill="#CFC6B6" /></> },
  job: { bg: '#F6E9DA', art: <><path d="M62 130h44v-24h44V82h44V58h44" fill="none" stroke={D} strokeWidth="9" strokeLinejoin="round" strokeLinecap="round" /><circle cx="238" cy="36" r="13" fill={G} /><circle cx="84" cy="108" r="9" fill="#D9BE8A" /><circle cx="172" cy="60" r="9" fill="#D9BE8A" /></> },
  safety: { bg: '#E9F1EC', art: <><path d="M160 24l50 18v38c0 32-22 50-50 62-28-12-50-30-50-62V42z" fill={color.green} /><path d="M138 82l16 17 30-34" fill="none" stroke={W} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" /></> },
};
export function Cover({ category, height = 132 }: { category: CourseCategory; height?: number }) {
  const { bg, art } = ART[category];
  return <Box component="svg" aria-hidden viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" sx={{ display: 'block', width: '100%', height, bgcolor: bg }}>{art}</Box>;
}

/** บรรทัดที่ขึ้นต้นด้วย "- " ติดกันแสดงเป็นขั้นตอน 1, 2, 3 */
export function LessonBody({ content }: { content: string[] }) {
  const blocks: (string | string[])[] = [];
  for (const line of content) {
    const last = blocks.at(-1);
    if (!line.startsWith('- ')) blocks.push(line);
    else if (Array.isArray(last)) last.push(line.slice(2));
    else blocks.push([line.slice(2)]);
  }
  const text = { fontSize: 16, lineHeight: 1.85 };
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      {blocks.map((b, i) => (typeof b === 'string' ? <Typography key={i} sx={text}>{b}</Typography> : (
        <Box key={i} component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1.25 }}>
          {b.map((step, n) => (
            <Box component="li" key={n} sx={{ display: 'flex', gap: 1.5, bgcolor: color.page, border: `1px solid ${color.line}`, borderRadius: 1, p: 1.5 }}>
              <Box component="span" sx={{ width: 28, height: 28, flexShrink: 0, borderRadius: '50%', bgcolor: color.goldSoft, color: color.goldDark, fontWeight: 600, display: 'grid', placeItems: 'center' }}>{n + 1}</Box>
              <Typography sx={text}>{step}</Typography>
            </Box>
          ))}
        </Box>
      )))}
    </Box>
  );
}

/** ไม่ติดต่อ YouTube จนกว่าจะกดเล่น */
export function Video({ url, title, category }: { url?: string; title: string; category: CourseCategory }) {
  const [playing, setPlaying] = useState(false);
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <Box sx={{ position: 'relative', aspectRatio: '16 / 9', borderRadius: 1.5, overflow: 'hidden', mb: 3, bgcolor: color.ink }}>
      {playing ? (
        <Box component="iframe" title={`วิดีโอ ${title}`} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerPolicy="strict-origin-when-cross-origin" sx={{ width: '100%', height: '100%', border: 0 }} />
      ) : (
        <ButtonBase onClick={() => setPlaying(true)} aria-label={`เล่นวิดีโอ ${title}`} sx={{ position: 'absolute', inset: 0, '& svg:first-of-type': { height: '100%' } }}>
          <Cover category={category} />
          <Box sx={{ position: 'absolute', width: 76, height: 76, borderRadius: '50%', bgcolor: color.ink, color: '#fff', display: 'grid', placeItems: 'center' }}><PlayArrowRounded sx={{ fontSize: 48 }} /></Box>
        </ButtonBase>
      )}
    </Box>
  );
}

export function LessonPill({ result, done }: { result?: QuizResult; done: boolean }) {
  if (done || result?.passed) return <Pill tone="good">ผ่านแล้ว</Pill>;
  return result ? <Pill tone="bad">ยังไม่ผ่าน</Pill> : <Pill tone="quiet">ยังไม่เริ่ม</Pill>;
}

export function QuizHistory({ result }: { result: QuizResult }) {
  return (
    <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
      {result.history.map((h, i) => (
        <Box component="li" key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.25, borderTop: i ? `1px solid ${color.line}` : 0 }}>
          <Typography sx={{ flex: 1 }}>ครั้งที่ {i + 1} <Box component="span" sx={{ color: 'text.secondary' }}>· {formatShort(h.on)}</Box></Typography>
          <Typography sx={{ fontWeight: 500, fontVariantNumeric: 'tabular-nums' }}>{h.score}/{h.total}</Typography>
          <Pill tone={h.passed ? 'good' : 'bad'}>{h.passed ? 'ผ่าน' : 'ไม่ผ่าน'}</Pill>
        </Box>
      ))}
    </Box>
  );
}
