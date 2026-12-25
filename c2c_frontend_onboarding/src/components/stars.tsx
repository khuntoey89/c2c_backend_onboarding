'use client';
import StarRounded from '@mui/icons-material/StarRounded';
import { Box, Rating, Typography } from '@mui/material';
import { color } from '@/theme/theme';

const star = { filled: <StarRounded fontSize="inherit" />, empty: <StarRounded fontSize="inherit" /> };
const sx = { '& .MuiRating-iconEmpty': { color: '#DDD6CA' }, '& .MuiRating-iconFilled, & .MuiRating-iconHover': { color: color.gold } };

/** ให้ 1 ถึง 5 ดาว ข้อความข้างดาวบอกความหมายของจำนวนที่เลือก */
export function StarInput({ name, label, words, value, onChange }: { name: string; label: string; words: string[]; value: number | undefined; onChange: (v: number) => void }) {
  return (
    <Box component="fieldset" sx={{ border: 0, m: 0, p: 0, py: 1.75, borderTop: `1px solid ${color.line}`, '&:first-of-type': { borderTop: 0, pt: 0 }, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 3, rowGap: 0.5 }}>
      <Typography component="legend" sx={{ float: 'left', p: 0, flex: '1 1 260px', fontWeight: 500 }}>{label}</Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Rating name={name} value={value ?? null} onChange={(_, v) => v && onChange(v)} icon={star.filled} emptyIcon={star.empty} getLabelText={(v) => `${v} ดาว ${words[v - 1]}`} sx={{ ...sx, fontSize: 38 }} />
        <Typography variant="body2" color="text.secondary" sx={{ width: 92 }}>{value ? words[value - 1] : 'เลือกดาว'}</Typography>
      </Box>
    </Box>
  );
}

export function StarValue({ label, words, value }: { label: string; words: string[]; value: number }) {
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, py: 0.75 }}>
      <Typography sx={{ flex: '1 1 180px' }}>{label}</Typography>
      <Rating readOnly value={value} icon={star.filled} emptyIcon={star.empty} getLabelText={(v) => `${v} จาก 5 ดาว`} sx={{ ...sx, fontSize: 22 }} />
      <Typography variant="body2" color={value <= 2 ? 'error' : 'text.secondary'} sx={{ width: 92 }}>{words[value - 1]}</Typography>
    </Box>
  );
}
