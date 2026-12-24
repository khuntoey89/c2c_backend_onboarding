"use client";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { Box, Button, Card, CardContent, Chip, LinearProgress, Stack, Typography } from "@mui/material";
import Check from "@mui/icons-material/CheckCircle";
import Pending from "@mui/icons-material/HourglassEmptyRounded";
import { useHome } from "@/components/portal";
import { ErrorState, LoadingState, EmptyState } from "@/components/States";
import { TaskItem } from "@/components/TaskItem";
import { groupLabel, groupOrder, roleLabel, thDayMonth } from "@/lib/format";
import { brand } from "@/theme";

const linkFor = (a: string) => a === "PROFILE_FORM" ? "/portal/profile" : a === "ORIENTATION" ? "/portal/learn" : a === "SURVEY_WEEK1" ? "/portal/survey?kind=WEEK1" : a === "SURVEY_DAY30" ? "/portal/survey?kind=DAY30" : null;

export default function ChecklistPage() {
  const q = useHome();
  const qc = useQueryClient();
  if (q.isLoading) return <LoadingState rows={5} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const h = q.data;
  const mine = h.myTasks.filter(t => t.status !== "CANCELLED");
  const done = mine.filter(t => t.status === "DONE" || t.status === "SKIPPED").length;
  const invalidate = () => qc.invalidateQueries({ queryKey: ["newhire-home"] });

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">เช็กลิสต์ของฉัน</Typography>
        <Typography color="text.secondary">สิ่งที่คุณต้องทำ และสิ่งที่ทีมกำลังเตรียมให้คุณ</Typography>
      </Box>
      <Card><CardContent>
        <Stack direction="row" sx={{ justifyContent: "space-between" }}><Typography sx={{ fontWeight: 600 }}>งานของคุณ</Typography><Typography sx={{ fontWeight: 600 }}>{done}/{mine.length}</Typography></Stack>
        <LinearProgress variant="determinate" value={mine.length ? (done / mine.length) * 100 : 0} sx={{ height: 8, mt: 1.5 }} />
      </CardContent></Card>

      {mine.length === 0 ? <EmptyState title="ยังไม่มีงานของคุณ" /> : groupOrder.map(g => {
        const list = mine.filter(t => t.group === g);
        if (!list.length) return null;
        return (
          <Box key={g}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1.5 }}>{groupLabel[g]}</Typography>
            <Stack spacing={1.5}>
              {list.map(t => {
                const href = linkFor(t.actionType);
                return <TaskItem key={t.id} task={{ ...t, canEdit: t.canEdit && !href }} invalidate={invalidate}
                  extra={href && t.status !== "DONE" ? <Button component={Link} href={href} variant="contained" size="small" sx={{ mt: 1 }}>ไปทำเลย</Button> : undefined} />;
              })}
            </Stack>
          </Box>
        );
      })}

      <Card><CardContent>
        <Typography variant="h6">ทีมเตรียมให้คุณ</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>ดูได้อย่างเดียว — อัปเดตทันทีเมื่อแต่ละฝ่ายทำเสร็จ</Typography>
        <Stack spacing={1}>
          {h.preparedForYou.map(p => (
            <Stack key={p.taskId} direction="row" spacing={1.5} sx={{ alignItems: "center", py: 1, borderBottom: `1px dashed ${brand.line}` }}>
              {p.status === "DONE" ? <Check color="success" /> : <Pending sx={{ color: brand.line }} />}
              <Typography variant="body2" sx={{ flex: 1 }}>{p.title}</Typography>
              <Chip size="small" variant="outlined" label={roleLabel[p.team]} />
              <Typography variant="caption" color="text.secondary" sx={{ width: 60, textAlign: "right" }}>{p.status === "DONE" && p.completedAt ? thDayMonth(p.completedAt) : thDayMonth(p.dueDate)}</Typography>
            </Stack>
          ))}
        </Stack>
      </CardContent></Card>
    </Stack>
  );
}
