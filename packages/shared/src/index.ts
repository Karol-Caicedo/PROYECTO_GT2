export const ROLES = ['SUPER_ADMIN', 'CAREER_ADMIN', 'STUDENT'] as const;
export type Role = (typeof ROLES)[number];

export function isAdminRole(role: Role | string): boolean {
  return role === 'SUPER_ADMIN' || role === 'CAREER_ADMIN';
}

export const USER_STATUSES = ['ACTIVE', 'DISABLED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const CRITERIA_STATUSES = [
  'UNREVIEWED',
  'IN_REVIEW',
  'MET',
  'NOT_MET',
  'DISCARDED',
] as const;
export type CriteriaStatus = (typeof CRITERIA_STATUSES)[number];

export const APPLICATION_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const APPLICATION_EVENT_TYPES = [
  'SUBMITTED',
  'CRITERIA_IN_REVIEW',
  'CRITERIA_MET',
  'CRITERIA_NOT_MET',
  'AUTO_DISCARDED',
  'STATUS_CHANGED',
] as const;
export type ApplicationEventType = (typeof APPLICATION_EVENT_TYPES)[number];

export const DOCUMENT_TYPES = [
  'EXTENDED_TRANSCRIPT',
  'CURRENT_SCHEDULE',
  'RESUME',
] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];

export const AUDIT_ACTIONS = [
  'USER_DISABLED',
  'USER_ENABLED',
  'ADMIN_BOOTSTRAPPED',
  'ADMIN_BOOTSTRAP_RESET',
  'SMTP_CONNECTION_CREATED',
  'SMTP_CONNECTION_UPDATED',
  'SMTP_CONNECTION_DELETED',
  'OUTGOING_EMAIL_SENT',
  'OUTGOING_EMAIL_FAILED',
  'USERS_IMPORTED',
  'EXPORT_PERFORMED',
  'CATALOG_IMPORTED',
  'CATALOG_STATUS_CHANGED',
  'CAREER_SCOPE_CHANGED',
  'ROLE_CHANGED',
  'STUDENT_CAREER_CHANGED',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;
export const PASSWORD_POLICY_DESCRIPTION =
  'Mínimo 10 caracteres, máximo 128, con al menos una mayúscula, una minúscula y un número.';

export function validatePasswordPolicy(password: string): string[] {
  const errors: string[] = [];

  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.push(
      `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`,
    );
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    errors.push(
      `La contraseña no puede superar los ${PASSWORD_MAX_LENGTH} caracteres.`,
    );
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('La contraseña debe incluir al menos una mayúscula.');
  }

  if (!/[a-z]/.test(password)) {
    errors.push('La contraseña debe incluir al menos una minúscula.');
  }

  if (!/\d/.test(password)) {
    errors.push('La contraseña debe incluir al menos un número.');
  }

  return errors;
}

