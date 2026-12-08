export type UserRole = 'student' | 'faculty' | 'admin';
export type StudentAccountStatus = 'active' | 'pending' | 'deactivated';

export interface InstitutionConfig {
  universityName: string;
  tagline: string;
  logoUrl: string;
  academicTerm: string;
  defaultSemesterTuition?: number;
  courseworkMinTuitionPercent?: number;
  examMinTuitionPercent?: number;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  regNumber?: string;
  department?: string;
  yearOfStudy?: string;
  semester?: string;
  accountStatus?: StudentAccountStatus;
  photoUrl?: string;
  shareDirectoryProfile: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateSettings {
  uid: string;
  email?: string;
  phone?: string;
  emailAlerts: boolean;
  pushMaterials: boolean;
  pushAbsence: boolean;
  pushEvents: boolean;
  showInClassAnalytics: boolean;
  updatedAt?: unknown;
}

export interface StudentRosterEntry {
  id: string;
  regNumber: string;
  fullName: string;
  department: string;
  yearOfStudy?: string;
  semester: string;
  assignedCourseIds: string[];
  claimedUid: string;
  accountStatus?: StudentAccountStatus;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FacultyRegistryEntry {
  id: string;
  email: string;
  fullName?: string;
  department?: string;
  assignedRole: 'admin' | 'faculty';
  authorizedBy: string;
  createdAt?: unknown;
}

export type StudentFeedType = 'json_api' | 'csv_url';

export interface UniversityStudentLinkConfig {
  id: string;
  providerLabel: string;
  feedType: StudentFeedType;
  endpointUrl: string;
  regField: string;
  nameField: string;
  departmentField: string;
  yearField: string;
  semesterField: string;
  defaultCourseIds: string[];
  lastSyncCount: number;
  lastSyncedAt?: unknown;
  updatedBy: string;
  updatedAt?: unknown;
}

export interface ParsedStudentImportRow {
  regNumber: string;
  fullName: string;
  department: string;
  yearOfStudy: string;
  semester: string;
}

export interface AcademicSemester {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  institutionActive: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SemesterLifecycleStatus = 'open' | 'closed' | 'upcoming' | 'unscheduled';

export interface CourseUnit {
  id: string;
  code: string;
  title: string;
  department: string;
  semester: string;
  credits: number;
  scheduleDay: string;
  scheduleTime: string;
  room: string;
  zoomUrl?: string;
  lecturerUid: string;
  lecturerName: string;
  institutionActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enrollment {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  semester: string;
  scheduleDay: string;
  scheduleTime: string;
  room: string;
  zoomUrl?: string;
  lecturerUid: string;
  lecturerName: string;
  status: 'enrolled' | 'dropped';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AssessmentType = 'coursework' | 'exam' | 'quiz' | 'project';

export interface Assessment {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  lecturerUid: string;
  title: string;
  type: AssessmentType;
  maxScore: number;
  weightPercent: number;
  dueDate: string;
  description?: string;
  minTuitionPercent?: number;
  allowAnswerSheetDownload?: boolean;
  allowCopyPaste?: boolean;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface GradeRecord {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  assessmentId: string;
  assessmentTitle: string;
  assessmentType: AssessmentType;
  lecturerUid: string;
  score: number;
  maxScore: number;
  participationScore: number;
  remarks?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export interface AttendanceRecord {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  courseId: string;
  courseCode: string;
  lecturerUid: string;
  sessionDate: string;
  weekNumber: number;
  status: AttendanceStatus;
  participationPoints: number;
  checkInMethod?: 'lecturer' | 'zoom_live';
  arrivalTime?: string;
  departureTime?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MaterialCategory = 'lecture_notes' | 'slides' | 'syllabus' | 'lab_guide' | 'reading';

export interface CourseMaterial {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  lecturerUid: string;
  lecturerName: string;
  title: string;
  category: MaterialCategory;
  description?: string;
  resourceUrl?: string;
  fileName?: string;
  fileDataUrl?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  published: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type StudyGroupMeetingMode = 'online' | 'in_person';

export interface StudyGroup {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitle: string;
  topic: string;
  description?: string;
  sessionDate: string;
  sessionTime: string;
  meetingMode: StudyGroupMeetingMode;
  meetingLink?: string;
  location?: string;
  creatorUid: string;
  creatorName: string;
  creatorRegNumber?: string;
  maxMembers: number;
  memberUids: string[];
  memberNames: string[];
  status: 'open' | 'full' | 'archived';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DirectMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  recipientUid: string;
  recipientName: string;
  participantUids: string[];
  courseCode?: string;
  subject: string;
  body: string;
  read: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type EventCategory =
  | 'academic'
  | 'registration'
  | 'examination'
  | 'holiday'
  | 'seminar'
  | 'campus_life'
  | 'deadline';

export interface CampusEvent {
  id: string;
  title: string;
  category: EventCategory;
  eventDate: string;
  endDate?: string;
  location: string;
  description?: string;
  authorUid: string;
  authorName: string;
  isCampusWide: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type NotificationType = 'material' | 'absence' | 'assessment' | 'event' | 'message';

export interface UserNotification {
  id: string;
  recipientUid: string;
  type: NotificationType;
  title: string;
  message: string;
  courseCode?: string;
  read: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MissedClassSummary {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  lecturerUid: string;
  courseId: string;
  courseCode: string;
  sessionDate: string;
  subject: string;
  summaryBody: string;
  dispatchStatus: 'sent_smtp' | 'queued_in_app';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type PaymentMethod = 'mobile_money' | 'bank_transfer' | 'card' | 'bursar_voucher';

export interface TuitionAccount {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  semester: string;
  totalTuitionFee: number;
  amountPaid: number;
  paidPercent: number;
  manualApprovalOverride: boolean;
  updatedAt?: unknown;
}

export interface TuitionPayment {
  id: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  semester: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  referenceCode: string;
  status: 'verified' | 'pending_verification' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssessmentSubmission {
  id: string;
  assessmentId: string;
  courseId: string;
  courseCode: string;
  lecturerUid: string;
  studentUid: string;
  studentRegNumber: string;
  studentName: string;
  yearOfStudy: string;
  semester: string;
  answerText: string;
  submittedAt?: unknown;
  updatedAt?: unknown;
}

export function getAssessmentApprovalStatus(
  assessment: Assessment,
  tuitionAccount: TuitionAccount | null,
  institution: InstitutionConfig
): { approved: boolean; requiredPercent: number; paidPercent: number; reason: string } {
  const defaultReq =
    assessment.type === 'exam'
      ? institution.examMinTuitionPercent ?? 80
      : institution.courseworkMinTuitionPercent ?? 50;
  const requiredPercent =
    typeof assessment.minTuitionPercent === 'number' ? assessment.minTuitionPercent : defaultReq;
  const paidPercent = tuitionAccount ? tuitionAccount.paidPercent : 0;

  if (tuitionAccount?.manualApprovalOverride) {
    return {
      approved: true,
      requiredPercent,
      paidPercent,
      reason: 'Approved by University Administration',
    };
  }
  if (requiredPercent <= 0 || paidPercent >= requiredPercent) {
    return {
      approved: true,
      requiredPercent,
      paidPercent,
      reason:
        requiredPercent <= 0
          ? 'Approved (No minimum tuition requirement)'
          : `Approved · Tuition paid (${paidPercent}%) meets the ${requiredPercent}% term`,
    };
  }
  return {
    approved: false,
    requiredPercent,
    paidPercent,
    reason: `Not Approved · Requires ${requiredPercent}% tuition paid (currently ${paidPercent}%)`,
  };
}

export interface ProgrammeDefinition {
  code: string;
  name: string;
  faculty: string;
}

export interface FacultyDefinition {
  id: string;
  name: string;
  programmes: Array<{ code: string; name: string }>;
}

export const UNIVERSITY_FACULTIES: FacultyDefinition[] = [
  {
    id: 'science_technology',
    name: 'Faculty of Science & Technology',
    programmes: [
      { code: 'BAIT', name: 'Bachelor of Information Technology' },
      { code: 'BRIM', name: 'Bachelor of Records & Information Management' },
      { code: 'BSTE', name: 'Bachelor of Science in Telecommunications Engineering' },
      { code: 'BSCE', name: 'Bachelor of Science in Computer Engineering' },
      { code: 'BCS', name: 'Bachelor of Cyber Security' },
      { code: 'BACS', name: 'Bachelor of Science in Computer Science' },
      { code: 'BSPH', name: 'Bachelor of Science in Public Health' },
      { code: 'BMRHI', name: 'Bachelor of Medical Records & Health Informatics' },
      { code: 'BIAD', name: 'Bachelor of Industrial Art & Design' },
      { code: 'DIT', name: 'Diploma in Information Technology' },
      { code: 'DMRHI', name: 'Diploma in Medical Records & Health Informatics' },
      { code: 'DSPH', name: 'Diploma of Science in Public Health' },
      { code: 'NDILD', name: 'National Diploma in Interior & Landscape Design' },
      { code: 'NDFD', name: 'National Diploma in Fashion & Design' },
      { code: 'NCICT', name: 'National Certificate in Communication & IT' },
      { code: 'NCFD', name: 'National Certificate in Fashion & Design' },
    ],
  },
  {
    id: 'business_administration',
    name: 'Faculty of Business Administration & Management',
    programmes: [
      { code: 'MBA', name: 'Masters of Business Administration & Management' },
      { code: 'BPSM', name: 'Bachelor of Procurement & Supply Chain Management' },
      { code: 'BBA', name: 'Bachelor of Business Administration' },
      { code: 'BMF', name: 'Bachelor of Microfinance & Co-operative Management' },
      { code: 'BHRM', name: 'Bachelor of Human Resource Management' },
      { code: 'BTHM', name: 'Bachelor of Tourism & Hospitality Management' },
      { code: 'BAEC', name: 'Bachelor of Economics' },
      { code: 'BSTAT', name: 'Bachelor of Statistics' },
      { code: 'DBA', name: 'Diploma in Business Administration' },
      { code: 'DTHM', name: 'Diploma in Tourism & Hospitality Management' },
      { code: 'NCBA', name: 'National Certificate in Business Administration' },
    ],
  },
  {
    id: 'education',
    name: 'Faculty of Education',
    programmes: [
      { code: 'MEAM', name: 'Masters of Education Administration & Management' },
      { code: 'PGDE', name: 'Postgraduate Diploma in Education' },
      { code: 'PGDELM', name: 'Postgraduate Diploma in Educational Leadership & Management' },
      { code: 'BAED', name: 'Bachelor of Education (Secondary) Arts' },
      { code: 'BEDP', name: 'Bachelor of Education – Primary (In-Service)' },
      { code: 'BEDS', name: 'Bachelor of Education – Secondary (In-Service)' },
      { code: 'DEP', name: 'Diploma in Education – Primary' },
      { code: 'HEAC', name: 'Higher Education Access Certificate' },
      { code: 'CELP', name: 'Certificate in English Language Proficiency' },
      { code: 'CUSL', name: 'Certificate in Uganda Sign Language & Communication' },
    ],
  },
  {
    id: 'arts_social_sciences',
    name: 'Faculty of Arts & Social Sciences',
    programmes: [
      { code: 'BAPA', name: 'Bachelor of Public Administration & Management' },
      { code: 'BADI', name: 'Bachelor of Diplomacy & International Relations' },
      { code: 'BMC', name: 'Bachelor of Mass Communication & Journalism' },
      { code: 'BASA', name: 'Bachelor of Social Work & Social Administration' },
      { code: 'BADS', name: 'Bachelor of Development Studies' },
      { code: 'DPA', name: 'Diploma in Public Administration & Management' },
      { code: 'DMC', name: 'Diploma in Mass Communication & Journalism' },
      { code: 'DSW', name: 'Diploma in Social Work & Social Administration' },
    ],
  },
];

export const ALL_PROGRAMMES: ProgrammeDefinition[] = UNIVERSITY_FACULTIES.flatMap((fac) =>
  fac.programmes.map((p) => ({
    code: p.code,
    name: p.name,
    faculty: fac.name,
  }))
);

export const PROGRAMME_BY_CODE: Record<string, ProgrammeDefinition> = Object.fromEntries(
  ALL_PROGRAMMES.map((p) => [p.code, p])
);

export function normalizeStudentRegNumber(regNumber: string): string {
  return regNumber.trim().toUpperCase();
}

export function extractProgrammeCodeFromReg(regNumber: string): string | null {
  const normalized = normalizeStudentRegNumber(regNumber);
  const match = normalized.match(/^([A-Z0-9]+)[/-](.+)$/);
  if (!match) return null;
  const code = match[1];
  const rest = match[2].trim();
  if (!rest || !PROGRAMME_BY_CODE[code]) return null;
  return code;
}

export function findProgrammeForReg(regNumber: string): ProgrammeDefinition | null {
  const code = extractProgrammeCodeFromReg(regNumber);
  if (code) return PROGRAMME_BY_CODE[code] || null;
  const normalized = normalizeStudentRegNumber(regNumber);
  const prefixMatch = normalized.match(/^([A-Z0-9]+)(?:[/-]|$)/);
  if (prefixMatch && PROGRAMME_BY_CODE[prefixMatch[1]]) {
    return PROGRAMME_BY_CODE[prefixMatch[1]];
  }
  return null;
}

export function isValidStudentRegNumber(regNumber: string): boolean {
  return extractProgrammeCodeFromReg(regNumber) !== null;
}

export function normalizeRegKey(regNumber: string): string {
  return regNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
}

export function regNumberToAuthEmail(regNumber: string): string {
  const clean = normalizeRegKey(regNumber).toLowerCase();
  return `stu_${clean}@student.portal.local`;
}

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function isValidFirestoreId(id: string): boolean {
  return /^[a-zA-Z0-9_\-]+$/.test(id) && id.length >= 1 && id.length <= 128;
}

export function formatSafeDate(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return '';
}

export function formatTimestampClock(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'object' && val !== null && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    const dt = (val as { toDate: () => Date }).toDate();
    return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
  }
  if (typeof val === 'string') {
    const parsed = new Date(val);
    if (!Number.isNaN(parsed.getTime())) {
      return `${String(parsed.getHours()).padStart(2, '0')}:${String(parsed.getMinutes()).padStart(2, '0')}`;
    }
  }
  return '';
}

export function isSafeHttpUrl(url: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeAvatarUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 150000;
  }
  return isSafeHttpUrl(trimmed);
}

export function isSafeDownloadUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (isSafeHttpUrl(trimmed)) return true;
  return (
    trimmed.length <= 550000 &&
    /^data:(application\/pdf|application\/zip|application\/msword|application\/vnd\.[a-zA-Z0-9.+-]+|text\/(plain|csv|markdown)|image\/(png|jpeg|jpg|webp|gif));base64,[a-zA-Z0-9+/=]+$/i.test(
      trimmed
    )
  );
}

export function formatFileSizeBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getSemesterLifecycle(
  sem: { startDate?: string; endDate?: string } | null | undefined,
  todayIso: string = getTodayIsoDate()
): { status: SemesterLifecycleStatus; label: string } {
  if (!sem || !sem.startDate || !sem.endDate) {
    return { status: 'unscheduled', label: 'Open' };
  }
  if (todayIso > sem.endDate) {
    return { status: 'closed', label: `Closed · Ended ${sem.endDate}` };
  }
  if (todayIso < sem.startDate) {
    return { status: 'upcoming', label: `Upcoming · Opens ${sem.startDate}` };
  }
  return { status: 'open', label: `Open · Ends ${sem.endDate}` };
}

export function resolveActiveSemester(
  semesters: AcademicSemester[],
  fallbackTerm: string,
  todayIso: string = getTodayIsoDate()
): { activeSemester: AcademicSemester | null; activeName: string; status: SemesterLifecycleStatus } {
  if (semesters.length === 0) {
    return { activeSemester: null, activeName: fallbackTerm, status: 'unscheduled' };
  }
  const sorted = [...semesters].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const openSem = sorted.find((s) => todayIso >= s.startDate && todayIso <= s.endDate);
  if (openSem) {
    return { activeSemester: openSem, activeName: openSem.name, status: 'open' };
  }
  const upcomingSem = sorted.find((s) => todayIso < s.startDate);
  if (upcomingSem) {
    return { activeSemester: upcomingSem, activeName: upcomingSem.name, status: 'upcoming' };
  }
  const lastClosed = sorted[sorted.length - 1];
  return { activeSemester: lastClosed, activeName: lastClosed.name, status: 'closed' };
}

export function doesModuleMatchProgramme(
  moduleDepartment: string,
  selectedProgramme: ProgrammeDefinition | null,
  selectedLabel?: string
): boolean {
  const modDept = moduleDepartment.trim().toLowerCase();
  if (!modDept || modDept === 'all programmes' || modDept === 'general' || modDept === 'all') {
    return true;
  }
  const targetName = (selectedProgramme?.name || selectedLabel || '').trim().toLowerCase();
  const targetCode = (selectedProgramme?.code || '').trim().toLowerCase();
  const targetFaculty = (selectedProgramme?.faculty || '').trim().toLowerCase();
  if (!targetName) return true;
  if (modDept === targetName || (targetCode && modDept === targetCode) || (targetFaculty && modDept === targetFaculty)) {
    return true;
  }
  // Support partial/short labels like "Computer Science" matching "Bachelor of Science in Computer Science"
  if (targetName.includes(modDept) || modDept.includes(targetName)) {
    return true;
  }
  return false;
}

export function sanitizeMoneyInput(raw: string): string {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  return normalized.replace(/^0+(?=\d)/, '');
}

export function resolveStudentAccountStatus(entry: {
  accountStatus?: StudentAccountStatus;
  claimedUid?: string;
}): StudentAccountStatus {
  if (entry.accountStatus === 'deactivated') return 'deactivated';
  if (entry.accountStatus === 'active') return 'active';
  if (entry.claimedUid && entry.claimedUid.trim().length > 0) return 'active';
  return 'pending';
}

export function findProgrammeByNameOrCode(nameOrCode?: string | null): ProgrammeDefinition | null {
  const target = (nameOrCode || '').trim().toLowerCase();
  if (!target) return null;
  const exact = ALL_PROGRAMMES.find(
    (p) => p.name.toLowerCase() === target || p.code.toLowerCase() === target
  );
  if (exact) return exact;
  return ALL_PROGRAMMES.find((p) => p.name.toLowerCase().includes(target)) || null;
}

export const ALL_WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export type WeekDayName = (typeof ALL_WEEK_DAYS)[number];

export function formatDateToIsoLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function normalizeScheduleDayName(raw: string): WeekDayName | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;
  for (const day of ALL_WEEK_DAYS) {
    if (clean === day.toLowerCase() || clean.startsWith(day.toLowerCase().slice(0, 3))) {
      return day;
    }
  }
  return null;
}

function parseSingleClockToMinutes(token: string): number | null {
  const match = token.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const ampm = match[3] ? match[3].toUpperCase() : null;
  if (Number.isNaN(hours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) return null;
  if (ampm === 'PM' && hours < 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + minutes;
}

export function formatMinutesToClock(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export interface ParsedScheduleRange {
  startMinutes: number;
  endMinutes: number;
  startLabel: string;
  endLabel: string;
}

export function parseScheduleTimeRange(scheduleTime: string): ParsedScheduleRange | null {
  const clean = scheduleTime.trim();
  if (!clean) return null;
  const parts = clean.split(/\s*(?:-|–|—|\bto\b)\s*/i);
  if (parts.length < 2) return null;
  const startMinutes = parseSingleClockToMinutes(parts[0]);
  const endMinutes = parseSingleClockToMinutes(parts[1]);
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return null;
  return {
    startMinutes,
    endMinutes,
    startLabel: formatMinutesToClock(startMinutes),
    endLabel: formatMinutesToClock(endMinutes),
  };
}

export interface WeekDayInfo {
  dayName: WeekDayName;
  shortDay: string;
  isoDate: string;
  dateObj: Date;
}

export function getWeekDates(referenceDate: Date = new Date()): WeekDayInfo[] {
  const base = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  const jsDay = base.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const monday = new Date(base.getFullYear(), base.getMonth(), base.getDate() + diffToMonday);

  return ALL_WEEK_DAYS.map((dayName, idx) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
    return {
      dayName,
      shortDay: dayName.slice(0, 3),
      isoDate: formatDateToIsoLocal(d),
      dateObj: d,
    };
  });
}

export function resolveAcademicWeekNumber(
  targetDate: Date = new Date(),
  activeSemester?: Pick<AcademicSemester, 'startDate' | 'endDate'> | null
): number {
  const cleanTarget = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  if (activeSemester?.startDate) {
    const [y, m, d] = activeSemester.startDate.split('-').map(Number);
    if (y && m && d) {
      const start = new Date(y, m - 1, d);
      const diffDays = Math.floor((cleanTarget.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays >= 0) {
        return Math.max(1, Math.min(52, Math.floor(diffDays / 7) + 1));
      }
    }
  }
  const jan1 = new Date(cleanTarget.getFullYear(), 0, 1);
  const diff = Math.floor((cleanTarget.getTime() - jan1.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(52, Math.floor(diff / 7) + 1));
}

export type LectureWindowState = 'upcoming' | 'live' | 'expired' | 'unscheduled';

export interface LectureWindowStatus {
  state: LectureWindowState;
  startLabel: string;
  endLabel: string;
  message: string;
}

export function getLectureSessionWindowStatus(
  scheduleDay: string,
  scheduleTime: string,
  targetIsoDate: string,
  now: Date = new Date()
): LectureWindowStatus {
  const range = parseScheduleTimeRange(scheduleTime);
  if (!range) {
    return {
      state: 'unscheduled',
      startLabel: '',
      endLabel: '',
      message: 'Lecture hours not parsed cleanly. Contact your lecturer.',
    };
  }
  const todayIso = formatDateToIsoLocal(now);
  const dayLabel = normalizeScheduleDayName(scheduleDay) || scheduleDay;

  if (targetIsoDate < todayIso) {
    return {
      state: 'expired',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message: `This lecture (${dayLabel} ${range.startLabel}–${range.endLabel}) has already ended and is closed.`,
    };
  }
  if (targetIsoDate > todayIso) {
    return {
      state: 'upcoming',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message: `Lecture is locked until ${targetIsoDate} at ${range.startLabel}.`,
    };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  if (nowMinutes < range.startMinutes) {
    return {
      state: 'upcoming',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message: `Lecture is closed until its scheduled start time (${range.startLabel}).`,
    };
  }
  if (nowMinutes >= range.endMinutes) {
    return {
      state: 'expired',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message: `Lecture expired at ${range.endLabel}. This scheduled session (${range.startLabel}–${range.endLabel}) is now closed.`,
    };
  }
  return {
    state: 'live',
    startLabel: range.startLabel,
    endLabel: range.endLabel,
    message: `Live session open until ${range.endLabel}.`,
  };
}

export type LectureCardStatusLabel = 'Locked' | 'Join Zoom' | 'Expired';

export interface LectureRealTimeStatus extends LectureWindowStatus {
  statusLabel: LectureCardStatusLabel;
  durationMinutes: number;
  secondsUntilStart: number;
  secondsRemaining: number;
  secondsSinceEnd: number;
  progressPercent: number;
  timerText: string;
}

export function formatCountdownDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safe / 86400);
  const hours = Math.floor((safe % 86400) / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  if (hours > 0) {
    return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(mins)}m ${pad(secs)}s`;
}

export function getLectureRealTimeStatus(
  scheduleDay: string,
  scheduleTime: string,
  targetIsoDate: string,
  now: Date = new Date()
): LectureRealTimeStatus {
  const base = getLectureSessionWindowStatus(scheduleDay, scheduleTime, targetIsoDate, now);
  const range = parseScheduleTimeRange(scheduleTime);

  if (!range || !/^\d{4}-\d{2}-\d{2}$/.test(targetIsoDate)) {
    return {
      ...base,
      statusLabel: 'Locked',
      durationMinutes: 0,
      secondsUntilStart: 0,
      secondsRemaining: 0,
      secondsSinceEnd: 0,
      progressPercent: 0,
      timerText: 'Schedule time pending',
    };
  }

  const [y, m, d] = targetIsoDate.split('-').map(Number);
  const startDate = new Date(y, m - 1, d, Math.floor(range.startMinutes / 60), range.startMinutes % 60, 0, 0);
  const endDate = new Date(y, m - 1, d, Math.floor(range.endMinutes / 60), range.endMinutes % 60, 0, 0);

  const nowMs = now.getTime();
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const durationMinutes = Math.max(1, range.endMinutes - range.startMinutes);

  if (nowMs < startMs) {
    const secondsUntilStart = Math.max(1, Math.ceil((startMs - nowMs) / 1000));
    return {
      state: 'upcoming',
      statusLabel: 'Locked',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message:
        formatDateToIsoLocal(now) === targetIsoDate
          ? `Lecture is locked until its scheduled start time (${range.startLabel}).`
          : `Lecture is locked until ${targetIsoDate} at ${range.startLabel}.`,
      durationMinutes,
      secondsUntilStart,
      secondsRemaining: 0,
      secondsSinceEnd: 0,
      progressPercent: 0,
      timerText: `Opens in ${formatCountdownDuration(secondsUntilStart)}`,
    };
  }

  if (nowMs >= endMs) {
    const secondsSinceEnd = Math.max(0, Math.floor((nowMs - endMs) / 1000));
    return {
      state: 'expired',
      statusLabel: 'Expired',
      startLabel: range.startLabel,
      endLabel: range.endLabel,
      message: `Lecture expired at ${range.endLabel} on ${targetIsoDate}. This scheduled session (${range.startLabel}–${range.endLabel}) is now closed.`,
      durationMinutes,
      secondsUntilStart: 0,
      secondsRemaining: 0,
      secondsSinceEnd,
      progressPercent: 100,
      timerText:
        secondsSinceEnd < 86400
          ? `Ended ${formatCountdownDuration(secondsSinceEnd)} ago`
          : `Closed ${targetIsoDate} at ${range.endLabel}`,
    };
  }

  const totalSpanMs = Math.max(1000, endMs - startMs);
  const secondsRemaining = Math.max(1, Math.ceil((endMs - nowMs) / 1000));
  const progressPercent = Math.min(100, Math.max(0, ((nowMs - startMs) / totalSpanMs) * 100));

  return {
    state: 'live',
    statusLabel: 'Join Zoom',
    startLabel: range.startLabel,
    endLabel: range.endLabel,
    message: `Live session open until ${range.endLabel}.`,
    durationMinutes,
    secondsUntilStart: 0,
    secondsRemaining,
    secondsSinceEnd: 0,
    progressPercent,
    timerText: `Ends in ${formatCountdownDuration(secondsRemaining)}`,
  };
}

export function getOccurrencesOfWeekdayInMonth(
  year: number,
  month: number,
  dayName: string,
  semesterBounds?: { startDate?: string; endDate?: string } | null
): string[] {
  const normalizedDay = normalizeScheduleDayName(dayName);
  if (!normalizedDay) return [];
  const weekdayJsIndexMap: Record<WeekDayName, number> = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };
  const targetJsDay = weekdayJsIndexMap[normalizedDay];
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const out: string[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, month, d);
    if (dt.getDay() !== targetJsDay) continue;
    const iso = formatDateToIsoLocal(dt);
    if (semesterBounds?.startDate && iso < semesterBounds.startDate) continue;
    if (semesterBounds?.endDate && iso > semesterBounds.endDate) continue;
    out.push(iso);
  }
  return out;
}



