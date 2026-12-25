'use client';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import AutoStoriesOutlined from '@mui/icons-material/AutoStoriesOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import FolderOutlined from '@mui/icons-material/FolderOutlined';
import ForumOutlined from '@mui/icons-material/ForumOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import TimelineOutlined from '@mui/icons-material/TimelineOutlined';
import { Box, Button, Card, Dialog, DialogActions, DialogContent, DialogTitle, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useAction } from '@/components/ActionProvider';
import { DocReview } from '@/components/DocReview';
import { UploadFile, ViewFile } from '@/components/files';
import { EmployeeDialog } from '@/components/hr/EmployeeDialog';
import { FollowUpTab } from '@/components/hr/FollowUpTab';
import { ReviewPanel } from '@/components/hr/ReviewPanel';
import { TasksTab } from '@/components/hr/TasksTab';
import { AlertCount, CasePill, Facts, PageTitle, Pill, ProgressBar, ReasonDialog, Row, Section, Stats } from '@/components/ui';
import { unresolvedIssues } from '@/domain/followups';
import { goalsWith } from '@/domain/goals';
import { tabAlerts } from '@/domain/notifications';
import { currentPhase, phaseTitle } from '@/domain/phases';
import { caseProgress, taskProgress } from '@/domain/progress';
import { formatLong, formatShort, probationEnd, relativeLabel } from '@/domain/schedule';
import { toAnswer } from '@/domain/requests';
import { caseStatus, employmentLabel, isActive, seatLabel, waitingForContract } from '@/domain/status';
import { isOverdue } from '@/domain/tasks';
import type { OnboardingCase } from '@/domain/types';
import { service, useCases, useCourses, usePolicies, useToday } from '@/services';

const TABS = { info: 'ข้อมูล', tasks: 'งาน', documents: 'เอกสาร', training: 'อบรม', followups: 'ติดตามและประเมิน', log: 'ประวัติ' };
type TabId = keyof typeof TABS;

function InfoTab({ c, onEdit }: { c: OnboardingCase; onEdit: () => void }) {
  const run = useAction();
  const p = c.profile;
  const link = `${window.location.origin}/invite/${c.inviteToken}`;
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { md: '1fr 1fr' }, gap: 3 }}>
      <Section title="จาก Manpower" icon={BadgeOutlined} action={isActive(c) && <Button onClick={onEdit}>แก้ข้อมูล</Button>}>
        <Facts items={[
          ['รหัส', c.manpowerId], ['วันเริ่มงาน', formatLong(c.startDate)], ['ครบ 119 วัน', formatLong(probationEnd(c.startDate))], ['สถานที่', c.location],
          ['ประเภท', c.employment], ['หัวหน้า', c.managerName], ['Buddy', c.buddy ?? 'ยังไม่เลือก'], ['อีเมล', c.email], ['เบอร์โทร', c.phone],
          ['สถานะพนักงาน', employmentLabel(c)], ['อัตรากำลัง', seatLabel(c)],
        ]} />
      </Section>
      <Box sx={{ display: 'grid', gap: 3 }}>
        <Section title="ที่พนักงานกรอกเพิ่ม" icon={AssignmentOutlined}>
          {p ? <Facts items={[['ชื่อเล่น', p.nickname], ['ที่อยู่', p.address], ['ติดต่อฉุกเฉิน', `${p.emergencyName} ${p.emergencyPhone}`], ['เลขบัญชี', p.bankAccount], ['ไซซ์เสื้อ', p.shirtSize], ['เบอร์รองเท้า', p.shoeSize || 'ไม่ระบุ'], ['ทะเบียนรถ', p.carPlate || 'ไม่ใช้ที่จอด']]} />
            : <Typography color="text.secondary">พนักงานยังไม่ได้กรอก</Typography>}
        </Section>
        <Section title="ลิงก์เชิญ" icon={LinkOutlined}>
          {c.inviteAccepted ? <Typography>พนักงานยืนยันตัวตนแล้ว</Typography> : !isActive(c) ? <Typography>ปิดใช้แล้ว</Typography> : (
            <><Typography sx={{ overflowWrap: 'anywhere', mb: 1.5 }}>{link}</Typography><Button variant="outlined" onClick={() => run(navigator.clipboard.writeText(link), 'คัดลอกลิงก์แล้ว')}>คัดลอกลิงก์</Button><Button sx={{ ml: 1 }} onClick={() => run(service.resendInvite(c.id), 'ส่งอีเมลเชิญใหม่แล้ว ลิงก์เดิมใช้ไม่ได้')}>ส่งลิงก์ใหม่</Button></>
          )}
        </Section>
      </Box>
    </Box>
  );
}

