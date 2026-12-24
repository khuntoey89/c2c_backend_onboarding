import { Box, Typography } from "@mui/material";

/** SUPALAI wordmark: gold serif capitals with a taller first letter, as on the company's own screens (text only, no logo file). */
export function Logo({ size = 28, light = false, tagline = true }: { size?: number; light?: boolean; tagline?: boolean; withText?: boolean }) {
  const color = light ? "#fff" : "#B98A45";
  return (
    <Box sx={{ display: "inline-flex", flexDirection: "column", lineHeight: 1 }}>
      <Typography component="span" sx={{ fontFamily: "var(--font-serif), serif", fontWeight: 600, color, fontSize: size, letterSpacing: "0.04em", lineHeight: 1 }}>
        <Box component="span" sx={{ fontSize: "1.18em" }}>S</Box>UPALAI
      </Typography>
      {tagline && <Typography component="span" sx={{ mt: .5, fontSize: Math.max(10, size * 0.36), letterSpacing: "0.32em", color: light ? "rgba(255,255,255,.8)" : "text.secondary", fontWeight: 400 }}>ONBOARDING</Typography>}
    </Box>
  );
}
