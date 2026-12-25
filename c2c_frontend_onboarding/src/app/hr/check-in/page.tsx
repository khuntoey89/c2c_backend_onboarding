'use client';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import { Box, Button, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { PageTitle, Pill, Row, Section } from '@/components/ui';
import { formatShort, relativeLabel } from '@/domain/schedule';
import { approvedDocs, caseStatus, isActive } from '@/domain/status';
import { isOpen } from '@/domain/tasks';
import { service, useCases, useToday } from '@/services';

export default function CheckInPage() {
  const cases = useCases();
  const today = useToday();
  const run = useAction();
  const [code, setCode] = useState('');
  const arriving = cases.filter((c) => isActive(c) && c.reviewedOn && !c.checkedInOn).sort((a, b) => a.startDate.localeCompare(b.startDate));
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub="กรอกรหัสใต้ QR บน Boarding Pass ของพนักงาน">เช็กอินวันแรก</PageTitle>
      <Section sx={{ mb: 3 }}>
        <Box component="form" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }} onSubmit={async (e: React.FormEvent) => { e.preventDefault(); if (await run(service.checkIn(code), 'เช็กอินแล้ว เริ่มนับวันที่ 1')) setCode(''); }}>
          <TextField autoFocus label="รหัสเช็กอิน" placeholder="SPL-0000" value={code} onChange={(e) => setCode(e.target.value)} sx={{ flex: '1 1 220px' }} />
          <Button type="submit" variant="contained" size="large" disabled={!code.trim()}>เช็กอิน</Button>
        </Box>
      </Section>
      <Section title="คนที่กำลังจะมา" icon={PeopleAltOutlined} count={`${arriving.length} คน`}>
        {arriving.length === 0 && <Typography color="text.secondary">ไม่มีคนรอเริ่มงาน</Typography>}
        {arriving.map((c) => {
          const prep = c.tasks.filter((t) => t.stage === 'prep' && isOpen(t)).length;
          const docs = c.documents.length - approvedDocs(c);
          return (
            <Row key={c.id}>
              <Box sx={{ flex: '1 1 220px' }}><Typography variant="h3" component="p">{c.name}</Typography><Typography variant="body2" color="text.secondary">{formatShort(c.startDate)} · {relativeLabel(c.startDate, today)} · {c.location}</Typography></Box>
              {caseStatus(c) === 'ready' ? <Pill tone="good">พร้อมเริ่มงาน</Pill> : <Pill tone="active">เหลือเอกสาร {docs} · งานเตรียม {prep}</Pill>}
            </Row>
          );
        })}
      </Section>
    </Box>
  );
}
