'use client';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Link as MuiLink, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { DocReview } from '@/components/DocReview';
import { UploadFile } from '@/components/files';
import { PageTitle, Row, Section } from '@/components/ui';
import { formatLong, formatShort } from '@/domain/schedule';
import { isActive, waitingForContract } from '@/domain/status';
import type { Policy } from '@/domain/types';
import { service, useCases, usePolicies } from '@/services';

function PolicyDialog({ policy, affected, onClose }: { policy: Policy; affected: number; onClose: () => void }) {
  const run = useAction();
  const original = policy.body.join('\n');
  const [text, setText] = useState(original);
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{policy.title}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1.5 }}>เมื่อออกเวอร์ชัน {policy.version + 1} พนักงาน {affected} คนที่กำลังดูแลจะต้องอ่านและยอมรับอีกครั้ง</Typography>
        <TextField fullWidth multiline minRows={6} margin="dense" label="เนื้อหา (1 บรรทัดต่อ 1 ข้อ)" value={text} onChange={(e) => setText(e.target.value)} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={onClose}>กลับ</Button><Button variant="contained" disabled={!text.trim() || text === original} onClick={async () => { if (await run(service.publishPolicy(policy.id, text.split('\n')), 'ออกนโยบายเวอร์ชันใหม่แล้ว')) onClose(); }}>ออกเวอร์ชันใหม่</Button></DialogActions>
    </Dialog>
  );
}

export default function HrDocumentsPage() {
  const cases = useCases().filter((c) => isActive(c) && c.reviewedOn).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const policies = usePolicies();
  const [editing, setEditing] = useState<Policy | null>(null);
  const queue = cases.flatMap((c) => c.documents.filter((d) => d.status === 'pending').map((doc) => ({ c, doc })));
  const noContract = cases.filter(waitingForContract);
  const required = (id: string) => cases.filter((c) => c.policies.some((p) => p.policyId === id));
  return (
    <>
      <PageTitle sub="เรียงตามวันเริ่มงานที่ใกล้ที่สุด">เอกสาร</PageTitle>
      <Box sx={{ display: 'grid', gridTemplateColumns: { lg: '3fr 2fr' }, gap: 3, alignItems: 'start' }}>
        <Section title="รอตรวจ" icon={FactCheckOutlined} count={`${queue.length} รายการ`}>
          {queue.length === 0 && <Typography color="text.secondary">ตรวจครบแล้ว</Typography>}
          {queue.map(({ c, doc }) => <DocReview key={`${c.id}-${doc.type}`} c={c} doc={doc} showPerson />)}
        </Section>
        <Box sx={{ display: 'grid', gap: 3 }}>
          <Section title="ยังไม่แนบสัญญาจ้าง" icon={DescriptionOutlined} count={noContract.length ? `${noContract.length} คน` : undefined} urgent={noContract.length > 0}>
            {noContract.length === 0 && <Typography color="text.secondary">แนบครบทุกคนแล้ว</Typography>}
            {noContract.map((c) => (
              <Row key={c.id}><Box sx={{ flex: '1 1 160px' }}><MuiLink component={Link} href={`/hr/people/${c.id}?tab=documents`} color="inherit">{c.name}</MuiLink><Typography variant="body2" color="text.secondary">เริ่ม {formatShort(c.startDate)}</Typography></Box>
                <UploadFile label={`แนบสัญญาจ้างของ ${c.name}`} success="แนบสัญญาแล้ว พนักงานดาวน์โหลดได้" onFile={(f) => service.issueContract(c.id, f)}>แนบไฟล์</UploadFile></Row>
            ))}
          </Section>
          <Section title="นโยบาย" icon={PolicyOutlined}>
            {policies.map((p) => {
              const people = required(p.id);
              const accepted = people.filter((c) => c.policies.find((x) => x.policyId === p.id)?.acceptedOn).length;
              return (
                <Row key={p.id}><Box sx={{ flex: '1 1 180px' }}><Typography>{p.title}</Typography><Typography variant="body2" color="text.secondary">เวอร์ชัน {p.version} · {formatLong(p.publishedOn)}<br />ยอมรับแล้ว {accepted} จาก {people.length} คน</Typography></Box>
                  <Button aria-label={`แก้ไข ${p.title}`} onClick={() => setEditing(p)}>แก้ไข</Button></Row>
              );
            })}
          </Section>
        </Box>
      </Box>
      {editing && <PolicyDialog policy={editing} affected={required(editing.id).length} onClose={() => setEditing(null)} />}
    </>
  );
}
