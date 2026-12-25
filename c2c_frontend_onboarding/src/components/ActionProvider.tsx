'use client';
import { Alert, Snackbar } from '@mui/material';
import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';

type Run = (work: Promise<unknown>, success: string) => Promise<boolean>;
const ActionContext = createContext<Run>(async () => false);

/** เรียก service แล้วแจ้งผลให้ผู้ใช้ คืนค่า true เมื่อสำเร็จ ข้อความว่าง = ไม่แสดงเมื่อสำเร็จ */
export const useAction = () => useContext(ActionContext);

export function ActionProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const run = useCallback<Run>(async (work, success) => {
    let ok = true;
    try {
      await work;
      if (!success) return true;
      setToast({ text: success, ok });
    } catch (e) {
      ok = false;
      setToast({ text: e instanceof Error ? e.message : 'ทำรายการไม่สำเร็จ ลองอีกครั้ง', ok });
    }
    setOpen(true);
    return ok;
  }, []);
  return (
    <ActionContext value={run}>
      {children}
      <Snackbar open={open} autoHideDuration={4000} onClose={(_, why) => why !== 'clickaway' && setOpen(false)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={toast?.ok ? 'success' : 'error'} variant="filled" onClose={() => setOpen(false)}>{toast?.text}</Alert>
      </Snackbar>
    </ActionContext>
  );
}
