export type CaseStatus = "PREBOARDING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "SKIPPED" | "CANCELLED";
export type AssigneeRole = "HR" | "IT" | "GA" | "FINANCE" | "SAFETY" | "TRAINING" | "SUPERVISOR" | "BUDDY" | "NEW_HIRE";
export type EmploymentType = "PERMANENT" | "CONTRACT" | "INTERN";
export type WorkLocationType = "OFFICE" | "SITE";
export type Team = "HR" | "IT" | "GA" | "FINANCE" | "SAFETY" | "TRAINING";
export type JourneyStop = "D14" | "D7" | "DAY1" | "MONTH1" | "DAY119";
export type ProbationStatus = "PENDING" | "PASSED" | "FAILED" | "EXTENDED";
export type ActionType = "NONE" | "PROFILE_FORM" | "SELECT_BUDDY" | "SURVEY_WEEK1" | "SURVEY_DAY30" | "PROBATION_EVAL" | "ORIENTATION" | "PAYROLL_REVIEW" | "PARKING_REQUEST";
export type AttachmentCategory = "GENERAL" | "PHOTO" | "BANK_BOOK" | "ID_COPY";
export type SurveyKind = "PULSE" | "WEEK1" | "DAY30";
export type Bucket = "OVERDUE" | "TODAY" | "NEXT_7_DAYS" | "LATER" | "DONE";

export interface Me { kind: "staff" | "newhire"; employeeId?: string; name?: string; email?: string; roles: string[]; teams: Team[]; caseId?: string }

export interface CaseListItem {
  id: string; employeeId: string; fullNameTh: string; fullNameEn?: string; positionName: string; departmentCode: string; departmentName?: string;
  employmentType: EmploymentType; workLocationType: WorkLocationType; startDate: string; daysToStart: number; status: CaseStatus; progressPercent: number;
  day1Ready: boolean; siteReady?: boolean | null; overdueTasks: number; supervisorName?: string; supervisorMissing: boolean; buddyName?: string; stop: JourneyStop;
}
export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

export interface Attachment { id: string; fileName: string; contentType: string; sizeBytes: number; category: AttachmentCategory; uploadedBy: string; uploadedAt: string; purged: boolean }

export interface Task {
  id: string; caseId: string; title: string; description?: string; assigneeRole: AssigneeRole; assigneeEmployeeId?: string; assigneeName?: string; routedToHr: boolean;
  offsetDays: number; group: string; dueDate: string; isOverdue: boolean; isUrgent: boolean; status: TaskStatus; completedAt?: string; completedBy?: string; note?: string;
  requiresAttachment: boolean; isDay1Critical: boolean; isSiteSafetyGate: boolean; actionType: ActionType; isBlocked: boolean; blockedBy: string[];
  attachments: Attachment[]; canEdit: boolean;
}
export interface Person { employeeId?: string; name?: string; email?: string; position?: string; nickname?: string }
export interface Profile {
  nickname?: string; address?: string; emergencyContactName?: string; emergencyContactRelation?: string; emergencyContactPhone?: string;
  shirtSize?: string; shoeSize?: string; dietaryNote?: string; needsParking: boolean; vehiclePlate?: string; privacyAcceptedAt?: string; submittedAt?: string;
}
export interface Survey { id: string; kind: SurveyKind; stop: JourneyStop; moodScore: number; comment?: string; isAlert: boolean; createdAt: string; acknowledgedAt?: string }
export interface ProbationEvaluation { evaluatorName: string; workTargetScore: number; systemLearningScore: number; teamworkScore: number; disciplineScore: number; feedback?: string; decision: "PASS" | "EXTEND" | "FAIL"; evaluatedAt: string }