function DocumentsTab({ c }: { c: OnboardingCase }) {
  const policies = usePolicies();
  const toReview = tabAlerts(c, useToday()).documents - Number(isActive(c) && waitingForContract(c));
  const signed = c.documents.find((d) => d.type === 'contract')?.status === 'approved';
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { lg: '3fr 2fr' }, gap: 3, alignItems: 'start' }}>
      <Section title="เอกสารจากพนักงาน" icon={FolderOutlined} urgent={toReview > 0} count={`ผ่าน ${c.documents.filter((d) => d.status === 'approved').length}/${c.documents.length}`}>{c.documents.map((d) => <DocReview key={d.type} c={c} doc={d} />)}</Section>
      <Box sx={{ display: 'grid', gap: 3 }}>
        <Section title="สัญญาจ้างฉบับให้เซ็น" icon={DescriptionOutlined} urgent={isActive(c) && waitingForContract(c)}>
          <Typography color="text.secondary" sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>{c.contractFile?.name ?? 'ยังไม่แนบ พนักงานจะส่งสัญญาไม่ได้จนกว่าจะมีไฟล์นี้'}</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {isActive(c) && !signed && <UploadFile primary={!c.contractFile} label="แนบสัญญาจ้างฉบับให้เซ็น" success="แนบสัญญาแล้ว พนักงานดาวน์โหลดได้" onFile={(f) => service.issueContract(c.id, f)}>{c.contractFile ? 'เปลี่ยนไฟล์' : 'แนบไฟล์'}</UploadFile>}
            {c.contractFile && <ViewFile caseId={c.id} kind="contractToSign" label="สัญญาจ้างฉบับให้เซ็น" />}
          </Box>
        </Section>
        <Section title="การยอมรับนโยบาย" icon={PolicyOutlined}>
          {c.policies.map((p) => (
            <Row key={p.policyId}><Box sx={{ flex: '1 1 160px' }}><Typography>{policies.find((x) => x.id === p.policyId)?.title}</Typography><Typography variant="body2" color="text.secondary">เวอร์ชัน {p.version}</Typography></Box>
              {p.acceptedOn ? <Pill tone="good">ยอมรับ {formatShort(p.acceptedOn)}</Pill> : <Pill tone="quiet">ยังไม่ยอมรับ</Pill>}</Row>
          ))}
        </Section>
      </Box>
    </Box>
  );
}

