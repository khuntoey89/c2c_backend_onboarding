'use client';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { type DocumentKind, service } from '@/services';
import { useAction } from './ActionProvider';

interface Opened { name: string; url?: string; type?: string }

/** เปิดดูไฟล์ในหน้าเดิม และดาวน์โหลดได้ */
export function ViewFile({ caseId, kind, label, children = 'เปิดดู' }: { caseId: string; kind: DocumentKind; label: string; children?: string }) {
  const run = useAction();
  const [file, setFile] = useState<Opened | null>(null);
  const [open, setOpen] = useState(false);
  const url = file?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const view = () => run(service.openDocument(caseId, kind).then(({ name, blob }) => {
    setFile({ name, url: blob && URL.createObjectURL(blob), type: blob?.type });
    setOpen(true);
  }), '');
  return (
    <>
      <Button aria-label={`${children} ${label}`} onClick={view}>{children}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{label}</DialogTitle>
        <DialogContent>
          {!url && <Typography color="text.secondary">รายการนี้เป็นข้อมูลตัวอย่างในเดโม จึงไม่มีไฟล์จริงให้ดู ไฟล์ที่แนบผ่านระบบจะเปิดดูได้ที่นี่</Typography>}
          {url && file?.type === 'application/pdf' && <Box component="iframe" src={url} title={file.name} sx={{ width: '100%', height: '65vh', border: 0 }} />}
          {url && file?.type !== 'application/pdf' && <Box component="img" src={url} alt={file?.name} sx={{ maxWidth: '100%', maxHeight: '65vh', display: 'block', mx: 'auto' }} />}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(false)}>ปิด</Button>
          {url && <Button component="a" href={url} download={file?.name} variant="contained">ดาวน์โหลด</Button>}
        </DialogActions>
      </Dialog>
    </>
  );
}

export function UploadFile({ label, children, primary = true, success, onFile }: { label: string; children: string; primary?: boolean; success: string; onFile: (file: File) => Promise<void> }) {
  const run = useAction();
  return (
    <Button component="label" role={undefined} variant={primary ? 'contained' : 'outlined'} sx={{ minWidth: 112, '&:focus-within': { outline: '2px solid', outlineOffset: 2 } }}>
      {children}
      <Box component="input" type="file" aria-label={label} accept=".pdf,.png,.jpg,.jpeg" sx={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }} onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) void run(onFile(file), success);
        e.target.value = '';
      }} />
    </Button>
  );
}
