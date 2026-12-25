'use client';
import { Box, Typography } from '@mui/material';
import { UploadFile, ViewFile } from '@/components/files';
import { DocPill, PageTitle, Pill, Row, Section } from '@/components/ui';
import { DOCS } from '@/domain/labels';
import { approvedDocs, isActive } from '@/domain/status';
import { service, useMyCase } from '@/services';

export default function DocumentsPage() {
  const c = useMyCase();
  if (!c) return null;
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub="ส่งอย่างละ 1 ไฟล์ เป็น PDF, PNG หรือ JPG ไม่เกิน 10 MB มีเพียง HR ที่ตรวจเอกสารของคุณ ส่วนสมุดบัญชี Payroll จะเห็นด้วย">เอกสาร ผ่านแล้ว {approvedDocs(c)} จาก {c.documents.length}</PageTitle>
      <Section>
        {DOCS.map((d) => {
          const doc = c.documents.find((x) => x.type === d.type)!;
          const empty = doc.status === 'missing' || doc.status === 'rejected';
          const contract = d.type === 'contract';
          const waiting = contract && !c.contractFile;
          return (
            <Row key={d.type}>
              <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
                <Typography variant="h3" component="p">{d.label}</Typography>
                <Typography variant="body2" color="text.secondary" noWrap>{doc.file && doc.status !== 'rejected' ? doc.file.name : contract && !waiting ? 'ดาวน์โหลด เซ็น แล้วส่งกลับ' : d.hint}</Typography>
                {doc.status === 'rejected' && <Typography variant="body2" color="error">{doc.reason}</Typography>}
              </Box>
              {contract && c.contractFile && doc.status !== 'approved' && <ViewFile caseId={c.id} kind="contractToSign" label="สัญญาจ้างฉบับให้เซ็น">ฉบับให้เซ็น</ViewFile>}
              {doc.file && <ViewFile caseId={c.id} kind={d.type} label={d.label} />}
              {waiting ? <Pill tone="quiet">รอ HR แนบสัญญา</Pill> : <DocPill status={doc.status} />}
              {doc.status !== 'approved' && isActive(c) && !waiting && (
                <UploadFile primary={empty} label={`แนบไฟล์${d.label}`} success={`ส่ง${d.label}แล้ว รอ HR ตรวจ`} onFile={(f) => service.uploadDocument(c.id, d.type, f)}>{empty ? 'แนบไฟล์' : 'เปลี่ยนไฟล์'}</UploadFile>
              )}
            </Row>
          );
        })}
      </Section>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>ระบบบันทึกทุกครั้งที่มีคนเปิดเอกสารของคุณ ระหว่างสาธิตกรุณาใช้ไฟล์ตัวอย่าง ไม่ใช่เอกสารจริง</Typography>
    </Box>
  );
}
