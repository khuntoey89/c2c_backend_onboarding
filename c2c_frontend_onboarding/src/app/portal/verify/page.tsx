"use client";
import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Box, Button, CircularProgress, Paper, Typography } from "@mui/material";
import LinkOff from "@mui/icons-material/LinkOff";
import { Logo } from "@/components/Brand";
import { post } from "@/lib/api";

function Verify() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return; // the token is single-use: never send it twice (React strict mode)
    once.current = true;
    const token = params.get("token");
    // Remove the token from the address bar / history right away.
    window.history.replaceState(null, "", "/portal/verify");
    if (!token) { setError("ไม่พบลิงก์เข้าสู่ระบบ"); return; }
    post("/auth/magic-link/verify", { token })
      .then(async () => { await qc.invalidateQueries(); router.replace("/portal"); })
      .catch(e => setError(e.message));
  }, [params, router, qc]);

  return (
    <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 2 }}>
      <Paper sx={{ p: 4, maxWidth: 420, width: "100%", textAlign: "center" }}>
        <Box sx={{ display: "flex", justifyContent: "center", mb: 3 }}><Logo /></Box>
        {error ? (
          <>
            <LinkOff sx={{ fontSize: 48, color: "primary.main" }} />
            <Typography variant="h6" sx={{ mt: 1 }}>{error}</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>ลิงก์ใช้ได้ครั้งเดียวภายใน 15 นาที</Typography>
            <Button variant="contained" component={Link} href="/portal/login" sx={{ mt: 3 }}>ขอลิงก์ใหม่</Button>
          </>
        ) : (
          <><CircularProgress /><Typography sx={{ mt: 2 }}>กำลังเข้าสู่ระบบ...</Typography></>
        )}
      </Paper>
    </Box>
  );
}

export default function VerifyPage() {
  return <Suspense fallback={null}><Verify /></Suspense>;
}
