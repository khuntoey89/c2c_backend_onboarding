"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Box, Button, Card, CardActionArea, CardContent, Chip, Dialog, DialogActions, DialogContent, DialogTitle, LinearProgress, Stack, Typography } from "@mui/material";
import Check from "@mui/icons-material/CheckCircle";
import Play from "@mui/icons-material/PlayCircleOutline";
import { get, post } from "@/lib/api";
import type { OrientationModule } from "@/lib/types";
import { ErrorState, LoadingState, EmptyState } from "@/components/States";
import { useToast } from "@/components/Toast";

/** Tiny, safe markdown: headings and bullet lists only (content is HR-authored; rendered as text nodes, never HTML). */
function Md({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = () => { if (list.length) { blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{l}</li>)}</ul>); list = []; } };
  text.split("\n").forEach(line => {
    if (line.startsWith("### ")) { flush(); blocks.push(<h3 key={blocks.length}>{line.slice(4)}</h3>); }
    else if (line.startsWith("- ")) list.push(line.slice(2));
    else if (line.trim()) { flush(); blocks.push(<p key={blocks.length}>{line}</p>); }
  });
  flush();
  return <div className="md">{blocks}</div>;
}

export default function LearnPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState<OrientationModule | null>(null);
  const q = useQuery({ queryKey: ["orientation"], queryFn: () => get<OrientationModule[]>("/newhire/me/orientation") });
  const done = useMutation({
    mutationFn: (id: string) => post(`/newhire/me/orientation/${id}/complete`),
    onSuccess: () => { toast("เรียนจบบทนี้แล้ว ✓"); setOpen(null); qc.invalidateQueries({ queryKey: ["orientation"] }); qc.invalidateQueries({ queryKey: ["newhire-home"] }); },
    onError: e => toast(e.message, "error"),
  });
  if (q.isLoading) return <LoadingState rows={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const mods = q.data ?? [];
  const finished = mods.filter(m => m.completed).length;

  return (
    <Stack spacing={3}>
      <Box><Typography variant="h5">ปฐมนิเทศแบบสั้น</Typography><Typography color="text.secondary">ข้อมูลเยอะไม่ต้องจำทีเดียว — แบ่งเป็นบทละไม่เกิน 10 นาที</Typography></Box>
      {mods.length > 0 && (
        <Card><CardContent>
          <Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography sx={{ fontWeight: 600 }}>ความคืบหน้า</Typography><Typography sx={{ fontWeight: 600 }}>{finished}/{mods.length} บท</Typography></Stack>
          <LinearProgress variant="determinate" value={(finished / mods.length) * 100} sx={{ height: 8, mt: 1.5 }} />
        </CardContent></Card>
      )}
      {mods.length === 0 && <EmptyState title="ยังไม่มีบทเรียน" />}
      {mods.map((m, i) => (
        <Card key={m.id}><CardActionArea onClick={() => setOpen(m)} sx={{ p: 3, display: "flex", gap: 2, justifyContent: "flex-start" }}>
          {m.completed ? <Check color="success" sx={{ fontSize: 36 }} /> : <Play color="primary" sx={{ fontSize: 36 }} />}
          <Box sx={{ flex: 1 }}>
            <Typography sx={{ fontWeight: 600 }}>บทที่ {i + 1}: {m.title}</Typography>
            <Typography variant="body2" color="text.secondary">{m.summary}</Typography>
          </Box>
          <Chip size="small" label={`${m.durationMinutes} นาที`} />
        </CardActionArea></Card>
      ))}
      <Dialog open={!!open} onClose={() => setOpen(null)} fullWidth maxWidth="sm">
        {open && <>
          <DialogTitle>{open.title}</DialogTitle>
          <DialogContent><Md text={open.contentMarkdown} /></DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(null)}>ปิด</Button>
            {!open.completed && <Button variant="contained" onClick={() => done.mutate(open.id)} disabled={done.isPending}>เข้าใจแล้ว</Button>}
          </DialogActions>
        </>}
      </Dialog>
    </Stack>
  );
}
