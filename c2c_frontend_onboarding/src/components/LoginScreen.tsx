"use client";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, ButtonBase, CircularProgress, Divider, Skeleton, Stack, Tab, Tabs, TextField, Typography } from "@mui/material";
import ChevronRight from "@mui/icons-material/ChevronRight";
import Key from "@mui/icons-material/KeyOutlined";
import MarkEmailRead from "@mui/icons-material/MarkEmailReadOutlined";
import { Logo } from "./Brand";
import { Skyline } from "./Skyline";
import { get, post } from "@/lib/api";
import { brand } from "@/theme";

type Persona = { employeeId: string };

/** Demo sign-in is by role. Each role is backed by one fictional employee from the API's persona list. */
const demoRoles = [
  { employeeId: "EMP-2010-0001", label: "HR", hint: "ดูภาพรวมและดูแลพนักงานใหม่ทุกคน" },
  { employeeId: "EMP-2017-0010", label: "ทีมผู้รับผิดชอบงาน", hint: "เตรียมอุปกรณ์และบัญชีให้พร้อมก่อนวันแรก" },
  { employeeId: "EMP-2019-0033", label: "หัวหน้างาน", hint: "เลือกบัดดี้ ดูแล และประเมินทดลองงาน" },
  { employeeId: "EMP-2021-0077", label: "บัดดี้", hint: "ช่วยดูแลน้องใหม่ในเดือนแรก" },
];