function TrainingTab({ c }: { c: OnboardingCase }) {
  const courses = useCourses();
  return (
    <Section title="ประวัติการอบรม" icon={AutoStoriesOutlined}>
      {c.tasks.filter((t) => t.training).map((t) => {
        const quiz = c.quizzes.find((q) => q.courseId === t.courseId);
        return (
          <Row key={t.id}>
            <Box sx={{ flex: '1 1 220px' }}><Typography>{courses.find((x) => x.id === t.courseId)?.title ?? t.title}</Typography>
              <Typography variant="body2" color="text.secondary">{quiz ? `คะแนนล่าสุด ${quiz.score}/${quiz.total} · ทำ ${quiz.attempts} ครั้ง · ${formatShort(quiz.on)}` : t.courseId ? 'ยังไม่ทำแบบทดสอบ' : 'เจ้าหน้าที่บันทึกผล'}</Typography></Box>
            <Pill tone={t.status === 'done' ? 'good' : 'quiet'}>{t.status === 'done' ? 'ผ่าน' : 'ยังไม่ผ่าน'}</Pill>
          </Row>
        );
      })}
    </Section>
  );
}

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const c = useCases().find((x) => x.id === id);
  const today = useToday();
  const run = useAction();
  const router = useRouter();
  const param = useSearchParams().get('tab');
  const tab: TabId = param && param in TABS ? (param as TabId) : 'info';
  const [editing, setEditing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [newDate, setNewDate] = useState<string | null>(null);
  if (!c) return <PageTitle sub="ลิงก์อาจไม่ถูกต้อง">ไม่พบพนักงานคนนี้</PageTitle>;

  const progress = caseProgress(c);
  const tasks = taskProgress(c.tasks);
  const late = c.tasks.filter((t) => isOverdue(t, today)).length;
  const blocked = c.tasks.filter((t) => t.status === 'blocked').length;
  const alerts: Partial<Record<TabId, number>> = tabAlerts(c, today);
  const lessons = c.tasks.filter((t) => t.courseId && t.status !== 'cancelled');
  const passed = lessons.filter((t) => t.status === 'done').length;
  const slow = goalsWith(c, today, 'late', 'quiet', 'blocked').length;
  const matters = toAnswer(c, 'hr').length + unresolvedIssues(c).length;
  const tabOf = (t: TabId) => `/hr/people/${c.id}?tab=${t}`;
  const history = <Section title="ประวัติ" icon={HistoryOutlined}>{c.log.map((l, i) => <Row key={c.log.length - i} sx={{ py: 1 }}><Box><Typography>{l.text}</Typography><Typography variant="body2" color="text.secondary">{formatShort(l.on)} · {l.by}</Typography></Box></Row>)}</Section>;
  return (
    <>
      <Card sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
          <Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5 }}><Typography variant="h1">{c.name}</Typography><CasePill status={caseStatus(c)} /></Box>
            <Typography color="text.secondary">{c.position} · {c.orgUnit}</Typography>
          </Box>
          {!c.checkedInOn && isActive(c) && (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button variant="outlined" onClick={() => setNewDate(c.startDate)}>เลื่อนวันเริ่มงาน</Button>
              <Button color="error" onClick={() => setCancelling(true)}>ยกเลิกการเริ่มงาน</Button>
            </Box>
          )}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { sm: 'auto 1fr' }, columnGap: 5, rowGap: 1.5, alignItems: 'center', mt: 2.5, pt: 2.5, borderTop: 1, borderColor: 'divider' }}>
          <Typography><b>เริ่มงาน {formatLong(c.startDate)}</b>{isActive(c) && ` · ${relativeLabel(c.startDate, today)}`}</Typography>
          {c.reviewedOn && !c.cancelledOn && <ProgressBar value={progress} label="ความคืบหน้ารวม" text={`เสร็จ ${progress.done} จาก ${progress.total} รายการ`} />}
        </Box>
      </Card>

      {!c.reviewedOn ? (
        <Box sx={{ display: 'grid', gap: 3 }}>{isActive(c) && <ReviewPanel c={c} onEdit={() => setEditing(true)} />}{history}</Box>
      ) : (
        <>
          <Stats items={[
            { label: 'ช่วงตอนนี้', value: isActive(c) ? phaseTitle(currentPhase(c, today)) : 'ปิดแล้ว', hint: employmentLabel(c), icon: TimelineOutlined },
            { label: 'งานของทุกฝ่าย', value: `${tasks.done}/${tasks.total}`, hint: [late && `เกินกำหนด ${late} งาน`, blocked && `ติดปัญหา ${blocked} งาน`].filter(Boolean).join(' · ') || 'ไม่มีงานที่มีปัญหา', icon: ChecklistOutlined, href: tabOf('tasks'), alert: isActive(c) && late + blocked > 0 },
            { label: 'บทเรียน', value: `${passed}/${lessons.length}`, hint: 'บทที่ผ่านแล้ว', icon: AutoStoriesOutlined, href: tabOf('training') },
            { label: 'เรื่องค้าง', value: String(matters), unit: 'เรื่อง', hint: slow ? `งานจากหัวหน้าช้าหรือติด ${slow} งาน` : 'งานจากหัวหน้าเป็นไปตามแผน', icon: ForumOutlined, href: tabOf('followups'), alert: isActive(c) && matters + slow > 0 },
          ]} />
          <Tabs value={tab} onChange={(_, v: TabId) => router.replace(`/hr/people/${c.id}?tab=${v}`, { scroll: false })} variant="scrollable" allowScrollButtonsMobile aria-label="ส่วนของข้อมูล" sx={{ mb: 3, borderBottom: 1, borderColor: 'divider', '& .MuiTab-root.Mui-selected': { color: 'text.primary' } }}>
            {(Object.keys(TABS) as TabId[]).map((t) => <Tab key={t} value={t} label={<Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>{TABS[t]}<AlertCount count={alerts[t] ?? 0} /></Box>} sx={{ fontSize: 15, minWidth: 72 }} />)}
          </Tabs>
          {tab === 'info' && <InfoTab c={c} onEdit={() => setEditing(true)} />}
          {tab === 'tasks' && <TasksTab c={c} />}
          {tab === 'documents' && <DocumentsTab c={c} />}
          {tab === 'training' && <TrainingTab c={c} />}
          {tab === 'followups' && <FollowUpTab c={c} />}
          {tab === 'log' && history}
        </>
      )}

      {editing && <EmployeeDialog c={c} onClose={() => setEditing(false)} />}
      <ReasonDialog open={cancelling} title={`ยกเลิกการเริ่มงานของ ${c.name}`} label="เหตุผล" confirm="ยืนยันยกเลิก" onClose={() => setCancelling(false)} onSubmit={(r) => run(service.cancelCase(c.id, r), 'ยกเลิกการเริ่มงานแล้ว')} />
      <Dialog open={newDate !== null} onClose={() => setNewDate(null)} fullWidth maxWidth="xs">
        <DialogTitle>เลื่อนวันเริ่มงาน</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>กำหนดส่งของงานที่ยังไม่เสร็จจะเลื่อนตาม</Typography>
          <TextField fullWidth type="date" label="วันเริ่มงานใหม่" value={newDate ?? ''} onChange={(e) => setNewDate(e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: today } }} sx={{ mt: 1 }} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setNewDate(null)}>กลับ</Button><Button variant="contained" disabled={!newDate || newDate === c.startDate} onClick={async () => { if (newDate && (await run(service.changeStartDate(c.id, newDate), 'เลื่อนวันเริ่มงานแล้ว'))) setNewDate(null); }}>บันทึกวันใหม่</Button></DialogActions>
      </Dialog>
    </>
  );
}
