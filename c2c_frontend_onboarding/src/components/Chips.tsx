import { Chip, Tooltip } from "@mui/material";
import CheckCircle from "@mui/icons-material/CheckCircle";
import Schedule from "@mui/icons-material/Schedule";
import Engineering from "@mui/icons-material/Engineering";
import type { AssigneeRole, CaseStatus, TaskStatus } from "@/lib/types";
import { caseStatusColor, caseStatusLabel, roleColor, roleLabel, taskStatusLabel } from "@/lib/format";

export const CaseStatusChip = ({ status }: { status: CaseStatus }) =>
  <Chip size="small" label={caseStatusLabel[status]} color={caseStatusColor[status]} variant={status === "CANCELLED" ? "outlined" : "filled"} />;

export const RoleChip = ({ role, small }: { role: AssigneeRole; small?: boolean }) =>
  <Chip size="small" label={roleLabel[role]} sx={{ bgcolor: `${roleColor[role]}18`, color: roleColor[role], height: small ? 20 : 24, fontSize: small ? 11 : 12 }} />;

export function TaskStatusChip({ status, overdue }: { status: TaskStatus; overdue?: boolean }) {
  if (overdue && (status === "TODO" || status === "IN_PROGRESS")) return <Chip size="small" color="error" label="เลยกำหนด" />;
  const color = status === "DONE" ? "success" : status === "IN_PROGRESS" ? "info" : "default";
  return <Chip size="small" color={color} variant={status === "TODO" ? "outlined" : "filled"} label={taskStatusLabel[status]} />;
}

export const Day1Chip = ({ ready }: { ready: boolean }) => (
  <Tooltip title="งานสำคัญวันแรก (อุปกรณ์ บัญชี บัตร ที่นั่ง) เสร็จครบหรือยัง">
    <Chip size="small" icon={ready ? <CheckCircle /> : <Schedule />} color={ready ? "success" : "warning"} variant={ready ? "filled" : "outlined"} label={ready ? "Day-1 Ready" : "Day-1 ยังไม่พร้อม"} />
  </Tooltip>
);

export const SiteChip = ({ ready }: { ready?: boolean | null }) => ready == null ? null : (
  <Tooltip title="ด่านความปลอดภัยไซต์: อบรม จป. + รับ PPE ครบก่อนลงไซต์">
    <Chip size="small" icon={<Engineering />} color={ready ? "success" : "error"} variant={ready ? "filled" : "outlined"} label={ready ? "Site Ready" : "ยังลงไซต์ไม่ได้"} />
  </Tooltip>
);
