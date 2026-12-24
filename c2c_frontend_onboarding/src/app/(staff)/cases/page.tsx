"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Box, Button, Card, Chip, Collapse, InputAdornment, LinearProgress, MenuItem, Stack, TextField, Typography, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import FilterList from "@mui/icons-material/FilterListOutlined";
import { DataGrid, type GridColDef, type GridPaginationModel } from "@mui/x-data-grid";
import Search from "@mui/icons-material/Search";
import { get } from "@/lib/api";
import type { CaseListItem, CaseStatus, Paged } from "@/lib/types";
import { caseStatusLabel, thDate } from "@/lib/format";
import { CaseStatusChip, Day1Chip, SiteChip } from "@/components/Chips";
import { ErrorState, PageHeader } from "@/components/States";

/** Only what still needs attention; an empty cell means the case is on track. */
function Concerns({ c }: { c: CaseListItem }) {
  if (c.status === "CANCELLED" || c.status === "COMPLETED") return null;
  return (
    <Stack direction="row" spacing={.75} useFlexGap sx={{ flexWrap: "wrap" }}>
      {c.overdueTasks > 0 && <Chip size="small" color="error" label={`เลยกำหนด ${c.overdueTasks}`} />}
      {c.supervisorMissing && <Chip size="small" color="warning" label="ไม่พบหัวหน้า" />}
      {!c.day1Ready && <Day1Chip ready={false} />}
      {c.siteReady === false && <SiteChip ready={false} />}
    </Stack>
  );
}

export default function CasesPage() {
  const mobile = useMediaQuery(useTheme().breakpoints.down("md"));
  const [moreFilters, setMoreFilters] = useState(false);
  const router = useRouter();
  const [status, setStatus] = useState<CaseStatus | "">("");
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState<GridPaginationModel>({ page: 0, pageSize: 20 });

  const params = new URLSearchParams({ page: String(page.page + 1), pageSize: String(page.pageSize) });
  if (status) params.set("status", status);
  if (q.trim()) params.set("q", q.trim());
  if (from) params.set("startFrom", from);
  if (to) params.set("startTo", to);

  const query = useQuery({ queryKey: ["cases", params.toString()], queryFn: () => get<Paged<CaseListItem>>(`/cases?${params}`), placeholderData: keepPreviousData });

  const cols: GridColDef<CaseListItem>[] = [
    {
      field: "fullNameTh", headerName: "พนักงานใหม่", flex: 1.2, minWidth: 170, renderCell: p => (
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{p.row.fullNameTh}</Typography>
          <Typography variant="caption" color="text.secondary" component="div">{mobile ? p.row.positionName : p.row.employeeId}</Typography>
          {mobile && <Box sx={{ mt: 1 }}><Concerns c={p.row} /></Box>}
        </Box>
      ),
    },
    {
      field: "positionName", headerName: "ตำแหน่ง", flex: 1.2, minWidth: 150, renderCell: p => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2">{p.row.positionName}</Typography>
          <Typography variant="caption" color="text.secondary" component="div">{p.row.departmentName ?? p.row.departmentCode}</Typography>
        </Box>
      ),
    },
    {
      field: "startDate", headerName: "วันเริ่มงาน", width: 116, renderCell: p => (
        <Box>
          <Typography variant="body2">{thDate(p.row.startDate)}</Typography>
          <Typography variant="caption" component="div" color={p.row.daysToStart <= 2 && p.row.daysToStart >= 0 ? "error" : "text.secondary"}>{p.row.daysToStart > 0 ? `อีก ${p.row.daysToStart} วัน` : p.row.daysToStart === 0 ? "วันนี้" : `วันที่ ${-p.row.daysToStart + 1}`}</Typography>
        </Box>
      ),
    },
    { field: "status", headerName: "สถานะ", width: 140, renderCell: p => <CaseStatusChip status={p.row.status} /> },
    {
      field: "progressPercent", headerName: "คืบหน้า", width: 116, renderCell: p => (
        <Box sx={{ width: "100%" }}>
          <Typography variant="caption">{p.row.progressPercent}%</Typography>
          <LinearProgress variant="determinate" value={p.row.progressPercent} sx={{ height: 6 }} />
        </Box>
      ),
    },
    { field: "concerns", headerName: "สิ่งที่ต้องระวัง", flex: 1.1, minWidth: 170, sortable: false, renderCell: p => <Concerns c={p.row} /> },
  ];

  return (
    <>
      <PageHeader title="พนักงานใหม่" subtitle="กดที่รายชื่อเพื่อดูงานและข้อมูลของแต่ละคน" />
      <Box sx={{ mb: 3 }}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
          <TextField sx={{ flex: 1 }} placeholder="ค้นหาชื่อ รหัสพนักงาน หรือตำแหน่ง" value={q} onChange={e => { setQ(e.target.value); setPage(p => ({ ...p, page: 0 })); }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search /></InputAdornment> } }} />
          <TextField select label="สถานะ" value={status} onChange={e => { setStatus(e.target.value as CaseStatus | ""); setPage(p => ({ ...p, page: 0 })); }} sx={{ width: { md: 200 } }}>
            <MenuItem value="">ทั้งหมด</MenuItem>
            {(Object.keys(caseStatusLabel) as CaseStatus[]).map(s => <MenuItem key={s} value={s}>{caseStatusLabel[s]}</MenuItem>)}
          </TextField>
          <Button variant="outlined" startIcon={<FilterList />} onClick={() => setMoreFilters(v => !v)} aria-expanded={moreFilters}>ตัวกรองเพิ่มเติม{from || to ? " (1)" : ""}</Button>
        </Stack>
        <Collapse in={moreFilters}>
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2} sx={{ pt: 2, maxWidth: 480 }}>
            <TextField label="เริ่มงานตั้งแต่" type="date" value={from} onChange={e => { setFrom(e.target.value); setPage(p => ({ ...p, page: 0 })); }} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField label="ถึง" type="date" value={to} onChange={e => { setTo(e.target.value); setPage(p => ({ ...p, page: 0 })); }} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
        </Collapse>
      </Box>
      {query.error ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : (
        <Card sx={{ overflow: "hidden" }}>
          <DataGrid
            rows={query.data?.items ?? []} columns={cols} loading={query.isLoading || query.isFetching} rowCount={query.data?.total ?? 0}
            paginationMode="server" paginationModel={page} onPaginationModelChange={setPage} pageSizeOptions={[10, 20, 50]}
            getRowHeight={() => "auto"} disableRowSelectionOnClick onRowClick={p => router.push(`/cases/${p.id}`)}
            disableColumnMenu columnVisibilityModel={mobile ? { positionName: false, status: false, progressPercent: false, concerns: false } : {}}
            sx={{ "& .MuiDataGrid-row": { cursor: "pointer" }, "& .MuiDataGrid-cell": { display: "flex", alignItems: "center", py: 1.5, whiteSpace: "normal", lineHeight: 1.5 }, "& .MuiDataGrid-scrollbarFiller, & .MuiDataGrid-filler": { bgcolor: "#FBF5EC" }, minHeight: 320 }}
            localeText={{ noRowsLabel: "ยังไม่มีเคส — ลองจำลองการจ้างจากเมนู “จำลอง Manpower”", paginationRowsPerPage: "แถวต่อหน้า", paginationDisplayedRows: ({ from, to, count }) => `${from}–${to} จาก ${count}` }}
          />
        </Card>
      )}
    </>
  );
}
