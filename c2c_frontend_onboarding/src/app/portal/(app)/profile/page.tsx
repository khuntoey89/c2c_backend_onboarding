"use client";
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, Card, CardContent, Checkbox, FormControlLabel, MenuItem, Stack, Step, StepLabel, Stepper, Switch, TextField, Typography } from "@mui/material";
import Shield from "@mui/icons-material/VerifiedUserOutlined";
import Check from "@mui/icons-material/CheckCircle";
import { useHome } from "@/components/portal";
import { ErrorState, LoadingState } from "@/components/States";
import { UploadButton, AttachmentList } from "@/components/TaskItem";
import { useToast } from "@/components/Toast";
import { ApiError, put } from "@/lib/api";
import { thDateTime } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { brand } from "@/theme";

const steps = ["ข้อมูลส่วนตัว", "ผู้ติดต่อฉุกเฉิน", "เอกสาร", "ตรวจสอบและส่ง"];
const sizes = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];

export default function ProfilePage() {
  const q = useHome();
  const qc = useQueryClient();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Profile>({ needsParking: false });
  const [accept, setAccept] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (q.data?.profile) { setF(q.data.profile); setAccept(!!q.data.profile.privacyAcceptedAt); }
  }, [q.data?.profile]);

  const save = useMutation({
    mutationFn: (submit: boolean) => put("/newhire/me/profile", { ...f, acceptPrivacy: accept, submit }),
    onSuccess: (_, submit) => { setErrors({}); toast(submit ? "ส่งข้อมูลเรียบร้อย ขอบคุณค่ะ 🎉" : "บันทึกร่างแล้ว กลับมาทำต่อได้ทุกเมื่อ"); qc.invalidateQueries({ queryKey: ["newhire-home"] }); },
    onError: e => {
      if (e instanceof ApiError && e.detail && typeof e.detail === "object" && "errors" in e.detail) setErrors((e.detail as { errors: Record<string, string[]> }).errors);
      toast(e.message, "error");
    },
  });

  if (q.isLoading) return <LoadingState rows={4} />;
  if (q.error || !q.data) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const task = q.data.myTasks.find(t => t.actionType === "PROFILE_FORM");
  const submitted = !!q.data.profile?.submittedAt;
  const hasPhoto = !!task?.attachments.some(a => a.category === "PHOTO" && !a.purged) || !!task?.attachments.some(a => !a.purged);
  const err = (k: string) => { const m = Object.entries(errors).find(([key]) => key.toLowerCase() === k.toLowerCase()); return m ? m[1][0] : undefined; };
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5">ข้อมูลของฉัน</Typography>
        <Typography color="text.secondary">ใช้ทำบัตรพนักงาน ยูนิฟอร์ม และติดต่อกรณีฉุกเฉิน</Typography>
      </Box>
      {submitted && <Alert icon={<Check />} severity="success">ส่งข้อมูลแล้วเมื่อ {thDateTime(q.data.profile!.submittedAt)} — แก้ไขได้จนถึงวันเริ่มงาน</Alert>}

      {!accept && (
        <Card sx={{ bgcolor: brand.goldSoft, borderColor: brand.gold }}><CardContent>
          <Stack direction="row" spacing={1.5}><Shield color="primary" /><Typography sx={{ fontWeight: 600 }}>การคุ้มครองข้อมูลส่วนบุคคล</Typography></Stack>
          <Typography variant="body2" sx={{ mt: 1 }}>
            บริษัทเก็บข้อมูลนี้เพื่อเตรียมการเริ่มงานของคุณเท่านั้น (บัตรพนักงาน ยูนิฟอร์ม ที่จอดรถ การติดต่อฉุกเฉิน และบัญชีเงินเดือน)
            ผู้ที่เห็นได้คือฝ่ายบุคคลและผู้รับผิดชอบงานที่เกี่ยวข้อง · เราไม่เก็บเลขบัตรประชาชนเป็นข้อมูลในระบบ ·
            สำเนาสมุดบัญชีจะถูกลบอัตโนมัติเมื่อฝ่ายการเงินตั้งค่าบัญชีเงินเดือนเสร็จ · หากยกเลิกการจ้าง ข้อมูลจะถูกลบภายใน 90 วัน
          </Typography>
          <FormControlLabel sx={{ mt: 1 }} control={<Checkbox checked={accept} onChange={(_, v) => setAccept(v)} />} label="ฉันอ่านและยินยอมให้ใช้ข้อมูลตามวัตถุประสงค์ข้างต้น" />
        </CardContent></Card>
      )}

      <Card><CardContent>
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 4, "& .MuiStepLabel-label": { fontSize: 12 } }}>
          {steps.map((s, i) => <Step key={s} completed={i < step}><StepLabel onClick={() => setStep(i)} sx={{ cursor: "pointer" }}>{s}</StepLabel></Step>)}
        </Stepper>

        {step === 0 && (
          <Stack spacing={3}>
            <TextField label="ชื่อเล่น" value={f.nickname ?? ""} onChange={set("nickname")} error={!!err("nickname")} helperText={err("nickname") ?? "เพื่อนร่วมทีมจะเรียกคุณแบบนี้"} />
            <TextField label="ที่อยู่ปัจจุบัน" value={f.address ?? ""} onChange={set("address")} multiline minRows={2} error={!!err("address")} helperText={err("address")} />
            <Stack direction="row" spacing={2}>
              <TextField select label="ไซซ์เสื้อ" value={f.shirtSize ?? ""} onChange={set("shirtSize")} error={!!err("shirtSize")} helperText={err("shirtSize")}>{sizes.map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField>
              <TextField label="ไซซ์รองเท้า" value={f.shoeSize ?? ""} onChange={set("shoeSize")} helperText={q.data.workLocationType === "SITE" ? "ใช้เบิกรองเท้าเซฟตี้" : undefined} />
            </Stack>
            <TextField label="ข้อจำกัดด้านอาหาร (ถ้ามี)" value={f.dietaryNote ?? ""} onChange={set("dietaryNote")} helperText="สำหรับมื้อกลางวันกับบัดดี้วันแรก" />
            <FormControlLabel control={<Switch checked={f.needsParking} onChange={(_, v) => setF({ ...f, needsParking: v })} />} label="ต้องการที่จอดรถ" />
            {f.needsParking && <TextField label="ทะเบียนรถ" value={f.vehiclePlate ?? ""} onChange={set("vehiclePlate")} />}
          </Stack>
        )}
        {step === 1 && (
          <Stack spacing={3}>
            <TextField label="ชื่อผู้ติดต่อฉุกเฉิน" value={f.emergencyContactName ?? ""} onChange={set("emergencyContactName")} error={!!err("emergencyContactName")} helperText={err("emergencyContactName")} />
            <TextField label="ความสัมพันธ์" value={f.emergencyContactRelation ?? ""} onChange={set("emergencyContactRelation")} />
            <TextField label="เบอร์โทรศัพท์" type="tel" value={f.emergencyContactPhone ?? ""} onChange={set("emergencyContactPhone")} error={!!err("emergencyContactPhone")} helperText={err("emergencyContactPhone")} slotProps={{ htmlInput: { inputMode: "tel" } }} />
          </Stack>
        )}
        {step === 2 && task && (
          <Stack spacing={2.5}>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>1. รูปถ่ายหน้าตรง (จำเป็น)</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>พื้นหลังสีอ่อน เห็นใบหน้าชัดเจน · ใช้ทำบัตรพนักงาน</Typography>
              <UploadButton taskId={task.id} category="PHOTO" label="อัปโหลดรูป" onDone={() => qc.invalidateQueries({ queryKey: ["newhire-home"] })} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>2. สำเนาหน้าสมุดบัญชีธนาคาร</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>เห็นได้เฉพาะฝ่ายการเงินและ HR · ลบอัตโนมัติเมื่อตั้งค่าเงินเดือนเสร็จ</Typography>
              <UploadButton taskId={task.id} category="BANK_BOOK" label="อัปโหลดสมุดบัญชี" onDone={() => qc.invalidateQueries({ queryKey: ["newhire-home"] })} />
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>3. สำเนาบัตรประชาชน (เซ็นรับรอง)</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>เห็นได้เฉพาะ HR · ไม่มีการพิมพ์เลขบัตรลงในระบบ</Typography>
              <UploadButton taskId={task.id} category="ID_COPY" label="อัปโหลดสำเนาบัตร" onDone={() => qc.invalidateQueries({ queryKey: ["newhire-home"] })} />
            </Box>
            <Box><Typography variant="subtitle2">ไฟล์ที่ส่งแล้ว</Typography>{task.attachments.length ? <AttachmentList task={task} /> : <Typography variant="body2" color="text.secondary">ยังไม่มี</Typography>}</Box>
          </Stack>
        )}
        {step === 2 && !task && <Typography color="text.secondary">ไม่มีเอกสารที่ต้องอัปโหลด</Typography>}
        {step === 3 && (
          <Stack spacing={1}>
            {[["ชื่อเล่น", f.nickname], ["ที่อยู่", f.address], ["ไซซ์เสื้อ/รองเท้า", `${f.shirtSize ?? "-"} / ${f.shoeSize ?? "-"}`], ["ที่จอดรถ", f.needsParking ? `ต้องการ (${f.vehiclePlate ?? "-"})` : "ไม่ต้องการ"], ["ผู้ติดต่อฉุกเฉิน", f.emergencyContactName ? `${f.emergencyContactName} · ${f.emergencyContactPhone ?? ""}` : undefined], ["รูปถ่าย", hasPhoto ? "อัปโหลดแล้ว ✓" : undefined]].map(([l, v]) => (
              <Stack key={l} direction="row" sx={{ justifyContent: "space-between", py: .75, borderBottom: `1px dashed ${brand.line}` }}>
                <Typography variant="body2" color="text.secondary">{l}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, color: v ? "text.primary" : "error.main", textAlign: "right" }}>{v || "ยังไม่ได้กรอก"}</Typography>
              </Stack>
            ))}
            {!accept && <Alert severity="warning">กรุณายินยอมเรื่องการใช้ข้อมูลส่วนบุคคลด้านบนก่อนส่ง</Alert>}
          </Stack>
        )}

        <Stack direction="row" spacing={1} sx={{ mt: 4 }}>
          {step > 0 && <Button onClick={() => setStep(s => s - 1)}>ย้อนกลับ</Button>}
          <Box sx={{ flex: 1 }} />
          <Button variant="outlined" onClick={() => save.mutate(false)} disabled={save.isPending}>บันทึกร่าง</Button>
          {step < steps.length - 1
            ? <Button variant="contained" onClick={() => { if (step < 2) save.mutate(false); setStep(s => s + 1); }}>ถัดไป</Button>
            : <Button variant="contained" onClick={() => save.mutate(true)} disabled={save.isPending || !accept}>{submitted ? "อัปเดตข้อมูล" : "ส่งข้อมูล"}</Button>}
        </Stack>
      </CardContent></Card>
    </Stack>
  );
}