export interface CareerSummary {
  id: string;
  name: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  code: string;
  studentCode: string | null;
  adminCode: string | null;
  status: UserStatus;
  career: CareerSummary | null;
  careerIds: string[];
  careers: CareerSummary[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  user: AuthUser;
}

export interface CsrfResponse {
  csrfToken: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface MessageResponse {
  message: string;
}

export interface CreateUserRequest {
  role: Role;
  code: string;
  fullName: string;
  email: string;
  password: string;
  careerId?: string | null;
  careerIds?: string[];
}

export interface UpdateUserRequest {
  code?: string;
  fullName?: string;
  email?: string;
  password?: string;
  careerId?: string | null;
}

export interface UpdateUserScopesRequest {
  careerIds: string[];
}

export interface UpdateUserRoleRequest {
  role: Role;
  careerIds?: string[];
  careerId?: string | null;
}

export interface VacancySummary {
  id: string;
  companyName: string;
  description: string;
  careerId: string;
  careerName?: string;
  closesAt: string | null;
  slots: number | null;
  approvedCount: number;
  isClosed: boolean;
  slotsFull: boolean;
  isArchived: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateVacancyRequest {
  companyName: string;
  description: string;
  careerId: string;
  closesAt?: string | null;
  slots?: number | null;
}

export interface UpdateVacancyRequest {
  companyName?: string;
  description?: string;
  closesAt?: string | null;
  slots?: number | null;
}

export interface DocumentSummary {
  id: string;
  type: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export const ACTIVE_SELECTION_LOCK_MESSAGE =
  'Has sido seleccionado por una empresa para realizar una pasantía. Por esta razón, no puedes postularte a otras vacantes mientras tu selección se encuentre vigente';

export const DEFAULT_STATUS_MESSAGES: Record<ApplicationStatus, string> = {
  PENDING:
    'Tu hoja de vida fue enviada a la empresa, esperamos pronta respuesta.',
  APPROVED: 'Felicidades, fuiste contratad@.',
  REJECTED:
    'Fuiste rechaz@ por la empresa, sin embargo conservaremos tu hoja de vida para futuras vacantes.',
};

export const DISCARDED_BY_OTHER_SELECTION_MESSAGE =
  'Ya fuiste seleccionad@ para enviar tu hoja de vida a otra empresa, por eso esta postulación queda descartada.';

export const CRITERIA_NOT_MET_MESSAGE =
  'No fuiste seleccionad@ con respecto a los demás postulantes. Conservaremos tu hoja de vida para futuras vacantes.';

export const CRITERIA_IN_REVIEW_MESSAGE =
  'Los documentos adjuntos se encuentran en revisión.';

export type AdminApplicationView =
  | 'UNREVIEWED'
  | 'MET'
  | 'APPROVED'
  | 'REJECTED';

export const ADMIN_APPLICATION_SORTS = [
  'created_asc',
  'average_desc',
  'average_asc',
] as const;
export type AdminApplicationSort = (typeof ADMIN_APPLICATION_SORTS)[number];

export const REALTIME_TOPICS = [
  'applications',
  'vacancies',
  'users',
  'follow-ups',
] as const;
export type RealtimeTopic = (typeof REALTIME_TOPICS)[number];

export interface RealtimeEventPayload {
  topic: RealtimeTopic;
  action: string;
  careerId?: string;
  timestamp: string;
}

export interface ApplicationEventSummary {
  id: string;
  eventType: ApplicationEventType;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  createdAt: string;
}

export interface ApplicationSummary {
  id: string;
  applicantCode: number;
  average: number;
  criteriaStatus: CriteriaStatus;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
  student: {
    id: string;
    code: string;
    fullName: string;
    email: string;
    career: CareerSummary;
  };
  vacancy: {
    id: string;
    companyName: string;
    description: string;
    isArchived: boolean;
  };
  documents: DocumentSummary[];
  events: ApplicationEventSummary[];
}

export interface PreviousSubmissionSummary {
  average: number;
  documents: DocumentSummary[];
}

export interface AvailableVacanciesResponse {
  hasActiveSelection: boolean;
  selectionLockMessage: string | null;
  vacancies: VacancySummary[];
  previousSubmission?: PreviousSubmissionSummary | null;
}

export interface ReviewCriteriaRequest {
  met: boolean;
  reason?: string;
}

export interface UpdateApplicationStatusRequest {
  status: ApplicationStatus;
  reason?: string;
}

export const SMTP_PRESETS = ['GMAIL', 'OUTLOOK', 'CUSTOM'] as const;
export type SmtpPreset = (typeof SMTP_PRESETS)[number];

export const OUTGOING_EMAIL_STATUSES = ['SENT', 'FAILED'] as const;
export type OutgoingEmailStatus = (typeof OUTGOING_EMAIL_STATUSES)[number];

export interface SmtpConnectionSummary {
  id: string;
  preset: SmtpPreset;
  host: string;
  port: number;
  username: string;
  senderName: string;
  lastVerifiedAt: string | null;
  lastUsedAt: string | null;
  updatedAt: string;
}

export interface SmtpConnectionStateResponse {
  configured: boolean;
  connection: SmtpConnectionSummary | null;
}

export interface UpsertSmtpConnectionRequest {
  preset: SmtpPreset;
  host?: string;
  port?: number;
  username: string;
  password?: string;
  senderName: string;
}

export interface OutgoingEmailAttachmentSummary {
  id: string;
  fileName: string;
  sizeBytes: number;
}

export interface OutgoingEmailSummary {
  id: string;
  recipients: string[];
  subject: string;
  body: string;
  status: OutgoingEmailStatus;
  errorMessage: string | null;
  createdAt: string;
  attachments: OutgoingEmailAttachmentSummary[];
}

export interface PaginatedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CsvImportPreviewRow {
  rowNumber: number;
  valid: boolean;
  fullName: string;
  email: string;
  code: string;
  role: Role;
  careerCode: string | null;
  errors: string[];
}

export interface CsvImportPreviewResponse {
  totalRows: number;
  validCount: number;
  errorCount: number;
  delimiter: ',' | ';';
  rows: CsvImportPreviewRow[];
}

export interface CsvImportConfirmResponse {
  importedCount: number;
  invitedCount: number;
}

export interface AdminStatsSummary {
  totalApplications: number;
  unreviewedCount: number;
  metCount: number;
  notMetCount: number;
  pendingDecisionCount: number;
  approvedCount: number;
  rejectedCount: number;
  activeVacanciesCount: number;
  openSlotsRemaining: number;
  hiringRatePercent: number;
  activeFollowUpsCount: number;
  endingSoonFollowUpsCount: number;
}

export interface AdminStatsByStatus {
  status: ApplicationStatus;
  count: number;
}

export interface AdminStatsByCareer {
  careerId: string;
  careerName: string;
  count: number;
  approvedCount: number;
}

export interface AdminStatsByVacancy {
  vacancyId: string;
  companyName: string;
  totalApplications: number;
  approvedCount: number;
  slots: number | null;
}

export interface AdminStatsResponse {
  summary: AdminStatsSummary;
  byStatus: AdminStatsByStatus[];
  byCareer: AdminStatsByCareer[];
  byVacancy: AdminStatsByVacancy[];
}

export const CATALOG_STATUSES = ['ACTIVE', 'ARCHIVED'] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const CATALOG_IMPORT_TYPES = ['careers'] as const;
export type CatalogImportType = (typeof CATALOG_IMPORT_TYPES)[number];

export type CatalogImportRowAction =
  | 'CREATE'
  | 'UPDATE'
  | 'UNCHANGED'
  | 'WARNING'
  | 'ERROR';

export interface CareerCatalogItem {
  id: string;
  code: string | null;
  name: string;
  status: CatalogStatus;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogImportPreviewRow {
  rowNumber: number;
  action: CatalogImportRowAction;
  code: string;
  name: string;
  careerCode: string | null;
  errors: string[];
  warnings: string[];
}

export interface CatalogImportPreviewResponse {
  type: CatalogImportType;
  delimiter: ',' | ';';
  totalRows: number;
  createCount: number;
  updateCount: number;
  unchangedCount: number;
  warningCount: number;
  errorCount: number;
  rows: CatalogImportPreviewRow[];
}

export interface CatalogImportConfirmResponse {
  type: CatalogImportType;
  createdCount: number;
  updatedCount: number;
  unchangedCount: number;
  skippedCount: number;
  errorRows: CatalogImportPreviewRow[];
}

export const FOLLOW_UP_ASSIGNED_FUNCTIONS_MAX_WORDS = 1000;
export const FOLLOW_UP_PERFORMANCE_MAX_WORDS = 3000;

export function countWords(value: string | null | undefined): number {
  if (!value) {
    return 0;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

const MS_PER_DAY = 86_400_000;

function parseIsoCalendarDayUtc(dateStr: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) {
    return null;
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  return Date.UTC(year, month - 1, day);
}

function getBogotaTodayUtc(referenceDate: Date): number {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(referenceDate);
  const year = Number(parts.find((p) => p.type === 'year')?.value ?? '1970');
  const month = Number(parts.find((p) => p.type === 'month')?.value ?? '1');
  const day = Number(parts.find((p) => p.type === 'day')?.value ?? '1');
  return Date.UTC(year, month - 1, day);
}

export function computeAgreementDuration(
  hiredAt: string,
  endsAt: string,
): string {
  const startUtc = parseIsoCalendarDayUtc(hiredAt);
  const endUtc = parseIsoCalendarDayUtc(endsAt);
  if (startUtc === null || endUtc === null || endUtc < startUtc) {
    return '';
  }

  if (endUtc === startUtc) {
    return '0 días';
  }

  const startDate = new Date(startUtc);
  const endDate = new Date(endUtc);
  const startYear = startDate.getUTCFullYear();
  const startMonth = startDate.getUTCMonth();
  const startDay = startDate.getUTCDate();
  const endYear = endDate.getUTCFullYear();
  const endMonth = endDate.getUTCMonth();

  const anchoredUtcForMonths = (monthsToAdd: number): number => {
    const targetMonthIndex = startMonth + monthsToAdd;
    const targetYear = startYear + Math.floor(targetMonthIndex / 12);
    const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
    const lastDayOfTargetMonth = new Date(
      Date.UTC(targetYear, normalizedMonth + 1, 0),
    ).getUTCDate();
    return Date.UTC(
      targetYear,
      normalizedMonth,
      Math.min(startDay, lastDayOfTargetMonth),
    );
  };

  let totalMonths = (endYear - startYear) * 12 + (endMonth - startMonth);
  let anchorUtc = anchoredUtcForMonths(totalMonths);
  if (anchorUtc > endUtc) {
    totalMonths -= 1;
    anchorUtc = anchoredUtcForMonths(totalMonths);
  }

  const days = Math.max(0, Math.round((endUtc - anchorUtc) / MS_PER_DAY));
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const parts: string[] = [];
  if (years > 0) {
    parts.push(`${years} ${years === 1 ? 'año' : 'años'}`);
  }
  if (months > 0) {
    parts.push(`${months} ${months === 1 ? 'mes' : 'meses'}`);
  }
  if (days > 0 || parts.length === 0) {
    parts.push(`${days} ${days === 1 ? 'día' : 'días'}`);
  }

  if (parts.length === 1) {
    return parts[0];
  }
  if (parts.length === 2) {
    return `${parts[0]} y ${parts[1]}`;
  }
  return `${parts[0]}, ${parts[1]} y ${parts[2]}`;
}

export interface FollowUpRemainingInfo {
  totalDays: number;
  remainingDays: number;
  label: string;
}

export function computeFollowUpRemaining(
  hiredAt: string,
  endsAt: string,
  referenceDate: Date = new Date(),
): FollowUpRemainingInfo {
  const startUtc = parseIsoCalendarDayUtc(hiredAt);
  const endUtc = parseIsoCalendarDayUtc(endsAt);
  if (startUtc === null || endUtc === null) {
    return { totalDays: 0, remainingDays: 0, label: 'Fechas inválidas' };
  }

  const totalDays = Math.max(0, Math.round((endUtc - startUtc) / MS_PER_DAY));
  const todayUtc = getBogotaTodayUtc(referenceDate);
  const effectiveStart = Math.max(todayUtc, startUtc);
  const diffFromToday = Math.round((endUtc - todayUtc) / MS_PER_DAY);
  const remainingDays = Math.max(0, Math.round((endUtc - effectiveStart) / MS_PER_DAY));

  if (diffFromToday < 0) {
    const overdue = Math.abs(diffFromToday);
    return {
      totalDays,
      remainingDays: 0,
      label: `Finalizado hace ${overdue} ${overdue === 1 ? 'día' : 'días'}`,
    };
  }

  if (diffFromToday === 0) {
    return {
      totalDays,
      remainingDays: 0,
      label: 'Finaliza hoy (0 días restantes)',
    };
  }

  if (todayUtc < startUtc) {
    return {
      totalDays,
      remainingDays: totalDays,
      label: `Faltan ${totalDays} ${totalDays === 1 ? 'día' : 'días'} para terminar`,
    };
  }

  return {
    totalDays,
    remainingDays,
    label: `Faltan ${remainingDays} ${remainingDays === 1 ? 'día' : 'días'} para terminar`,
  };
}

export interface HiredCandidateSummary {
  applicationId: string;
  applicantCode: number;
  studentCode: string;
  studentName: string;
  companyName: string;
  career: CareerSummary;
  hasFollowUp: boolean;
}

export interface ApplicantFollowUpSummary {
  id: string;
  applicationId: string;
  applicantCode: number;
  contractNumber: string;
  companyName: string;
  studentCode: string;
  studentName: string;
  career: CareerSummary;
  hiredAt: string;
  endsAt: string;
  agreementDuration: string;
  totalDays: number;
  remainingDays: number;
  remainingLabel: string;
  companyTutorName: string;
  companyEmail: string;
  facultyTutorName: string;
  facultyEmail: string;
  assignedFunctions: string;
  performance: string;
  performanceUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateApplicantFollowUpRequest {
  applicationId?: string;
  studentCode?: string;
  contractNumber: string;
  hiredAt: string;
  endsAt: string;
  agreementDuration?: string;
  companyTutorName: string;
  companyEmail: string;
  facultyTutorName: string;
  facultyEmail: string;
  assignedFunctions: string;
  performance: string;
}

export interface UpdateApplicantFollowUpRequest {
  contractNumber?: string;
  hiredAt?: string;
  endsAt?: string;
  agreementDuration?: string;
  companyTutorName?: string;
  companyEmail?: string;
  facultyTutorName?: string;
  facultyEmail?: string;
  assignedFunctions?: string;
  performance?: string;
}
