'use client';
import { createTheme } from '@mui/material/styles';

export const color = {
  gold: '#C5A059', goldDark: '#8A6A2B', goldSoft: '#F8F1E3', goldActive: '#E6D0A0', header: '#F7EFE2', page: '#FCFAF8',
  ink: '#1F2030', muted: '#686673', line: '#ECE6DC',
  green: '#2B7148', greenSoft: '#E5F3E9', red: '#AE3528', redSoft: '#FBEAE7', redTint: '#FEF7F5', graySoft: '#F2F0ED',
};

export const theme = createTheme({
  palette: {
    primary: { main: color.gold, dark: '#B38E47', light: color.goldSoft, contrastText: color.ink },
    success: { main: color.green }, error: { main: color.red },
    background: { default: color.page, paper: '#fff' },
    text: { primary: color.ink, secondary: color.muted }, divider: color.line,
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: 'var(--font-prompt), sans-serif',
    h1: { fontSize: '1.875rem', fontWeight: 600, lineHeight: 1.4, textWrap: 'balance', '@media (max-width:599.95px)': { fontSize: '1.5rem' } },
    h2: { fontSize: '1.25rem', fontWeight: 600, lineHeight: 1.5, '@media (max-width:599.95px)': { fontSize: '1.125rem' } },
    h3: { fontSize: '1rem', fontWeight: 600, lineHeight: 1.5 },
    // เนื้อหาตัวบางให้ต่างจากหัวข้อชัดเจน ตัวเล็กยังหนาปกติเพื่อให้อ่านออก
    body1: { fontSize: '1rem', fontWeight: 300, lineHeight: 1.7 }, body2: { fontSize: '0.875rem', lineHeight: 1.65 },
    caption: { fontSize: '0.8125rem', lineHeight: 1.5 },
    button: { textTransform: 'none', fontWeight: 500 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: 40, paddingInline: 18 }, outlined: { color: color.ink, borderColor: '#CFC6B6' }, textPrimary: { color: color.goldDark } },
    },
    MuiTabs: { styleOverrides: { indicator: { height: 3, backgroundColor: color.goldDark } } },
    MuiTab: { styleOverrides: { root: { '&.Mui-selected': { fontWeight: 600 } } } },
    MuiPaper: { defaultProps: { elevation: 0 } },
    MuiCard: { styleOverrides: { root: { border: `1px solid ${color.line}`, borderRadius: 12 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 12 } } },
    MuiTableCell: { styleOverrides: { root: { borderColor: color.line }, head: { color: color.ink, backgroundColor: color.page, fontWeight: 600, whiteSpace: 'nowrap' } } },
    MuiInputBase: { styleOverrides: { root: { fontWeight: 400 } } },
    MuiOutlinedInput: { styleOverrides: { root: { background: '#fff' }, notchedOutline: { '& legend': { fontSize: '0.87em' } } } },
    MuiInputLabel: { styleOverrides: { root: { overflow: 'visible', '&.MuiInputLabel-outlined.MuiInputLabel-shrink': { transform: 'translate(14px, -10px) scale(0.87)' }, '&.Mui-focused': { color: color.goldDark } } } },
  },
});