export interface CaseDetail {
  id: string; employeeId: string; titleTh?: string; firstNameTh: string; lastNameTh: string; firstNameEn?: string; lastNameEn?: string; gender?: string; email?: string; phone?: string;
  employmentType: EmploymentType; departmentCode: string; departmentName?: string; workLocationType: WorkLocationType; positionCode?: string; positionName: string;
  manpowerRequestId?: string; hiredAt?: string; startDate: string; daysToStart: number; status: CaseStatus; progressPercent: number; day1Ready: boolean; siteReadyAt?: string;
  usedFallbackTemplate: boolean; supervisorMissing: boolean; supervisor: Person; buddy?: Person; firstDayTime?: string; firstDayLocation?: string; firstDayMapUrl?: string;
  dressCode?: string; note?: string; cancelledReason?: string; probationStatus: ProbationStatus; probationEndDate?: string; stop: JourneyStop; profile?: Profile;
  tasks: Task[]; surveys: Survey[]; probationEvaluation?: ProbationEvaluation;
  permissions: { canEdit: boolean; canCancel: boolean; canAddTask: boolean; canSetBuddy: boolean; canEvaluateProbation: boolean };
}
export interface TimelineEntry { at: string; actor: string; action: string; entity: string; summary: string }
export interface MyTask { task: Task; caseName: string; positionName: string; departmentName?: string; startDate: string; workLocationType: WorkLocationType; bucket: Bucket }

export interface PreparedForYou { taskId: string; title: string; team: AssigneeRole; status: TaskStatus; dueDate: string; completedAt?: string; group: string }
export interface JourneyStopInfo { stop: JourneyStop; title: string; date: string; isCurrent: boolean; isPast: boolean; tasksTotal: number; tasksDone: number; mood?: number }
export interface Benefit { code: string; title: string; description: string; effectiveDate: string; isActive: boolean }
export interface NewHireHome {
  caseId: string; fullNameTh: string; nickname?: string; positionName: string; departmentName?: string; workLocationType: WorkLocationType; startDate: string;
  daysToStart: number; dayNumber: number; status: CaseStatus; stop: JourneyStop; progressPercent: number; day1Ready: boolean; siteReadyAt?: string;
  firstDayTime?: string; firstDayLocation?: string; firstDayMapUrl?: string; dressCode?: string; supervisor: Person; buddy?: Person; profile?: Profile;
  myTasks: Task[]; preparedForYou: PreparedForYou[]; journey: JourneyStopInfo[]; benefits: Benefit[]; surveys: Survey[]; pendingSurveys: string[];
  probationStatus: ProbationStatus; probationEndDate?: string;
}
export interface OrientationModule { id: string; code: string; title: string; summary: string; contentMarkdown: string; durationMinutes: number; completed: boolean }

export interface TemplateItem {
  id?: string | null; title: string; description?: string; assigneeRole: AssigneeRole; offsetDays: number; requiresAttachment: boolean; sortOrder: number;
  isDay1Critical: boolean; isSiteSafetyGate: boolean; actionType: ActionType; dependsOnItemIds?: string[] | null;
}
export interface Template {
  id: string; name: string; description?: string; employmentTypes: EmploymentType[]; departmentCodes: string[]; workLocationTypes: WorkLocationType[];
  isActive: boolean; isFallback: boolean; version: number; items: TemplateItem[]; updatedAt: string;
}
export interface PreviewItem { title: string; assigneeRole: AssigneeRole; offsetDays: number; dueDate: string; isUrgent: boolean; group: string; isDay1Critical: boolean; waitsFor: string[] }
export interface TeamMember { id: string; employeeId: string; email: string; displayName: string; team: Team; isActive: boolean; openTasks: number }
export interface DirectoryEntry { employeeId: string; displayName: string; email: string; departmentCode?: string; positionName?: string; nickname?: string }

export interface DashboardSummary {
  countsByStatus: Record<string, number>; overdueTasks: number; day1NotReady: number; startingSoon: CaseListItem[];
  overdueByTeam: { team: AssigneeRole; overdue: number; open: number; items: { taskId: string; caseId: string; title: string; caseName: string; dueDate: string; daysOverdue: number; assigneeName?: string }[] }[];
  alerts: { kind: string; caseId: string; caseName: string; message: string }[];
  moodByStop: { stop: JourneyStop; averageMood?: number | null; responses: number }[];
  teamSpeed: { team: AssigneeRole; averageDaysToClose?: number | null; closed: number }[];
  surveyAlerts: { surveyId: string; caseId: string; caseName: string; kind: SurveyKind; stop: JourneyStop; moodScore: number; comment?: string; createdAt: string }[];
}
