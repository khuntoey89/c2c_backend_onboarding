"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Stack, Tab, Tabs, Typography } from "@mui/material";
import { get } from "@/lib/api";
import type { Bucket, MyTask } from "@/lib/types";
import { locationLabel, thDate } from "@/lib/format";
import { ErrorState, LoadingState, PageHeader, EmptyState } from "@/components/States";
import { TaskItem } from "@/components/TaskItem";
import { useMe, isHr } from "@/lib/auth";
import { brand } from "@/theme";

type View = "TODO" | "OVERDUE" | "NEXT" | "DONE";
const views: { key: View; label: string; has: (b: Bucket) => boolean; empty: string }[] = [
  { key: "TODO", label: "ต้องทำ", has: b => b !== "DONE", empty: "ไม่มีงานค้าง" },
  { key: "OVERDUE", label: "เลยกำหนด", has: b => b === "OVERDUE", empty: "ไม่มีงานเลยกำหนด" },
  { key: "NEXT", label: "7 วันข้างหน้า", has: b => b === "TODAY" || b === "NEXT_7_DAYS", empty: "ไม่มีงานครบกำหนดใน 7 วันข้างหน้า" },
  { key: "DONE", label: "เสร็จแล้ว", has: b => b === "DONE", empty: "ยังไม่มีงานที่เสร็จ" },
];

export default function MyTasksPage() {
  const qc = useQueryClient();
  const { data: me } = useMe();
  const [view, setView] = useState<View>("TODO");
  const q = useQuery({ queryKey: ["my-tasks"], queryFn: () => get<MyTask[]>("/tasks/mine?status=all"), refetchInterval: 60_000 });
  const current = views.find(v => v.key === view)!;
  // Soonest first; tasks still waiting on someone else go last because nothing can be done yet.
  const list = useMemo(() => (q.data ?? []).filter(t => current.has(t.bucket)).sort((a, b) =>
    view === "DONE" ? (b.task.completedAt ?? "").localeCompare(a.task.completedAt ?? "")
      : Number(a.task.isBlocked) - Number(b.task.isBlocked) || a.task.dueDate.localeCompare(b.task.dueDate)), [q.data, current, view]);
  const invalidate = () => { qc.invalidateQueries({ queryKey: ["my-tasks"] }); qc.invalidateQueries({ queryKey: ["case"] }); };

  return (
    <>
      <PageHeader title="งานของฉัน" subtitle="ติ๊กช่องหน้างานเมื่อทำเสร็จ หรือกดลูกศรเพื่อดูรายละเอียดและแนบไฟล์" />
      {q.isLoading ? <LoadingState rows={5} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Tabs value={view} onChange={(_, v) => setView(v)} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 3, borderBottom: `1px solid ${brand.line}` }}>
            {views.map(v => <Tab key={v.key} value={v.key} label={`${v.label} (${(q.data ?? []).filter(t => v.has(t.bucket)).length})`} />)}
          </Tabs>
          {list.length === 0 ? (
            <EmptyState title={current.empty} hint="เมื่อมีพนักงานใหม่ที่เกี่ยวข้องกับคุณ งานจะมาที่นี่และแจ้งทางอีเมล" />
          ) : (
            <Stack spacing={1.5}>
              {list.map(t => {
                const canOpen = isHr(me) || t.task.assigneeRole === "SUPERVISOR" || t.task.assigneeRole === "BUDDY";
                return (
                  <TaskItem key={t.task.id} task={t.task} invalidate={invalidate} hrTools={isHr(me)}
                    showCase={<Typography variant="body2" color="text.secondary">สำหรับ {t.caseName} · เริ่มงาน {thDate(t.startDate)}</Typography>}
                    extra={
                      <Stack spacing={1} sx={{ mt: 1, alignItems: "flex-start" }}>
                        <Typography variant="body2" color="text.secondary">{t.positionName} · {locationLabel[t.workLocationType]}</Typography>
                        {canOpen && <Button component={Link} href={`/cases/${t.task.caseId}`} size="small" variant="outlined">เปิดหน้าพนักงานใหม่</Button>}
                      </Stack>
                    } />
                );
              })}
            </Stack>
          )}
        </>
      )}
    </>
  );
}
