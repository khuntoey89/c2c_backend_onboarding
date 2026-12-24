"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AppBar, Avatar, Box, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Tooltip, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import Dashboard from "@mui/icons-material/SpaceDashboardOutlined";
import People from "@mui/icons-material/BadgeOutlined";
import Checklist from "@mui/icons-material/ChecklistRtl";
import Template from "@mui/icons-material/AccountTreeOutlined";
import Groups from "@mui/icons-material/GroupsOutlined";
import Hub from "@mui/icons-material/HubOutlined";
import Logout from "@mui/icons-material/LogoutOutlined";
import Menu from "@mui/icons-material/Menu";
import Person from "@mui/icons-material/PersonOutline";
import { Logo } from "./Brand";
import { LoadingState } from "./States";
import { useMe, isHr } from "@/lib/auth";
import { post } from "@/lib/api";
import { myRoleLabel } from "@/lib/format";
import { brand } from "@/theme";

const W = 264;

export default function StaffShell({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading } = useMe();
  const router = useRouter();
  const path = usePathname();
  const qc = useQueryClient();
  const mobile = useMediaQuery(useTheme().breakpoints.down("md"));
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isLoading) return;
    if (!me) router.replace(`/login?next=${encodeURIComponent(path)}`);
    else if (me.kind === "newhire") router.replace("/portal");
  }, [me, isLoading, path, router]);

  if (isLoading || !me || me.kind !== "staff") return <Box sx={{ p: 4 }}><LoadingState /></Box>;

  const hr = isHr(me);
  const nav = [
    { href: "/dashboard", label: "ภาพรวม", icon: <Dashboard />, group: "งานประจำ", show: hr },
    { href: "/cases", label: "พนักงานใหม่", icon: <People />, group: "งานประจำ", show: hr || me.roles.includes("SUPERVISOR") || me.roles.includes("BUDDY") },
    { href: "/my-tasks", label: "งานของฉัน", icon: <Checklist />, group: "งานประจำ", show: true },
    { href: "/templates", label: "แม่แบบงาน", icon: <Template />, group: "ตั้งค่า", show: hr },
    { href: "/team", label: "สมาชิกทีม", icon: <Groups />, group: "ตั้งค่า", show: hr },
    { href: "/simulator", label: "จำลอง Manpower", icon: <Hub />, group: "เครื่องมือเดโม", show: hr },
  ].filter(n => n.show);

  const logout = async () => {
    await post("/auth/logout").catch(() => {});
    qc.clear();
    router.replace("/login");
  };

  const drawer = (
    <Box sx={{ height: "100%", display: "flex", flexDirection: "column", bgcolor: "rgba(255,255,255,.86)", backdropFilter: "blur(12px)" }}>
      <Box sx={{ px: 3, pt: 3, pb: 2.5 }}><Logo /></Box>
      <Box component="nav" sx={{ flex: 1, overflowY: "auto" }}>
      {[...new Set(nav.map(n => n.group))].map(g => (
      <List key={g} sx={{ px: 2, pt: 0, pb: 2 }} subheader={<Typography variant="caption" component="div" sx={{ px: 1, pb: 1, color: "text.secondary", fontWeight: 500 }}>{g}</Typography>}>
        {nav.filter(n => n.group === g).map(n => {
          const active = path === n.href || path.startsWith(n.href + "/");
          return (
            <ListItemButton key={n.href} component={Link} href={n.href} selected={active} onClick={() => setOpen(false)}
              sx={{ mb: .5, py: 1.1, color: "text.secondary", "& .MuiListItemIcon-root": { color: "inherit" }, "&:hover": { bgcolor: brand.goldMist, color: brand.ink },
                "&.Mui-selected": { bgcolor: brand.goldSoft, color: brand.goldDeep, boxShadow: `inset 3px 0 0 ${brand.gold}`, "&:hover": { bgcolor: brand.goldSoft } } }}>
              <ListItemIcon sx={{ minWidth: 38, "& svg": { fontSize: 21 } }}>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} slotProps={{ primary: { fontWeight: active ? 600 : 500, fontSize: 14.5 } }} />
            </ListItemButton>
          );
        })}
      </List>
      ))}
      </Box>
      <Box sx={{ m: 2, p: 1.5, display: "flex", alignItems: "center", gap: 1.5, borderRadius: 3, bgcolor: brand.goldMist, border: `1px solid ${brand.line}` }}>
        <Avatar sx={{ bgcolor: brand.goldDark, width: 36, height: 36, fontSize: 15 }}><Person fontSize="small" /></Avatar>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="caption" color="text.secondary" component="div">เข้าใช้งานเป็น</Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>{myRoleLabel(me)}</Typography>
        </Box>
        <Tooltip title="ออกจากระบบ"><IconButton onClick={logout} size="small" aria-label="ออกจากระบบ"><Logout fontSize="small" /></IconButton></Tooltip>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      {mobile ? (
        <>
          <AppBar position="fixed" color="inherit" elevation={0} sx={{ borderBottom: `1px solid ${brand.line}` }}>
            <Toolbar><IconButton edge="start" onClick={() => setOpen(true)} aria-label="เปิดเมนู"><Menu /></IconButton><Box sx={{ ml: 1 }}><Logo size={30} /></Box></Toolbar>
          </AppBar>
          <Drawer open={open} onClose={() => setOpen(false)} slotProps={{ paper: { sx: { width: W } } }}>{drawer}</Drawer>
        </>
      ) : (
        <Drawer variant="permanent" slotProps={{ paper: { sx: { width: W, borderRight: `1px solid ${brand.line}`, bgcolor: "transparent" } } }} sx={{ width: W, flexShrink: 0 }}>{drawer}</Drawer>
      )}
      <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 2, md: 5 }, pb: 6, pt: { xs: 10, md: 4.5 }, maxWidth: 1440 }}>{children}</Box>
    </Box>
  );
}
