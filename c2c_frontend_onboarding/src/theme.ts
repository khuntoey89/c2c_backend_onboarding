"use client";
import { alpha, createTheme } from "@mui/material/styles";
import type {} from "@mui/x-data-grid/themeAugmentation";

// Supalai brand, softened for long reading: warm gold accents on a calm ivory canvas,
// soft shadows instead of hard borders, and generous spacing.
export const brand = {
  gold: "#C3893F",
  goldDark: "#9A6A2C",
  goldDeep: "#6E4B1F",
  goldSoft: "#F6EBDC",
  goldMist: "#FBF5EC",
  ivory: "#FAF8F5",
  cream: "#F4EEE6",
  ink: "#2A2420",
  body: "#4A413A",
  muted: "#8A7E73",
  line: "#EBE0CF",
};

export const shadows = {
  xs: "0 1px 2px rgba(42,36,32,.04)",
  sm: "0 1px 2px rgba(42,36,32,.04), 0 2px 8px rgba(42,36,32,.04)",
  md: "0 2px 4px rgba(42,36,32,.04), 0 8px 24px rgba(42,36,32,.06)",
  lg: "0 4px 8px rgba(42,36,32,.05), 0 16px 40px rgba(42,36,32,.08)",
};

const heading = "var(--font-sans), sans-serif";

