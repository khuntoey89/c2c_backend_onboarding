'use client';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { Box, Button, Card, FormControlLabel, MenuItem, Radio, RadioGroup, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { RECIPIENT, REQUEST_KIND } from '@/domain/labels';
import { toAnswer, waitingFor } from '@/domain/requests';
import { formatShort } from '@/domain/schedule';
import { isActive } from '@/domain/status';
import type { OnboardingCase, Recipient, RequestKind, SupportRequest } from '@/domain/types';
import { service } from '@/services';
import { color } from '@/theme/theme';
import { useAction } from './ActionProvider';
import type { Viewer } from './Goals';
import { Pill, Section } from './ui';

const WHO = { hire: 'พนักงาน', manager: 'หัวหน้า', hr: 'HR' };

export function RequestCard({ c, request: r, as }: { c: OnboardingCase; request: SupportRequest; as: Viewer }) {
  const run = useAction();
  const [text, setText] = useState('');
  const [writing, setWriting] = useState(false);
  const state = waitingFor(r);
  const mine = state === (as === 'hire' ? 'hire' : 'recipient');
  const goal = c.goals.find((g) => g.id === r.goalId);
  const open = !r.closedOn && isActive(c);
  const [first, ...rest] = r.messages;
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (await run(service.replyRequest(c.id, r.id, text), 'ส่งข้อความแล้ว')) { setText(''); setWriting(false); } };
  const closeButton = <Button aria-label={`ปิดเรื่อง ${first.text}`} onClick={() => run(service.closeRequest(c.id, r.id), 'ปิดเรื่องแล้ว')}>ปิดเรื่อง</Button>;
  return (
    <Card component="article" sx={{ p: 2 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" color="text.secondary" sx={{ flex: '1 1 180px' }}>{REQUEST_KIND[r.kind]}{as === 'hire' && ` · ถึง${r.to === 'hr' ? ' ' : ''}${RECIPIENT[r.to]}`} · {formatShort(r.openedOn)}</Typography>
        <Pill tone={state === 'closed' ? 'quiet' : mine ? (as === 'hire' ? 'active' : 'bad') : 'quiet'}>{state === 'closed' ? 'ปิดแล้ว' : mine ? (as === 'hire' ? 'มีคำตอบแล้ว' : 'รอคุณตอบ') : as === 'hire' ? 'รอคำตอบ' : 'รอพนักงาน'}</Pill>
      </Box>
      <Typography sx={{ mt: 0.75, fontWeight: 500, overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{first.text}</Typography>
      {goal && <Typography variant="body2" color="text.secondary">เกี่ยวกับงาน: {goal.title}</Typography>}
      {rest.length > 0 && (
        <Box component="ol" sx={{ listStyle: 'none', m: 0, mt: 1.5, p: 0, display: 'grid', gap: 1 }}>
          {rest.map((m, i) => (
            <Box component="li" key={i} sx={{ borderRadius: 1, p: 1.5, border: `1px solid ${color.line}`, bgcolor: m.by === 'hire' ? color.page : color.goldSoft, ml: m.by === 'hire' ? 0 : { xs: 2, sm: 4 } }}>
              <Typography variant="body2" color="text.secondary">{WHO[m.by]} · {formatShort(m.on)}</Typography>
              <Typography sx={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{m.text}</Typography>
            </Box>
          ))}
        </Box>
      )}
      {open && !mine && !writing && <Box sx={{ display: 'flex', gap: 1, mt: 1, ml: -1 }}><Button aria-label={`เขียนเพิ่ม ${first.text}`} onClick={() => setWriting(true)}>เขียนเพิ่ม</Button>{closeButton}</Box>}
      {open && (mine || writing) && (
        <Box component="form" onSubmit={send} sx={{ mt: 1.5 }}>
          <TextField fullWidth multiline size="small" label={as === 'hire' ? 'เขียนเพิ่ม' : 'ตอบกลับ'} value={text} onChange={(e) => setText(e.target.value)} slotProps={{ htmlInput: { maxLength: 2000 } }} />
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 1 }}>
            {closeButton}
            <Button type="submit" variant={mine && as !== 'hire' ? 'contained' : 'outlined'} disabled={!text.trim()}>ส่ง</Button>
          </Box>
        </Box>
      )}
    </Card>
  );
}

function AskForm({ c, onDone }: { c: OnboardingCase; onDone: () => void }) {
  const run = useAction();
  const [d, setD] = useState({ kind: 'advice' as RequestKind, to: '' as Recipient | '', text: '', goalId: '' });
  const goals = c.goals.filter((g) => g.status !== 'confirmed');
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (d.to && await run(service.askForHelp(c.id, { kind: d.kind, to: d.to, text: d.text, goalId: d.goalId || undefined }), `ส่งถึง${d.to === 'hr' ? ' HR ' : 'หัวหน้า'}แล้ว`)) onDone();
  };
  return (
    <Card component="form" onSubmit={submit} sx={{ p: { xs: 2, sm: 2.5 }, mb: 1.5, display: 'grid', gap: 2, borderColor: color.gold }}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
        <TextField select label="เรื่องอะไร" value={d.kind} onChange={(e) => setD({ ...d, kind: e.target.value as RequestKind })}>{(Object.keys(REQUEST_KIND) as RequestKind[]).map((k) => <MenuItem key={k} value={k}>{REQUEST_KIND[k]}</MenuItem>)}</TextField>
        <TextField select label="เกี่ยวกับงาน" value={d.goalId} onChange={(e) => setD({ ...d, goalId: e.target.value })} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}><MenuItem value="">ไม่เจาะจงงาน</MenuItem>{goals.map((g) => <MenuItem key={g.id} value={g.id}>{g.title}</MenuItem>)}</TextField>
      </Box>
      <Box>
        <Typography id="to" sx={{ fontWeight: 500 }}>ส่งถึงใคร</Typography>
        <RadioGroup row aria-labelledby="to" value={d.to} onChange={(e) => setD({ ...d, to: e.target.value as Recipient })}>
          <FormControlLabel value="manager" control={<Radio />} label="หัวหน้า" /><FormControlLabel value="hr" control={<Radio />} label="HR" />
        </RadioGroup>
        {d.to && <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', bgcolor: color.goldSoft, borderRadius: 1, p: 1.25 }}><LockOutlined fontSize="small" sx={{ mt: 0.25, color: color.goldDark }} /><Typography variant="body2">{d.to === 'hr' ? 'เห็นเฉพาะคุณกับ HR หัวหน้าไม่รู้ว่าคุณส่งเรื่องนี้' : 'อ่านได้เฉพาะคุณกับหัวหน้า HR รู้แค่จำนวนเรื่องที่ยังไม่ปิด'}</Typography></Box>}
      </Box>
      <TextField required multiline minRows={3} label="เขียนสิ่งที่ต้องการหรืออยากปรึกษา" value={d.text} onChange={(e) => setD({ ...d, text: e.target.value })} slotProps={{ htmlInput: { maxLength: 2000 } }} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}><Button onClick={onDone}>กลับ</Button><Button type="submit" variant="contained" disabled={!d.to || !d.text.trim()}>ส่ง</Button></Box>
    </Card>
  );
}

export function RequestsSection({ c, as }: { c: OnboardingCase; as: Viewer }) {
  const [asking, setAsking] = useState(false);
  const order = { recipient: as === 'hire' ? 1 : 0, hire: as === 'hire' ? 0 : 1, closed: 2 };
  const sorted = [...c.requests].reverse().sort((a, b) => order[waitingFor(a)] - order[waitingFor(b)]);
  const open = sorted.filter((r) => !r.closedOn);
  const closed = sorted.filter((r) => r.closedOn);
  const cards = (list: SupportRequest[]) => <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: 'minmax(0, 1fr)' }}>{list.map((r) => <RequestCard key={r.id} c={c} request={r} as={as} />)}</Box>;
  return (
    <Section title={as === 'hire' ? 'ขอความช่วยเหลือ' : 'เรื่องที่พนักงานขอ'} icon={ForumOutlined} urgent={as !== 'hire' && isActive(c) && toAnswer(c, as).length > 0} count={open.length ? `ยังไม่ปิด ${open.length}` : undefined}
      action={as === 'hire' && isActive(c) && !asking && <Button variant="outlined" onClick={() => setAsking(true)}>เขียนเรื่องใหม่</Button>}>
      {asking && <AskForm c={c} onDone={() => setAsking(false)} />}
      {as === 'hr' && Boolean(c.managerRequestsOpen) && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>มีเรื่องที่ส่งถึงหัวหน้าและยังไม่ปิดอีก {c.managerRequestsOpen} เรื่อง HR อ่านเนื้อความไม่ได้</Typography>}
      {!open.length && !asking && <Typography color="text.secondary">{as === 'hire' ? 'ขาดของ ต้องการสิทธิ์ หรืออยากได้คำแนะนำ เขียนถึงหัวหน้าหรือ HR ได้เลย' : as === 'hr' ? 'ไม่มีเรื่องที่ส่งถึง HR ค้างอยู่' : 'ไม่มีเรื่องค้าง'}</Typography>}
      {cards(open)}
      {closed.length > 0 && <Box component="details" sx={{ mt: 1.5 }}><Typography component="summary" sx={{ cursor: 'pointer', py: 1 }}>ปิดแล้ว {closed.length} เรื่อง</Typography>{cards(closed)}</Box>}
    </Section>
  );
}
