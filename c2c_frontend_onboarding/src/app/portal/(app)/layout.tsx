"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Badge, Box, BottomNavigation, BottomNavigationAction, Button, IconButton, Paper, Stack, Tooltip } from "@mui/material";
import Home from "@mui/icons-material/HomeOutlined";
import Person from "@mui/icons-material/PersonOutline";
import Checklist from "@mui/icons-material/ChecklistRtl";
import School from "@mui/icons-material/SchoolOutlined";
import Logout from "@mui/icons-material/LogoutOutlined";
import Bell from "@mui/icons-material/NotificationsNoneOutlined";
import { Logo } from "@/components/Brand";
import { LoadingState } from "@/components/States";
import { useHome } from "@/components/portal";
import { useMe } from "@/lib/auth";
import { post } from "@/lib/api";
import { brand } from "@/theme";

const nav = [
  { href: "/portal", label: "หน้าแรก", icon: <Home /> },
  { href: "/portal/checklist", label: "เช็กลิสต์", icon: <Checklist /> },
  { href: "/portal/profile", label: "ข้อมูลของฉัน", icon: <Person /> },
  { href: "/portal/learn", label: "เรียนรู้", icon: <School /> },
];

function BellButton() {
  const { data } = useHome();
  const today = new Date().toISOString().slice(0, 10);
  const due = (data?.myTasks ?? []).filter(t => (t.status === "TODO" || t.status === "IN_PROGRESS") && t.dueDate <= today).length + (data?.pendingSurveys.length ?? 0);
  return (
    <Tooltip title={due ? `มี ${due} รายการรอคุณ` : "ไม่มีรายการใหม่"}>
      <IconButton component={Link} href="/portal/checklist" aria-label="การแจ้งเตือน">
        <Badge badgeContent={due} color="error"><Bell /></Badge>
      </IconButton>
    </Tooltip>
  );
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading } = useMe();
  const router = useRouter();
  const path = usePathname();
  const qc = useQueryClient();
  useEffect(() => {
    if (isLoading) return;
    if (!me) router.replace("/portal/login");
    else if (me.kind !== "newhire") router.replace("/");
  }, [me, isLoading, router]);

  if (isLoading || !me || me.kind !== "newhire") return <Box sx={{ p: 3 }}><LoadingState /></Box>;
  const active = [...nav].reverse().find(n => path === n.href || path.startsWith(n.href + "/"))?.href ?? "/portal";
  const logout = async () => { await post("/auth/logout").catch(() => {}); qc.clear(); router.replace("/portal/login"); };

  return (
    <Box sx={{ minHeight: "100vh", pb: { xs: 10, md: 6 } }}>
      <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 10, bgcolor: "rgba(247,238,226,.92)", backdropFilter: "blur(10px)", boxShadow: "0 1px 0 rgba(185,138,69,.15)" }}>
        <Box sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, md: 4 }, height: { xs: 60, md: 72 }, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <Link href="/portal"><Logo size={26} tagline={false} /></Link>
          <Stack direction="row" spacing={{ xs: 0, md: 1 }} sx={{ alignItems: "center" }}>
            <Stack direction="row" spacing={.5} sx={{ display: { xs: "none", md: "flex" }, mr: 1 }}>
              {nav.map(n => (
                <Button key={n.href} component={Link} href={n.href}
                  sx={{ color: active === n.href ? brand.goldDark : "text.secondary", fontWeight: active === n.href ? 500 : 400, fontSize: 15, px: 2,
                    position: "relative", "&:after": active === n.href ? { content: '""', position: "absolute", left: 16, right: 16, bottom: 2, height: 2, borderRadius: 2, bgcolor: brand.gold } : {} }}>
                  {n.label}
                </Button>
              ))}
            </Stack>
            <BellButton />
            <Tooltip title="ออกจากระบบ"><IconButton onClick={logout} aria-label="ออกจากระบบ"><Logout fontSize="small" /></IconButton></Tooltip>
          </Stack>
        </Box>
      </Box>
      <Box component="main" sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, md: 4 }, pt: { xs: 2, md: 4 } }}>{children}</Box>
      <Paper component="nav" elevation={8} sx={{ display: { md: "none" }, position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 20, borderRadius: 0, borderTop: `1px solid ${brand.line}` }}>
        <BottomNavigation showLabels value={active} sx={{ "& .Mui-selected": { color: brand.goldDark } }}>
          {nav.map(n => <BottomNavigationAction key={n.href} value={n.href} label={n.label} icon={n.icon} component={Link} href={n.href} />)}
        </BottomNavigation>
      </Paper>
    </Box>
  );
}