export const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: "light",
    primary: { main: brand.gold, dark: brand.goldDark, light: "#DDB077", contrastText: "#fff" },
    secondary: { main: brand.goldDeep, contrastText: "#fff" },
    background: { default: brand.ivory, paper: "#FFFFFF" },
    text: { primary: brand.ink, secondary: brand.muted },
    divider: brand.line,
    success: { main: "#3F8F63" },
    warning: { main: "#C98A2B" },
    error: { main: "#C2564B" },
    info: { main: "#4A7896" },
  },
  // sx borderRadius multiplies this: 2 = 8px (small), 3 = 12px (rows, inner boxes), 4 = 16px (cards).
  shape: { borderRadius: 4 },
  typography: {
    fontFamily: "var(--font-sans), 'Prompt', system-ui, sans-serif",
    fontSize: 14,
    fontWeightRegular: 400,
    fontWeightMedium: 500,
    body1: { lineHeight: 1.7, fontWeight: 400 },
    body2: { lineHeight: 1.65, fontWeight: 400 },
    caption: { lineHeight: 1.55 },
    h1: { fontFamily: heading, fontWeight: 700, letterSpacing: "-0.01em" },
    h2: { fontFamily: heading, fontWeight: 700, letterSpacing: "-0.01em" },
    h3: { fontFamily: heading, fontWeight: 700, letterSpacing: "-0.01em", lineHeight: 1.3 },
    h4: { fontFamily: heading, fontWeight: 700, fontSize: "1.75rem", letterSpacing: "-0.01em", lineHeight: 1.35 },
    h5: { fontFamily: heading, fontWeight: 600, fontSize: "1.35rem", lineHeight: 1.4 },
    h6: { fontFamily: heading, fontWeight: 600, fontSize: "1.08rem", lineHeight: 1.45 },
    subtitle1: { fontFamily: heading, fontWeight: 600 },
    subtitle2: { fontFamily: heading, fontWeight: 600 },
    button: { textTransform: "none", fontWeight: 500, letterSpacing: 0 },
    overline: { letterSpacing: "0.14em", fontWeight: 600, fontSize: 11 },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: brand.ivory,
          backgroundImage: `radial-gradient(1200px 600px at 100% -10%, ${alpha(brand.gold, 0.07)}, transparent 60%), radial-gradient(900px 500px at -10% 110%, ${alpha(brand.gold, 0.05)}, transparent 60%)`,
          backgroundAttachment: "fixed",
          color: brand.body,
          WebkitFontSmoothing: "antialiased",
          MozOsxFontSmoothing: "grayscale",
        },
        "::selection": { background: alpha(brand.gold, 0.25) },
      },
    },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: 12, paddingInline: 16, minHeight: 38, whiteSpace: "nowrap", transition: "all .18s ease" },
        sizeSmall: { minHeight: 32, borderRadius: 10, paddingInline: 12 },
        sizeLarge: { minHeight: 46, borderRadius: 14, fontSize: 15.5 },
        containedPrimary: {
          background: `linear-gradient(180deg, #CC9550 0%, ${brand.gold} 100%)`,
          boxShadow: `0 1px 2px ${alpha(brand.goldDark, 0.3)}, inset 0 1px 0 rgba(255,255,255,.18)`,
          "&:hover": { background: `linear-gradient(180deg, ${brand.gold} 0%, ${brand.goldDark} 100%)`, boxShadow: `0 4px 14px ${alpha(brand.gold, 0.35)}` },
        },
        outlined: { backgroundColor: "#fff" },
        outlinedPrimary: { borderColor: alpha(brand.gold, 0.45), "&:hover": { borderColor: brand.gold, backgroundColor: brand.goldMist } },
        textPrimary: { "&:hover": { backgroundColor: brand.goldMist } },
      },
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: 10, "&:hover": { backgroundColor: brand.goldMist } } } },
    MuiPaper: {
      styleOverrides: {
        rounded: { borderRadius: 16 },
        outlined: { borderColor: brand.line },
      },
    },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { borderRadius: 16, border: "1px solid #E9DCC6", boxShadow: "0 1px 2px rgba(42,36,32,.03)", backgroundColor: "#fff", transition: "box-shadow .2s ease, border-color .2s ease" },
      },
    },
    MuiCardContent: { styleOverrides: { root: { padding: 24, "&:last-child": { paddingBottom: 24 } } } },
    MuiChip: {
      styleOverrides: {
        root: { fontWeight: 500, borderRadius: 8 },
        sizeSmall: { height: 24, fontSize: 12 },
        outlined: { borderColor: brand.line, backgroundColor: "#fff" },
      },
      variants: [
        { props: { variant: "filled", color: "warning" }, style: { backgroundColor: "#FBF0DE", color: "#8F5E16" } },
        { props: { variant: "filled", color: "success" }, style: { backgroundColor: "#E7F3EC", color: "#2C6B48" } },
        { props: { variant: "filled", color: "info" }, style: { backgroundColor: "#E8F0F5", color: "#335B75" } },
        { props: { variant: "filled", color: "error" }, style: { backgroundColor: "#FBECEA", color: "#9E3E35" } },
        { props: { variant: "filled", color: "primary" }, style: { backgroundColor: brand.goldSoft, color: brand.goldDeep } },
        { props: { variant: "outlined", color: "primary" }, style: { borderColor: alpha(brand.gold, 0.5), color: brand.goldDark } },
        { props: { variant: "outlined", color: "error" }, style: { borderColor: alpha("#C2564B", 0.45) } },
        { props: { variant: "outlined", color: "warning" }, style: { borderColor: alpha("#C98A2B", 0.5), color: "#8F5E16" } },
        { props: { variant: "outlined", color: "success" }, style: { borderColor: alpha("#3F8F63", 0.45) } },
      ],
    },
    MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 12, backgroundColor: "#fff", transition: "box-shadow .15s ease",
          "& .MuiOutlinedInput-notchedOutline": { borderColor: brand.line },
          "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: alpha(brand.gold, 0.6) },
          "&.Mui-focused": { boxShadow: `0 0 0 4px ${alpha(brand.gold, 0.14)}` },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: brand.gold, borderWidth: 1 },
        },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { color: brand.muted } } },
    MuiTabs: {
      styleOverrides: {
        root: { minHeight: 44 },
        indicator: { height: 3, borderRadius: "3px 3px 0 0", background: `linear-gradient(90deg, ${brand.goldDark}, ${brand.gold})` },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: { textTransform: "none", fontWeight: 500, fontSize: 14.5, minHeight: 44, color: brand.muted, "&.Mui-selected": { color: brand.ink, fontWeight: 600 } },
      },
    },
    MuiLinearProgress: {
      styleOverrides: {
        root: { borderRadius: 99, backgroundColor: brand.cream },
        bar: { borderRadius: 99 },
      },
      variants: [
        { props: { color: "primary" }, style: { "& .MuiLinearProgress-bar": { background: `linear-gradient(90deg, ${brand.gold}, #DDB077)` } } },
        { props: { color: "error" }, style: { "& .MuiLinearProgress-bar": { background: "#D9796F" } } },
        { props: { color: "success" }, style: { "& .MuiLinearProgress-bar": { background: "#5FA77E" } } },
      ],
    },
    MuiAlert: {
      styleOverrides: {
        root: { borderRadius: 14, alignItems: "center", border: "1px solid transparent" },
        standardWarning: { backgroundColor: "#FDF5E8", borderColor: "#F3E0BD" },
        standardInfo: { backgroundColor: "#F1F6F9", borderColor: "#DCE8EF" },
        standardError: { backgroundColor: "#FDF2F1", borderColor: "#F3D5D1" },
        standardSuccess: { backgroundColor: "#EFF7F2", borderColor: "#D3E9DC" },
      },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 22, boxShadow: shadows.lg } } },
    MuiDialogTitle: { styleOverrides: { root: { fontFamily: heading, fontWeight: 600, fontSize: "1.2rem", paddingTop: 22 } } },
    MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: brand.ink, borderRadius: 8, fontSize: 12.5, padding: "6px 10px" } } },
    MuiAvatar: { styleOverrides: { root: { fontFamily: heading, fontWeight: 600 } } },
    MuiSkeleton: { styleOverrides: { rounded: { borderRadius: 12 } } },
    MuiToggleButton: { styleOverrides: { root: { borderRadius: 10 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: 12 } } },
    MuiDataGrid: {
      styleOverrides: {
        root: { border: 0, backgroundColor: "#fff", "--DataGrid-rowBorderColor": brand.line, fontSize: 14 },
        columnHeader: { backgroundColor: brand.goldMist },
        columnHeaderTitle: { fontWeight: 600, color: brand.body },
        row: { "&:hover": { backgroundColor: brand.goldMist } },
        cell: { "&:focus, &:focus-within": { outline: "none" } },
      },
    },
  },
});
