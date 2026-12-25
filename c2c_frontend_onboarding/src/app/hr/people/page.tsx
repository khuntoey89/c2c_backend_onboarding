'use client';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, Link as MuiLink, MenuItem, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { CasePill, DataTable, PageTitle, ProgressBar, Section } from '@/components/ui';
import { useReceive } from '@/components/hr/useReceive';
import { CASE_STATUS, CASE_STATUSES } from '@/domain/labels';
import { noticesFor } from '@/domain/notifications';
import { currentPhase, PHASES, phaseTitle } from '@/domain/phases';
import { caseProgress } from '@/domain/progress';
import { formatShort, relativeLabel } from '@/domain/schedule';
import { caseStatus, employmentLabel, isActive } from '@/domain/status';
import { useCases, useOrgUnits, useToday } from '@/services';
import { color } from '@/theme/theme';

export default function PeoplePage() {
  const cases = useCases();
  const today = useToday();
  const units = useOrgUnits();
  const receive = useReceive();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [unit, setUnit] = useState('');
  const [phase, setPhase] = useState('');
  const q = query.trim().toLowerCase();
  const rows = cases
    .filter((c) => (!status || caseStatus(c) === status) && (!unit || c.orgUnit === unit) && (!phase || (isActive(c) && currentPhase(c, today) === phase)) && (!q || [c.name, c.position, c.manpowerId, c.email].some((v) => v.toLowerCase().includes(q))))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const filtered = Boolean(q || status || unit || phase);
  return (
    <>
      <PageTitle sub={filtered ? `พบ ${rows.length} จาก ${cases.length} คน` : `ทั้งหมด ${cases.length} คน`} action={receive && <Button variant="outlined" onClick={receive}>จำลองรับคนจาก Manpower</Button>}>รายชื่อพนักงานใหม่</PageTitle>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
        <TextField size="small" type="search" label="ค้นหาชื่อ ตำแหน่ง หรือรหัส" value={query} onChange={(e) => setQuery(e.target.value)} sx={{ flex: '1 1 240px' }} />
        <TextField select size="small" label="สถานะ" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ flex: '0 1 200px', minWidth: 150 }}>
          <MenuItem value="">ทุกสถานะ</MenuItem>{CASE_STATUSES.map((s) => <MenuItem key={s} value={s}>{CASE_STATUS[s]}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="หน่วยงาน" value={unit} onChange={(e) => setUnit(e.target.value)} sx={{ flex: '0 1 240px', minWidth: 150 }}>
          <MenuItem value="">ทุกหน่วยงาน</MenuItem>{units.map((u) => <MenuItem key={u.name} value={u.name}>{u.name}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="ช่วง" value={phase} onChange={(e) => setPhase(e.target.value)} sx={{ flex: '0 1 170px', minWidth: 140 }}>
          <MenuItem value="">ทุกช่วง</MenuItem>{PHASES.map((p) => <MenuItem key={p.id} value={p.id}>{p.title}</MenuItem>)}<MenuItem value="probation">{phaseTitle('probation')}</MenuItem>
        </TextField>
      </Box>
      <Section title="รายชื่อ" icon={PeopleAltOutlined} count={`${rows.length} คน`}>
        <DataTable rows={rows} rowKey={(c) => c.id} empty="ไม่พบคนที่ตรงกับเงื่อนไข" columns={[
          { label: 'ชื่อ', minWidth: 180, render: (c) => <><MuiLink component={Link} href={`/hr/people/${c.id}`} sx={{ color: color.goldDark, fontWeight: 500 }}>{c.name}</MuiLink><Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{c.position}</Typography>{noticesFor({ kind: 'hr' }, [c], today).map((n) => <Typography key={n.id} variant="caption" color="error" sx={{ display: 'block' }}>{n.what}</Typography>)}</> },
          { label: 'หน่วยงาน', minWidth: 150, render: (c) => c.orgUnit },
          { label: 'วันเริ่มงาน', render: (c) => <Box sx={{ whiteSpace: 'nowrap' }}>{formatShort(c.startDate)}{!c.checkedInOn && !c.cancelledOn && <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{relativeLabel(c.startDate, today)}</Typography>}</Box> },
          { label: 'ช่วง', render: (c) => (isActive(c) ? phaseTitle(currentPhase(c, today)) : 'ปิดแล้ว') },
          { label: 'สถานะ', render: (c) => <><CasePill status={caseStatus(c)} /><Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{employmentLabel(c)}</Typography></> },
          { label: 'ความคืบหน้า', minWidth: 130, render: (c) => (c.reviewedOn && !c.cancelledOn ? <ProgressBar value={caseProgress(c)} label={`ความคืบหน้าของ ${c.name}`} /> : <Typography variant="body2" color="text.secondary">{c.cancelledOn ? 'ยกเลิก' : 'ยังไม่สร้างงาน'}</Typography>) },
        ]} />
      </Section>
    </>
  );
}
