"use client";
import { useId, useState } from "react";
import { Box, Button, ButtonBase, Card, CardContent, Collapse, Paper, Skeleton, Stack, Typography } from "@mui/material";
import ExpandMore from "@mui/icons-material/ExpandMore";
import LockOutlined from "@mui/icons-material/LockOutlined";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import Inbox from "@mui/icons-material/InboxOutlined";
import { ApiError } from "@/lib/api";

export function LoadingState({ rows = 4, height = 64 }: { rows?: number; height?: number }) {
  return <Stack spacing={1.5}>{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} variant="rounded" height={height} />)}</Stack>;
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ p: 5, textAlign: "center", bgcolor: "rgba(255,255,255,.6)", borderStyle: "dashed", borderRadius: 4 }}>
      <Inbox sx={{ fontSize: 44, color: "primary.light" }} />
      <Typography variant="h6" sx={{ mt: 1 }}>{title}</Typography>
      {hint && <Typography color="text.secondary" sx={{ mt: .5 }}>{hint}</Typography>}
      {action && <Box sx={{ mt: 2 }}>{action}</Box>}
    </Paper>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (error instanceof ApiError && (error.status === 403 || error.status === 404)) return <Forbidden status={error.status} message={error.message} />;
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
      <ErrorOutline color="error" sx={{ fontSize: 40 }} />
      <Typography variant="h6" sx={{ mt: 1 }}>โหลดข้อมูลไม่สำเร็จ</Typography>
      <Typography color="text.secondary">{error instanceof Error ? error.message : "เกิดข้อผิดพลาด"}</Typography>
      {onRetry && <Button variant="contained" sx={{ mt: 2 }} onClick={onRetry}>ลองใหม่</Button>}
    </Paper>
  );
}

export function Forbidden({ status = 403, message }: { status?: number; message?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 5, textAlign: "center" }}>
      <LockOutlined sx={{ fontSize: 44, color: "primary.main" }} />
      <Typography variant="h6" sx={{ mt: 1 }}>{status === 404 ? "ไม่พบข้อมูล หรือคุณไม่มีสิทธิ์เข้าถึง" : "คุณไม่มีสิทธิ์เข้าถึงหน้านี้"}</Typography>
      <Typography color="text.secondary">{message && status !== 404 ? message : "หากคิดว่าเป็นข้อผิดพลาด กรุณาติดต่อฝ่ายทรัพยากรบุคคล"}</Typography>
    </Paper>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: { xs: "flex-start", sm: "flex-end" }, justifyContent: "space-between", gap: 2, mb: 4, flexDirection: { xs: "column", sm: "row" } }}>
      <Box>
        <Typography variant="h4" sx={{ color: "text.primary" }}>{title}</Typography>
        {subtitle && <Typography color="text.secondary" sx={{ mt: .5 }}>{subtitle}</Typography>}
      </Box>
      {actions && <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>{actions}</Stack>}
    </Box>
  );
}

/** A titled card: heading, one short hint, optional action, then the content. */
export function Section({ title, hint, action, children }: { title: React.ReactNode; hint?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Card><CardContent>
      <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "flex-start", gap: 2, mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h6" sx={{ color: "text.primary" }}>{title}</Typography>
          {hint && <Typography variant="body2" color="text.secondary">{hint}</Typography>}
        </Box>
        {action && <Box sx={{ flexShrink: 0 }}>{action}</Box>}
      </Stack>
      {children}
    </CardContent></Card>
  );
}

/** Secondary content, folded until someone asks for it. */
export function MoreSection({ title, hint, defaultOpen = false, children }: { title: React.ReactNode; hint?: React.ReactNode; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <Card>
      <ButtonBase onClick={() => setOpen(o => !o)} aria-expanded={open} aria-controls={id}
        sx={{ width: "100%", px: 3, py: 2, display: "flex", justifyContent: "space-between", textAlign: "left", gap: 2, "&:focus-visible": { bgcolor: "action.focus" } }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{title}</Typography>
          {hint && <Typography variant="body2" color="text.secondary">{hint}</Typography>}
        </Box>
        <ExpandMore sx={{ color: "text.secondary", transform: open ? "rotate(180deg)" : "none", transition: ".2s" }} />
      </ButtonBase>
      <Collapse in={open} id={id} unmountOnExit><Box sx={{ px: 3, pt: 1, pb: 3 }}>{children}</Box></Collapse>
    </Card>
  );
}
