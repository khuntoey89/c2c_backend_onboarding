'use client';
import { Box, Button, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { PageTitle, Pill, Section } from '@/components/ui';
import { formatLong } from '@/domain/schedule';
import { isActive, policiesToAccept } from '@/domain/status';
import type { Policy, PolicyAcceptance } from '@/domain/types';
import { service, useMyCase, usePolicies } from '@/services';

function PolicyCard({ policy, ack, caseId, editable }: { policy: Policy; ack: PolicyAcceptance; caseId: string; editable: boolean }) {
  const run = useAction();
  const [read, setRead] = useState(false);
  return (
    <Section title={policy.title} action={ack.acceptedOn && <Pill tone="good">ยอมรับเมื่อ {formatLong(ack.acceptedOn)}</Pill>}>
      <Typography variant="body2" color="text.secondary">เวอร์ชัน {policy.version} · {formatLong(policy.publishedOn)}</Typography>
      <Box component="ul" sx={{ pl: 2.5, my: 1.5, display: 'grid', gap: 0.75 }}>{policy.body.map((p) => <Typography component="li" key={p}>{p}</Typography>)}</Box>
      {!ack.acceptedOn && editable && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <FormControlLabel control={<Checkbox checked={read} onChange={(_, v) => setRead(v)} />} label="ฉันอ่านและเข้าใจแล้ว" />
          <Button variant="contained" disabled={!read} aria-label={`ยอมรับ ${policy.title}`} onClick={() => run(service.acceptPolicy(caseId, policy.id, ack.version), 'บันทึกการยอมรับแล้ว')}>ยอมรับ</Button>
        </Box>
      )}
    </Section>
  );
}

export default function PoliciesPage() {
  const c = useMyCase();
  const policies = usePolicies();
  if (!c) return null;
  const left = policiesToAccept(c).length;
  return (
    <Box sx={{ maxWidth: 760, mx: 'auto' }}>
      <PageTitle sub={left ? `เหลืออีก ${left} ฉบับ` : 'อ่านครบแล้ว'}>นโยบาย</PageTitle>
      <Box sx={{ display: 'grid', gap: 3 }}>
        {c.policies.map((ack) => {
          const policy = policies.find((p) => p.id === ack.policyId);
          return policy && <PolicyCard key={`${ack.policyId}-${ack.version}`} policy={policy} ack={ack} caseId={c.id} editable={isActive(c)} />;
        })}
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>เนื้อหาเป็นตัวอย่างสำหรับเดโม ยังไม่ใช่นโยบายบริษัท</Typography>
    </Box>
  );
}
