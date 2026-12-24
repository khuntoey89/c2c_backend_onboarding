"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Box, Button, Card, CardContent, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { post } from "@/lib/api";
import { moodEmoji, surveyLabel } from "@/lib/format";
import type { SurveyKind } from "@/lib/types";
import { useToast } from "@/components/Toast";
import { brand } from "@/theme";

const moodText = ["", "แย่มาก", "ไม่ค่อยดี", "เฉยๆ", "ดี", "ดีมาก"];
const questions: Record<SurveyKind, { key: string; q: string }[]> = {
  PULSE: [],
  WEEK1: [
    { key: "equipment", q: "อุปกรณ์และบัญชีพร้อมใช้ตั้งแต่วันแรกไหม" },
    { key: "clarity", q: "รู้ไหมว่างานในเดือนแรกต้องทำอะไร" },
    { key: "buddy", q: "บัดดี้ช่วยคุณได้มากแค่ไหน" },
  ],
  DAY30: [
    { key: "role", q: "งานตรงกับที่คาดไว้ตอนสมัครไหม" },
    { key: "support", q: "หัวหน้าให้คำแนะนำสม่ำเสมอไหม" },
    { key: "benefits", q: "เข้าใจสวัสดิการและวันที่เริ่มใช้ได้ไหม" },
  ],
};

function Survey() {
  const params = useSearchParams();
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const kind = (["PULSE", "WEEK1", "DAY30"].includes(params.get("kind") ?? "") ? params.get("kind") : "PULSE") as SurveyKind;
  const [mood, setMood] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [comment, setComment] = useState("");
  const m = useMutation({
    mutationFn: () => post("/newhire/me/surveys", { kind, moodScore: mood, answers, comment: comment || null }),
    onSuccess: () => {
      toast(mood! <= 2 ? "ขอบคุณที่บอกเรา HR จะติดต่อกลับเร็วๆ นี้" : "ขอบคุณค่ะ 💛");
      qc.invalidateQueries({ queryKey: ["newhire-home"] });
      router.replace("/portal");
    },
    onError: e => toast(e.message, "error"),
  });

  const Scale = ({ value, onChange }: { value: number | null; onChange: (v: number) => void }) => (
    <ToggleButtonGroup exclusive value={value} onChange={(_, v) => v && onChange(v)} fullWidth>
      {[1, 2, 3, 4, 5].map(v => (
        <ToggleButton key={v} value={v} sx={{ flexDirection: "column", py: 1, "&.Mui-selected": { bgcolor: brand.goldSoft } }}>
          <span style={{ fontSize: 26 }}>{moodEmoji[v]}</span><Typography variant="caption">{moodText[v]}</Typography>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );

  return (
    <Stack spacing={3}>
      <Box><Typography variant="h5">{surveyLabel[kind]}</Typography><Typography color="text.secondary">คำตอบของคุณช่วยให้น้องคนถัดไปเริ่มงานได้ดีขึ้น</Typography></Box>
      <Card><CardContent><Stack spacing={3}>
        <Box><Typography sx={{ fontWeight: 600, mb: 1 }}>โดยรวมตอนนี้คุณรู้สึกอย่างไร</Typography><Scale value={mood} onChange={setMood} /></Box>
        {questions[kind].map(x => (
          <Box key={x.key}><Typography sx={{ fontWeight: 600, mb: 1 }}>{x.q}</Typography>
            <Scale value={answers[x.key] ? Number(answers[x.key]) : null} onChange={v => setAnswers(a => ({ ...a, [x.key]: String(v) }))} /></Box>
        ))}
        <TextField label={mood && mood <= 2 ? "มีอะไรที่ทำให้ไม่สบายใจ เล่าให้เราฟังได้" : "อยากบอกอะไรเพิ่มไหม (ไม่บังคับ)"} value={comment} onChange={e => setComment(e.target.value)} multiline minRows={3} />
        <Stack direction="row" spacing={1}>
          <Button component={Link} href="/portal">ไว้ทีหลัง</Button><Box sx={{ flex: 1 }} />
          <Button variant="contained" disabled={!mood || m.isPending} onClick={() => m.mutate()}>ส่งคำตอบ</Button>
        </Stack>
      </Stack></CardContent></Card>
    </Stack>
  );
}

export default function SurveyPage() { return <Suspense fallback={null}><Survey /></Suspense>; }
