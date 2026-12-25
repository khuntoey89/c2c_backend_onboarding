'use client';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, Link as MuiLink, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { OverdueChart, SurveyChart } from '@/components/hr/charts';
import { CasePill, DataTable, PageTitle, ProgressBar, Section } from '@/components/ui';
import { CORE_SURVEY } from '@/domain/labels';
import { caseProgress, taskProgress } from '@/domain/progress';
import { overdueByDepartment, reportCsv, surveyAverages } from '@/domain/report';
import { formatLong, formatShort } from '@/domain/schedule';
import { approvedDocs, caseStatus } from '@/domain/status';
import { isOverdue } from '@/domain/tasks';
import { useCases, useOrgUnits, useToday } from '@/services';
import { color } from '@/theme/theme';

function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function ReportsPage() {
  const all = useCases();
  const today = useToday();
  const units = useOrgUnits();
  const [unit, setUnit] = useState('');
  const cases = all.filter((c) => !unit || c.orgUnit === unit).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const survey = surveyAverages(cases);
  return (
    <>
      <PageTitle sub={`ข้อมูลถึง ${formatLong(today)}`} action={<Button variant="contained" onClick={() => download(reportCsv(cases, today), `onboarding-${today}.csv`)}>ดาวน์โหลด CSV</Button>}>รายงานพนักงานใหม่</PageTitle>
      <TextField select size="small" label="หน่วยงาน" value={unit} onChange={(e) => setUnit(e.target.value)} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }} sx={{ mb: 2.5, minWidth: 240 }}>
        <MenuItem value="">ทุกหน่วยงาน</MenuItem>{units.map((u) => <MenuItem key={u.name} value={u.name}>{u.name}</MenuItem>)}
      </TextField>
      <Box sx={{ display: 'grid', gap: 3 }}>
        <Section title="งานที่ยังไม่เสร็จ แยกตามฝ่าย" icon={GroupsOutlined}><OverdueChart rows={overdueByDepartment(cases, today)} /></Section>
        <Section title="แบบประเมินจากพนักงาน เฉลี่ยจาก 5 ดาว" icon={InsightsOutlined}>
          <SurveyChart rows={survey} />
          <Box component="details" sx={{ mt: 2 }}>
            <Typography component="summary" variant="body2" sx={{ cursor: 'pointer' }}>ดูเป็นตาราง</Typography>
            <Box sx={{ overflowX: 'auto' }}><Table size="small">
              <TableHead><TableRow><TableCell>รอบ</TableCell><TableCell>คนตอบ</TableCell>{CORE_SURVEY.map((q) => <TableCell key={q.id}>{q.text}</TableCell>)}</TableRow></TableHead>
              <TableBody>{survey.map((r) => <TableRow key={r.day}><TableCell sx={{ whiteSpace: 'nowrap' }}>วันที่ {r.day}</TableCell><TableCell>{r.responses}</TableCell>{CORE_SURVEY.map((q) => <TableCell key={q.id}>{r.average[q.id]?.toFixed(1) ?? 'ไม่มี'}</TableCell>)}</TableRow>)}</TableBody>
            </Table></Box>
          </Box>
        </Section>
        <Section title="รายคน" icon={PeopleAltOutlined} count={`${cases.length} คน`}>
          <DataTable rows={cases} rowKey={(c) => c.id} empty="ไม่มีพนักงานใหม่ในหน่วยงานนี้" columns={[
            { label: 'ชื่อ', minWidth: 170, render: (c) => <MuiLink component={Link} href={`/hr/people/${c.id}`} sx={{ color: color.goldDark, fontWeight: 500 }}>{c.name}</MuiLink> },
            { label: 'วันเริ่มงาน', render: (c) => formatShort(c.startDate) },
            { label: 'สถานะ', render: (c) => <CasePill status={caseStatus(c)} /> },
            { label: 'ความคืบหน้า', render: (c) => <ProgressBar value={caseProgress(c)} label={`ความคืบหน้าของ ${c.name}`} /> },
            { label: 'เอกสารผ่าน', align: 'right', render: (c) => `${approvedDocs(c)}/${c.documents.length}` },
            { label: 'งานเสร็จ', align: 'right', render: (c) => { const t = taskProgress(c.tasks); return `${t.done}/${t.total}`; } },
            { label: 'เกินกำหนด', align: 'right', render: (c) => { const n = c.tasks.filter((x) => isOverdue(x, today)).length; return <Box component="span" sx={{ color: n ? color.red : undefined }}>{n}</Box>; } },
          ]} />
        </Section>
      </Box>
    </>
  );
}
