"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Avatar, Box, Button, Card, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from "@mui/material";
import Delete from "@mui/icons-material/PersonRemoveOutlined";
import Add from "@mui/icons-material/PersonAddAlt";
import { del, get, post } from "@/lib/api";
import type { DirectoryEntry, Team, TeamMember } from "@/lib/types";
import { roleColor, roleLabel } from "@/lib/format";
import { ErrorState, LoadingState, PageHeader } from "@/components/States";
import { PersonPicker } from "@/components/PersonPicker";
import { useToast } from "@/components/Toast";

const teams: { team: Team; hint: string }[] = [
  { team: "HR", hint: "ดูแลภาพรวม เอกสาร สัญญา" },
  { team: "IT", hint: "Notebook อีเมล บัญชีระบบ" },
  { team: "GA", hint: "บัตรพนักงาน โต๊ะ ที่จอดรถ" },
  { team: "FINANCE", hint: "บัญชีเงินเดือน ประกันสังคม" },
  { team: "SAFETY", hint: "อบรม จป. PPE ด่านไซต์" },
  { team: "TRAINING", hint: "ปฐมนิเทศ หลักสูตรภาคบังคับ" },
];

export default function TeamPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ["team-members"], queryFn: () => get<TeamMember[]>("/team-members") });
  const [adding, setAdding] = useState<Team | null>(null);
  const [person, setPerson] = useState<DirectoryEntry | null>(null);
  const add = useMutation({
    mutationFn: () => post("/team-members", { employeeId: person!.employeeId, email: person!.email, displayName: person!.displayName, team: adding }),
    onSuccess: () => { toast("เพิ่มสมาชิกแล้ว"); setAdding(null); setPerson(null); qc.invalidateQueries({ queryKey: ["team-members"] }); },
    onError: e => toast(e.message, "error"),
  });
  const remove = useMutation({
    mutationFn: (id: string) => del(`/team-members/${id}`),
    onSuccess: () => { toast("นำออกจากทีมแล้ว"); qc.invalidateQueries({ queryKey: ["team-members"] }); },
    onError: e => toast(e.message, "error"),
  });

  return (
    <>
      <PageHeader title="สมาชิกทีม" subtitle="งานของแต่ละฝ่ายจะส่งให้สมาชิกที่มีงานค้างน้อยที่สุดโดยอัตโนมัติ" />
      {q.isLoading ? <LoadingState /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Grid container spacing={3}>
          {teams.map(({ team, hint }) => {
            const members = q.data!.filter(m => m.team === team && m.isActive);
            return (
              <Grid key={team} size={{ xs: 12, md: 6, lg: 4 }}>
                <Card sx={{ height: "100%", borderTop: 4, borderTopColor: roleColor[team] }}><CardContent>
                  <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center" }}>
                    <Box><Typography variant="h6">{roleLabel[team]}</Typography><Typography variant="body2" color="text.secondary">{hint}</Typography></Box>
                    <Tooltip title="เพิ่มสมาชิก"><IconButton onClick={() => setAdding(team)}><Add /></IconButton></Tooltip>
                  </Stack>
                  <Stack spacing={2} sx={{ mt: 3 }}>
                    {members.length === 0 && <Chip color="warning" label="ยังไม่มีสมาชิก — งานจะส่งให้ HR แทน" />}
                    {members.map(m => (
                      <Stack key={m.id} direction="row" spacing={1.5} sx={{ alignItems: "center" }}>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: `${roleColor[team]}22`, color: roleColor[team], fontSize: 14 }}>{m.displayName[0]}</Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{m.displayName}</Typography>
                          <Typography variant="caption" color="text.secondary">{m.employeeId} · งานค้าง {m.openTasks}</Typography>
                        </Box>
                        <IconButton size="small" onClick={() => remove.mutate(m.id)} aria-label="นำออก"><Delete fontSize="small" /></IconButton>
                      </Stack>
                    ))}
                  </Stack>
                </CardContent></Card>
              </Grid>
            );
          })}
        </Grid>
      )}
      <Dialog open={!!adding} onClose={() => setAdding(null)} fullWidth maxWidth="sm">
        <DialogTitle>เพิ่มสมาชิกทีม {adding ? roleLabel[adding] : ""}</DialogTitle>
        <DialogContent><Box sx={{ pt: 1 }}>
          <PersonPicker label="ค้นหาพนักงาน" value={person} onChange={setPerson} />
          <TextField select label="ทีม" value={adding ?? ""} onChange={e => setAdding(e.target.value as Team)} sx={{ mt: 2 }}>
            {teams.map(t => <MenuItem key={t.team} value={t.team}>{roleLabel[t.team]}</MenuItem>)}
          </TextField>
        </Box></DialogContent>
        <DialogActions><Button onClick={() => setAdding(null)}>ยกเลิก</Button><Button variant="contained" disabled={!person || add.isPending} onClick={() => add.mutate()}>เพิ่ม</Button></DialogActions>
      </Dialog>
    </>
  );
}