export default function LoginScreen({ initialTab = "staff" }: { initialTab?: "staff" | "newhire" }) {
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<"staff" | "newhire">(params.get("tab") === "newhire" ? "newhire" : initialTab);
  const [entering, setEntering] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "เข้าสู่ระบบด้วย SSO ไม่สำเร็จ หรือบัญชียังไม่อยู่ในรายชื่อพนักงาน" : null);
  const config = useQuery({ queryKey: ["auth-config"], queryFn: () => get<{ devLogin: boolean; sso: boolean }>("/auth/config") });
  const personas = useQuery({ queryKey: ["personas"], queryFn: () => get<Persona[]>("/auth/dev-personas"), enabled: !!config.data?.devLogin });

  const devLogin = async (employeeId: string) => {
    setEntering(employeeId); setError(null);
    try {
      await post("/auth/dev-login", { employeeId });
      await qc.invalidateQueries();
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/");
    } catch (e) { setError(e instanceof Error ? e.message : "เข้าสู่ระบบไม่สำเร็จ"); setEntering(null); }
  };
  const requestLink = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError(null);
    try { const r = await post<{ message: string }>("/auth/magic-link", { email }); setSent(r.message); }
    catch (err) { setError(err instanceof Error ? err.message : "ส่งไม่สำเร็จ"); }
    finally { setBusy(false); }
  };

  const roles = demoRoles.filter(r => personas.data?.some(p => p.employeeId === r.employeeId));
  const loading = config.isLoading || personas.isLoading;
  const failed = config.isError || personas.isError;

  return (
    <Box sx={{ minHeight: "100vh", position: "relative", display: "flex", alignItems: "center", py: 4, bgcolor: "#1C2546", overflow: "hidden" }}>
      <Box sx={{ position: "absolute", inset: 0, left: { md: "30%" } }}><Skyline /></Box>
      <Box sx={{ position: "absolute", inset: 0, width: { md: "30%" }, display: { xs: "none", md: "block" }, background: "linear-gradient(180deg, #ABA9B6 0%, #8E8C9C 100%)" }} />

      <Box sx={{ position: "relative", zIndex: 1, width: "100%", px: { xs: 2, md: 0 }, ml: { xs: "auto", md: "clamp(40px, 9vw, 160px)" }, mr: { xs: "auto", md: 0 }, maxWidth: { xs: 440, md: 400 } }}>
        <Box sx={{ bgcolor: "#fff", borderRadius: 4, p: { xs: 3, sm: 4 }, boxShadow: "0 24px 60px rgba(10,12,30,.35)" }}>
          <Box sx={{ textAlign: "center" }}>
            <Logo size={30} tagline={false} />
            <Typography variant="h5" sx={{ mt: 3, fontWeight: 500 }}>ยินดีต้อนรับ</Typography>
            <Typography variant="body2" color="text.secondary">{tab === "staff" ? "เลือกบทบาทเพื่อเข้าสู่ระบบ" : "เข้าสู่ระบบด้วยอีเมลของคุณ"}</Typography>
          </Box>

          <Tabs value={tab} onChange={(_, v) => { setTab(v); setError(null); }} variant="fullWidth" sx={{ mt: 3, mb: 3, minHeight: 40, bgcolor: brand.cream, borderRadius: 3, p: .5, "& .MuiTabs-indicator": { display: "none" },
            "& .MuiTab-root": { minHeight: 36, borderRadius: 2, fontSize: 13.5 }, "& .Mui-selected": { bgcolor: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,.08)" } }}>
            <Tab value="staff" label="พนักงานศุภาลัย" />
            <Tab value="newhire" label="พนักงานใหม่" />
          </Tabs>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

          {tab === "staff" && (
            <Stack spacing={2}>
              {loading && <Stack spacing={1.5} role="status" aria-label="กำลังโหลด">{demoRoles.map(r => <Skeleton key={r.employeeId} variant="rounded" height={74} />)}</Stack>}
              {failed && !loading && (
                <Alert severity="error" action={<Button size="small" color="inherit" onClick={() => { config.refetch(); if (config.data?.devLogin) personas.refetch(); }}>ลองใหม่</Button>}>
                  เชื่อมต่อระบบไม่ได้ กรุณาลองอีกครั้ง
                </Alert>
              )}
              {config.data?.sso && <Button variant="contained" size="large" fullWidth startIcon={<Key />} href="/api/auth/sso/login">เข้าสู่ระบบด้วย Supalai SSO</Button>}
              {personas.data && (
                <>
                  {config.data?.sso && <Divider sx={{ fontSize: 12, color: "text.secondary" }}>หรือทดลองด้วยบทบาทเดโม</Divider>}
                  <Stack spacing={1.5}>
                    {roles.map(r => (
                      <ButtonBase key={r.employeeId} onClick={() => devLogin(r.employeeId)} disabled={!!entering}
                        sx={{ width: "100%", px: 2, py: 1.5, gap: 1.5, justifyContent: "space-between", textAlign: "left", borderRadius: 3, border: `1px solid ${brand.line}`, transition: ".15s",
                          "&:hover, &:focus-visible": { borderColor: brand.gold, bgcolor: brand.goldMist }, "&.Mui-disabled": { opacity: entering === r.employeeId ? 1 : .5 } }}>
                        <Box>
                          <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{r.label}</Typography>
                          <Typography variant="body2" color="text.secondary">{r.hint}</Typography>
                        </Box>
                        {entering === r.employeeId ? <CircularProgress size={20} /> : <ChevronRight sx={{ color: brand.gold }} />}
                      </ButtonBase>
                    ))}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ textAlign: "center" }}>ข้อมูลทั้งหมดเป็นข้อมูลสมมติ · โหมดเดโมปิดอัตโนมัติใน Production</Typography>
                </>
              )}
              {config.data && !config.data.devLogin && !config.data.sso && <Alert severity="info">ยังไม่ได้ตั้งค่าการเข้าสู่ระบบ กรุณาติดต่อผู้ดูแลระบบ</Alert>}
            </Stack>
          )}

          {tab === "newhire" && (sent ? (
            <Stack spacing={1.5} sx={{ alignItems: "center", textAlign: "center", py: 1 }}>
              <MarkEmailRead sx={{ fontSize: 48, color: "primary.main" }} />
              <Typography sx={{ fontWeight: 500 }}>ตรวจสอบอีเมลของคุณ</Typography>
              <Typography variant="body2" color="text.secondary">{sent}</Typography>
              <Button onClick={() => setSent(null)}>ขอลิงก์อีกครั้ง</Button>
            </Stack>
          ) : (
            <form onSubmit={requestLink}>
              <Stack spacing={2}>
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 500, mb: .75, color: "text.primary" }}>อีเมล</Typography>
                  <TextField type="email" placeholder="name@example.com" value={email} onChange={e => setEmail(e.target.value)} required size="medium" autoComplete="email" />
                  <Typography variant="caption" color="text.secondary">อีเมลที่ให้ไว้กับฝ่ายบุคคล — เราจะส่งลิงก์เข้าสู่ระบบให้ ไม่ต้องใช้รหัสผ่าน</Typography>
                </Box>
                <Button type="submit" variant="contained" size="large" fullWidth disabled={busy || !email}>ส่งลิงก์เข้าสู่ระบบ</Button>
              </Stack>
            </form>
          ))}
        </Box>
        <Typography variant="caption" sx={{ display: "block", textAlign: "center", mt: 2, color: { xs: "rgba(255,255,255,.75)", md: "rgba(255,255,255,.9)" } }}>
          บริษัท ศุภาลัย จำกัด (มหาชน) · ระบบเตรียมความพร้อมพนักงานใหม่
        </Typography>
      </Box>

      <Box sx={{ position: "absolute", right: { md: 64 }, bottom: 64, display: { xs: "none", md: "block" }, color: "#fff", maxWidth: 420, zIndex: 1, textShadow: "0 2px 12px rgba(0,0,0,.35)" }}>
        <Typography variant="overline" sx={{ opacity: .85 }}>C2C ONBOARDING</Typography>
        <Typography sx={{ fontSize: 34, fontWeight: 500, lineHeight: 1.3, color: "#fff" }}>ทุกฝ่ายพร้อม<br />ก่อนน้องใหม่มาถึง</Typography>
      </Box>
    </Box>
  );
}
