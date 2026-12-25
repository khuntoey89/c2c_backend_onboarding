'use client';
import { Box, Button, Link as MuiLink, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { docLabel } from '@/domain/labels';
import { isActive } from '@/domain/status';
import type { CaseDocument, OnboardingCase } from '@/domain/types';
import { service } from '@/services';
import { useAction } from './ActionProvider';
import { ViewFile } from './files';
import { DocPill, ReasonDialog, Row } from './ui';

/** แถวตรวจเอกสารของ HR ใช้ทั้งในหน้ารายคนและคิวรวม */
export function DocReview({ c, doc, showPerson }: { c: OnboardingCase; doc: CaseDocument; showPerson?: boolean }) {
  const run = useAction();
  const [rejecting, setRejecting] = useState(false);
  const label = docLabel(doc.type);
  return (
    <Row>
      <Box sx={{ flex: '1 1 180px', minWidth: 0 }}>
        <Typography>{label}</Typography>
        <Typography variant="body2" color={doc.reason ? 'error' : 'text.secondary'} noWrap>
          {showPerson ? <MuiLink component={Link} href={`/hr/people/${c.id}?tab=documents`} color="inherit">{c.name}</MuiLink> : doc.reason ?? doc.file?.name ?? ''}
        </Typography>
      </Box>
      {doc.file && <ViewFile caseId={c.id} kind={doc.type} label={`${label} · ${c.name}`} />}
      {doc.status === 'pending' && isActive(c) ? (
        <>
          <Button onClick={() => setRejecting(true)}>ขอให้ส่งใหม่</Button>
          <Button variant="contained" aria-label={`อนุมัติ${label} ${c.name}`} onClick={() => run(service.reviewDocument(c.id, doc.type, true), `อนุมัติ${label}แล้ว`)}>อนุมัติ</Button>
        </>
      ) : <DocPill status={doc.status} />}
      <ReasonDialog open={rejecting} title={`ขอให้ส่ง${label}ใหม่`} label="เหตุผลที่พนักงานจะเห็น" confirm="ส่งกลับ" onClose={() => setRejecting(false)}
        onSubmit={(r) => run(service.reviewDocument(c.id, doc.type, false, r), 'แจ้งพนักงานให้ส่งใหม่แล้ว')} />
    </Row>
  );
}
