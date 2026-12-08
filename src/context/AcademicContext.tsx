import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  DEFAULT_STUDENT_PASSWORD,
  FIREBASE_CONSOLE_AUTH_URL,
  getProvisioningAuth,
  googleProvider,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
} from '../firebase';
import {
  clampStr,
  findProgrammeForReg,
  formatFileSizeBytes,
  getSemesterLifecycle,
  getTodayIsoDate,
  isSafeAvatarUrl,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  isValidFirestoreId,
  isValidStudentRegNumber,
  normalizeRegKey,
  normalizeStudentRegNumber,
  regNumberToAuthEmail,
  resolveActiveSemester,
  type AcademicSemester,
  type Assessment,
  type AssessmentType,
  type AssessmentSubmission,
  type AttendanceRecord,
  type AttendanceStatus,
  type CampusEvent,
  type CourseMaterial,
  type CourseUnit,
  type DirectMessage,
  type Enrollment,
  type EventCategory,
  type FacultyRegistryEntry,
  type GradeRecord,
  type InstitutionConfig,
  type MaterialCategory,
  type MissedClassSummary,
  type ParsedStudentImportRow,
  type PaymentMethod,
  type SemesterLifecycleStatus,
  type StudentAccountStatus,
  type StudentFeedType,
  type StudentRosterEntry,
  type StudyGroup,
  type StudyGroupMeetingMode,
  type TuitionAccount,
  type TuitionPayment,
  type UniversityStudentLinkConfig,
  type UserNotification,
  type UserPrivateSettings,
  type UserProfile,
  type UserRole,
} from '../types/academic';

export const DEFAULT_INSTITUTION: InstitutionConfig = {
  universityName: 'University Academic Portal',
  tagline: 'Light Your Candle · For ICT and Entrepreneurship — Committed to affordable, quality and transformative higher education since 2006.',
  logoUrl: '/assets/aistudio/slau-logo-header_19985aec.png',
  academicTerm: 'Fall Semester 2026',
  defaultSemesterTuition: 0,
  courseworkMinTuitionPercent: 50,
  examMinTuitionPercent: 80,
  updatedBy: 'system',
};

export interface ToastNotice {
  id: string;
  title: string;
  message: string;
  tone: 'info' | 'success' | 'warning';
}

interface AcademicContextValue {
  authReady: boolean;
  currentUser: User | null;
  profile: UserProfile | null;
  privateSettings: UserPrivateSettings | null;
  institution: InstitutionConfig;
  academicSemesters: AcademicSemester[];
  activeSemesterInfo: { activeSemester: AcademicSemester | null; activeName: string; status: SemesterLifecycleStatus };
  courses: CourseUnit[];
  enrollments: Enrollment[];
  assessments: Assessment[];
  grades: GradeRecord[];
  attendance: AttendanceRecord[];
  materials: CourseMaterial[];
  studyGroups: StudyGroup[];
  messages: DirectMessage[];
  events: CampusEvent[];
  notifications: UserNotification[];
  notificationsLoaded: boolean;
  missedClassSummaries: MissedClassSummary[];
  directoryUsers: UserProfile[];
  studentRoster: StudentRosterEntry[];
  staffRegistry: FacultyRegistryEntry[];
  studentLinkConfig: UniversityStudentLinkConfig | null;
  tuitionAccounts: TuitionAccount[];
  tuitionPayments: TuitionPayment[];
  assessmentSubmissions: AssessmentSubmission[];
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  authNotice: string;
  clearAuthNotice: () => void;
  needsRegNumberBinding: boolean;
  bindStudentRegNumber: (regNumber: string, displayName: string, department: string, semester: string, yearOfStudy?: string) => Promise<void>;
  signInStudentWithReg: (regNumber: string, password: string) => Promise<void>;
  registerStudentWithReg: (params: {
    regNumber: string;
    fullName: string;
    department: string;
    yearOfStudy?: string;
    semester: string;
    password: string;
    email?: string;
  }) => Promise<void>;
  signInFacultyWithEmail: (email: string, password: string) => Promise<void>;
  registerFacultyWithEmail: (params: {
    email: string;
    fullName: string;
    department: string;
    password: string;
  }) => Promise<void>;
  signInWithGooglePortal: (portal: 'student' | 'faculty') => Promise<void>;
  logout: () => Promise<void>;
  updateInstitutionConfig: (updates: Partial<InstitutionConfig>) => Promise<void>;
  updatePrivacyAndProfile: (
    profileUpdates: Partial<Pick<UserProfile, 'displayName' | 'department' | 'yearOfStudy' | 'semester' | 'regNumber' | 'photoUrl' | 'shareDirectoryProfile'>>,
    privateUpdates: Partial<Omit<UserPrivateSettings, 'uid' | 'updatedAt'>>
  ) => Promise<void>;
  updateOwnProfilePhoto: (photoUrl: string) => Promise<void>;
  addCourseUnit: (course: Omit<CourseUnit, 'id' | 'lecturerUid' | 'lecturerName' | 'institutionActive' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateCourseUnit: (courseId: string, updates: { scheduleDay: string; scheduleTime: string; room: string; zoomUrl?: string }) => Promise<void>;
  deleteCourseUnit: (courseId: string) => Promise<void>;
  saveAcademicSemester: (input: { id?: string; name: string; startDate: string; endDate: string }) => Promise<void>;
  deleteAcademicSemester: (semesterId: string) => Promise<void>;
  enrollSelfInCourse: (course: CourseUnit) => Promise<void>;
  enrollSelfInCourses: (courseList: CourseUnit[]) => Promise<void>;
  enrollStudentInCourses: (student: { uid: string; regNumber: string; fullName: string }, courseIds: string[]) => Promise<void>;
  dropEnrollment: (enrollmentId: string) => Promise<void>;
  addRosterStudent: (entry: {
    regNumber: string;
    fullName: string;
    department: string;
    yearOfStudy?: string;
    semester: string;
    assignedCourseIds: string[];
    initialPassword?: string;
  }) => Promise<void>;
  importStudentsBatch: (input: {
    rows: ParsedStudentImportRow[];
    assignedCourseIds: string[];
    initialPassword?: string;
    markFeedSynced?: boolean;
    onProgress?: (done: number, total: number) => void;
  }) => Promise<{ imported: number; provisioned: number; pending: number; failed: number; providerDisabled: boolean }>;
  saveUniversityStudentLinkConfig: (input: {
    providerLabel: string;
    feedType: StudentFeedType;
    endpointUrl: string;
    regField: string;
    nameField: string;
    departmentField: string;
    yearField: string;
    semesterField: string;
    defaultCourseIds: string[];
  }) => Promise<void>;
  fetchUniversityStudentFeed: (input: {
    endpointUrl: string;
    feedType: StudentFeedType;
    bearerToken?: string;
    regField: string;
    nameField: string;
    departmentField: string;
    yearField: string;
    semesterField: string;
  }) => Promise<ParsedStudentImportRow[]>;
  updateRosterStudentCourses: (rosterId: string, assignedCourseIds: string[]) => Promise<void>;
  setStudentAccountStatus: (params: {
    rosterId?: string;
    studentUid?: string;
    regNumber?: string;
    nextStatus: 'active' | 'deactivated';
  }) => Promise<void>;
  adminUpdateStudentProgramme: (params: {
    rosterId?: string;
    studentUid?: string;
    regNumber?: string;
    nextDepartment: string;
  }) => Promise<void>;
  deleteRosterStudent: (rosterId: string) => Promise<void>;
  addAssessment: (input: {
    course: CourseUnit;
    title: string;
    type: AssessmentType;
    maxScore: number;
    weightPercent: number;
    dueDate: string;
    description?: string;
    minTuitionPercent?: number;
    allowAnswerSheetDownload?: boolean;
    allowCopyPaste?: boolean;
  }) => Promise<void>;
  updateAssessmentControls: (
    assessmentId: string,
    updates: { minTuitionPercent: number; allowAnswerSheetDownload: boolean; allowCopyPaste: boolean }
  ) => Promise<void>;
  deleteAssessment: (assessmentId: string) => Promise<void>;
  deleteCourseMaterial: (materialId: string) => Promise<void>;
  createStudyGroup: (input: {
    course: CourseUnit;
    topic: string;
    description?: string;
    sessionDate: string;
    sessionTime: string;
    meetingMode: StudyGroupMeetingMode;
    meetingLink?: string;
    location?: string;
    maxMembers: number;
  }) => Promise<void>;
  joinStudyGroup: (group: StudyGroup) => Promise<void>;
  leaveStudyGroup: (group: StudyGroup) => Promise<void>;
  deleteStudyGroup: (groupId: string) => Promise<void>;
  submitAnswerSheet: (input: {
    assessment: Assessment;
    yearOfStudy: string;
    semester: string;
    answerText: string;
  }) => Promise<void>;
  submitTuitionPayment: (input: {
    amountPaid: number;
    paymentMethod: PaymentMethod;
    referenceCode: string;
  }) => Promise<void>;
  adminUpdateTuitionAccount: (input: {
    studentUid: string;
    studentRegNumber: string;
    studentName: string;
    semester: string;
    totalTuitionFee: number;
    amountPaid: number;
    manualApprovalOverride: boolean;
  }) => Promise<void>;
  upsertGradeRecord: (input: {
    studentUid: string;
    studentRegNumber: string;
    studentName: string;
    course: CourseUnit;
    assessment: Assessment;
    score: number;
    participationScore: number;
    remarks?: string;
  }) => Promise<void>;
  recordSessionAttendance: (input: {
    course: CourseUnit;
    sessionDate: string;
    weekNumber: number;
    entries: Array<{
      studentUid: string;
      studentRegNumber: string;
      studentName: string;
      status: AttendanceStatus;
      participationPoints: number;
      arrivalTime?: string;
      departureTime?: string;
      notes?: string;
    }>;
  }) => Promise<void>;
  recordStudentZoomAttendance: (input: {
    courseId: string;
    courseCode: string;
    lecturerUid: string;
    sessionDate: string;
    weekNumber: number;
  }) => Promise<void>;
  publishCourseMaterial: (input: {
    course: CourseUnit;
    title: string;
    category: MaterialCategory;
    description?: string;
    resourceUrl?: string;
    fileName?: string;
    fileDataUrl?: string;
    fileSizeBytes?: number;
    mimeType?: string;
  }) => Promise<void>;
  sendDirectMessage: (input: {
    recipientUid: string;
    recipientName: string;
    courseCode?: string;
    subject: string;
    body: string;
  }) => Promise<void>;
  markMessageRead: (messageId: string) => Promise<void>;
  publishCampusEvent: (input: {
    title: string;
    category: EventCategory;
    eventDate: string;
    endDate?: string;
    location: string;
    description?: string;
  }) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  dispatchAutoWeeklyAttendanceAlert: (input: {
    weekNumber: number;
    rate: number;
    attendedCount: number;
    completedCount: number;
  }) => Promise<void>;
  sendAbsenteeismAlert: (input: {
    studentUid?: string;
    studentName: string;
    regNumber: string;
    channel: 'in_portal' | 'email' | 'both';
    absentCount: number;
    attendanceRate: number | null;
    recipientEmail?: string;
    customNote?: string;
  }) => Promise<{
    inPortalSent: boolean;
    emailDispatchStatus: 'sent_smtp' | 'queued_in_app' | 'not_requested';
  }>;
  authorizeFacultyEmail: (email: string) => Promise<void>;
  authorizeStaffMember: (input: {
    email: string;
    fullName: string;
    department: string;
    assignedRole: 'admin' | 'faculty';
    initialPassword?: string;
  }) => Promise<void>;
  removeStaffAuthorization: (emailKey: string) => Promise<void>;
  checkEmailPasswordProviderStatus: () => Promise<'enabled' | 'disabled'>;
  provisionPendingRosterLogins: () => Promise<{ provisioned: number; skipped: number; providerDisabled: boolean }>;
  changeOwnPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  isSuperAdmin: boolean;
  isFacultyOrAdmin: boolean;
}

const AcademicContext = createContext<AcademicContextValue | null>(null);

function loadCachedInstitution(): InstitutionConfig {
  try {
    const raw = localStorage.getItem('univ_institution_cache');
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<InstitutionConfig>;
      const isOldPlaceholderLogo =
        !parsed.logoUrl ||
        parsed.logoUrl === '/src/assets/images/university_crest_emblem_1796360570536.jpg';
      const isOldPlaceholderName =
        !parsed.universityName ||
        parsed.universityName === 'University Academic Portal' ||
        /st\.?\s*lawrence\s*university/i.test(parsed.universityName);
      return {
        universityName: isOldPlaceholderName ? DEFAULT_INSTITUTION.universityName : parsed.universityName!,
        tagline:
          !parsed.tagline || parsed.tagline === 'Course Registration, Attendance Analytics & Grade Records'
            ? DEFAULT_INSTITUTION.tagline
            : parsed.tagline,
        logoUrl: isOldPlaceholderLogo ? DEFAULT_INSTITUTION.logoUrl : parsed.logoUrl!,
        academicTerm: parsed.academicTerm || DEFAULT_INSTITUTION.academicTerm,
        defaultSemesterTuition:
          parsed.defaultSemesterTuition === 1500 && (parsed.updatedBy === 'system' || parsed.updatedBy === 'cache')
            ? 0
            : (parsed.defaultSemesterTuition ?? DEFAULT_INSTITUTION.defaultSemesterTuition),
        courseworkMinTuitionPercent: parsed.courseworkMinTuitionPercent ?? DEFAULT_INSTITUTION.courseworkMinTuitionPercent,
        examMinTuitionPercent: parsed.examMinTuitionPercent ?? DEFAULT_INSTITUTION.examMinTuitionPercent,
        updatedBy: parsed.updatedBy || 'cache',
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_INSTITUTION;
}

export function formatAuthErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
    return `Email/Password sign-in is not yet enabled in Firebase Authentication. Enable the Email/Password provider in Firebase Console (${FIREBASE_CONSOLE_AUTH_URL}) or use Google Sign-In below.`;
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid credentials. Check your registration number or university email and password.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with these credentials already exists. Switch to Sign In instead.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup was closed before completing authentication.';
  }
  return err instanceof Error ? err.message : 'Authentication failed.';
}

export function AcademicProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateSettings, setPrivateSettings] = useState<UserPrivateSettings | null>(null);
  const [institution, setInstitution] = useState<InstitutionConfig>(loadCachedInstitution);
  const [academicSemesters, setAcademicSemesters] = useState<AcademicSemester[]>([]);
  const [courses, setCourses] = useState<CourseUnit[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [studyGroups, setStudyGroups] = useState<StudyGroup[]>([]);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [events, setEvents] = useState<CampusEvent[]>([]);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [missedClassSummaries, setMissedClassSummaries] = useState<MissedClassSummary[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<UserProfile[]>([]);
  const [studentRoster, setStudentRoster] = useState<StudentRosterEntry[]>([]);
  const [staffRegistry, setStaffRegistry] = useState<FacultyRegistryEntry[]>([]);
  const [studentLinkConfig, setStudentLinkConfig] = useState<UniversityStudentLinkConfig | null>(null);
  const [tuitionAccounts, setTuitionAccounts] = useState<TuitionAccount[]>([]);
  const [tuitionPayments, setTuitionPayments] = useState<TuitionPayment[]>([]);
  const [assessmentSubmissions, setAssessmentSubmissions] = useState<AssessmentSubmission[]>([]);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [authNotice, setAuthNotice] = useState('');
  const [needsRegNumberBinding, setNeedsRegNumberBinding] = useState(false);

  const DEACTIVATED_ACCOUNT_MSG =
    'Your student portal account has been deactivated by University Administration. Your academic records remain preserved; contact an administrator to reactivate access.';

  const clearAuthNotice = () => setAuthNotice('');

  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const initialNotificationsLoadedRef = useRef(false);
  const autoWeeklyAlertSentRef = useRef<Set<string>>(new Set());
  const seenEventIdsRef = useRef<Set<string>>(new Set());
  const initialEventsLoadedRef = useRef(false);
  const autoProvisionAttemptedKeysRef = useRef<Set<string>>(new Set());

  const pushToast = (toast: Omit<ToastNotice, 'id'>) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const triggerBrowserNotification = (title: string, body: string) => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore restricted notification context
      }
    }
  };

  // Real-time Institution Branding listener (publicly readable single doc)
  useEffect(() => {
    const ref = doc(db, 'institution', 'config');
    const unsub = onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as InstitutionConfig;
          const isOldPlaceholderLogo =
            !data.logoUrl ||
            data.logoUrl === '/src/assets/images/university_crest_emblem_1796360570536.jpg';
          const isOldPlaceholderName =
            !data.universityName ||
            data.universityName === 'University Academic Portal' ||
            /st\.?\s*lawrence\s*university/i.test(data.universityName);
          const next: InstitutionConfig = {
            universityName: isOldPlaceholderName ? DEFAULT_INSTITUTION.universityName : data.universityName,
            tagline:
              !data.tagline || data.tagline === 'Course Registration, Attendance Analytics & Grade Records'
                ? DEFAULT_INSTITUTION.tagline
                : data.tagline,
            logoUrl: isOldPlaceholderLogo ? DEFAULT_INSTITUTION.logoUrl : data.logoUrl,
            academicTerm: data.academicTerm || DEFAULT_INSTITUTION.academicTerm,
            defaultSemesterTuition: data.defaultSemesterTuition ?? DEFAULT_INSTITUTION.defaultSemesterTuition,
            courseworkMinTuitionPercent: data.courseworkMinTuitionPercent ?? DEFAULT_INSTITUTION.courseworkMinTuitionPercent,
            examMinTuitionPercent: data.examMinTuitionPercent ?? DEFAULT_INSTITUTION.examMinTuitionPercent,
            updatedBy: data.updatedBy || 'admin',
            updatedAt: data.updatedAt,
          };
          setInstitution(next);
          try {
            localStorage.setItem('univ_institution_cache', JSON.stringify(next));
          } catch {
            // ignore
          }
        }
      },
      () => {
        // Fallback silently to default/cached institution branding if offline or uninitialized
      }
    );
    return () => unsub();
  }, []);

  // Claim roster courses if student has a pre-enrolled registration number
  const syncRosterEnrollmentsForStudent = async (uid: string, regNumber: string, studentName: string) => {
    if (!regNumber.trim()) return;
    const regKey = normalizeRegKey(regNumber);
    if (!regKey) return;
    const rosterRef = doc(db, 'studentRoster', regKey);
    try {
      const rosterSnap = await getDoc(rosterRef);
      if (!rosterSnap.exists()) return;
      const rosterData = rosterSnap.data() as Omit<StudentRosterEntry, 'id'>;
      if (rosterData.accountStatus === 'deactivated') {
        setAuthNotice(DEACTIVATED_ACCOUNT_MSG);
        await signOut(auth);
        return;
      }
      if (rosterData.claimedUid && rosterData.claimedUid !== uid) {
        return;
      }
      if (!rosterData.claimedUid) {
        await updateDoc(rosterRef, {
          claimedUid: uid,
          accountStatus: 'active',
          updatedAt: serverTimestamp(),
        });
      }
      if (rosterData.fullName && rosterData.fullName !== studentName) {
        try {
          await updateDoc(doc(db, 'users', uid), {
            displayName: clampStr(rosterData.fullName, 120),
            department: clampStr(rosterData.department, 100),
            yearOfStudy: clampStr(rosterData.yearOfStudy || 'Year 1', 32),
            semester: clampStr(rosterData.semester, 64),
            updatedAt: serverTimestamp(),
          });
          setProfile((prev) =>
            prev && prev.uid === uid
              ? {
                  ...prev,
                  displayName: rosterData.fullName,
                  department: rosterData.department,
                  yearOfStudy: rosterData.yearOfStudy || prev.yearOfStudy,
                  semester: rosterData.semester,
                }
              : prev
          );
        } catch {
          // Ignore if profile update restricted
        }
      }
      const courseIds = Array.isArray(rosterData.assignedCourseIds) ? rosterData.assignedCourseIds : [];
      for (const courseId of courseIds) {
        const courseSnap = await getDoc(doc(db, 'courses', courseId));
        if (!courseSnap.exists()) continue;
        const c = courseSnap.data() as Omit<CourseUnit, 'id'>;
        const enrId = `${uid}_${courseId}`;
        const enrSnap = await getDoc(doc(db, 'enrollments', enrId));
        if (!enrSnap.exists()) {
          await setDoc(doc(db, 'enrollments', enrId), {
            studentUid: uid,
            studentRegNumber: rosterData.regNumber,
            studentName: rosterData.fullName || studentName,
            courseId,
            courseCode: c.code,
            courseTitle: c.title,
            credits: c.credits,
            semester: c.semester,
            scheduleDay: c.scheduleDay,
            scheduleTime: c.scheduleTime,
            room: c.room,
            lecturerUid: c.lecturerUid,
            lecturerName: c.lecturerName,
            status: 'enrolled',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `studentRoster/${regKey}`);
    }
  };

  // Auth State listener
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setProfile(null);
        setPrivateSettings(null);
        setNeedsRegNumberBinding(false);
        setAcademicSemesters([]);
        setCourses([]);
        setEnrollments([]);
        setAssessments([]);
        setGrades([]);
        setAttendance([]);
        setMaterials([]);
        setStudyGroups([]);
        setMessages([]);
        setEvents([]);
        setNotifications([]);
        setNotificationsLoaded(false);
        setMissedClassSummaries([]);
        setDirectoryUsers([]);
        setStudentRoster([]);
        setStaffRegistry([]);
        setStudentLinkConfig(null);
        setTuitionAccounts([]);
        setTuitionPayments([]);
        setAssessmentSubmissions([]);
        seenNotificationIdsRef.current.clear();
        autoWeeklyAlertSentRef.current.clear();
        initialNotificationsLoadedRef.current = false;
        initialEventsLoadedRef.current = false;
        setAuthReady(true);
        return;
      }

      const userRef = doc(db, 'users', user.uid);
      try {
        const emailLower = (user.email || '').trim().toLowerCase();
        const isSuper = Boolean(user.emailVerified && emailLower === SUPER_ADMIN_EMAIL.toLowerCase());
        let staffEntry: Omit<FacultyRegistryEntry, 'id'> | null = null;
        if (!isSuper && emailLower && !emailLower.endsWith('@student.portal.local')) {
          try {
            const regDoc = await getDoc(doc(db, 'facultyRegistry', emailLower));
            if (regDoc.exists()) {
              staffEntry = regDoc.data() as Omit<FacultyRegistryEntry, 'id'>;
            }
          } catch {
            // Non-staff user or unreadable doc
          }
        }

        const snap = await getDoc(userRef);
        if (snap.exists()) {
          const userProf = snap.data() as UserProfile;
          // Auto-promote if super admin or granted role in staff registry
          let resolvedProf = userProf;
          const grantedRole: UserRole | null = isSuper
            ? 'admin'
            : staffEntry?.assignedRole === 'admin'
              ? 'admin'
              : staffEntry?.assignedRole === 'faculty'
                ? 'faculty'
                : null;

          if (grantedRole === 'admin') {
            try {
              const adminSnap = await getDoc(doc(db, 'admins', user.uid));
              if (!adminSnap.exists()) {
                await setDoc(doc(db, 'admins', user.uid), {
                  uid: user.uid,
                  email: emailLower,
                  createdAt: serverTimestamp(),
                });
              }
            } catch {
              // Ignore if already exists or unmodifiable
            }
          }

          if (grantedRole && userProf.role !== grantedRole) {
            try {
              await updateDoc(userRef, {
                role: grantedRole,
                displayName: staffEntry?.fullName || userProf.displayName,
                department: staffEntry?.department || userProf.department || 'Administration',
                updatedAt: serverTimestamp(),
              });
              resolvedProf = {
                ...userProf,
                role: grantedRole,
                displayName: staffEntry?.fullName || userProf.displayName,
                department: staffEntry?.department || userProf.department,
              };
            } catch {
              // Keep existing profile if rules restrict
            }
          }

          if (resolvedProf.role === 'student') {
            let isDeactivated = resolvedProf.accountStatus === 'deactivated';
            if (!isDeactivated && resolvedProf.regNumber) {
              try {
                const rKey = normalizeRegKey(resolvedProf.regNumber);
                if (rKey) {
                  const rSnap = await getDoc(doc(db, 'studentRoster', rKey));
                  if (rSnap.exists() && (rSnap.data() as Omit<StudentRosterEntry, 'id'>).accountStatus === 'deactivated') {
                    isDeactivated = true;
                  }
                }
              } catch {
                // Ignore if roster unavailable
              }
            }
            if (isDeactivated) {
              setAuthNotice(DEACTIVATED_ACCOUNT_MSG);
              await signOut(auth);
              pushToast({
                title: 'Account Deactivated',
                message: 'Sign-in blocked. Your academic records remain preserved; contact University Administration.',
                tone: 'warning',
              });
              setAuthReady(true);
              return;
            }
          }

          setProfile(resolvedProf);
          if (resolvedProf.role === 'student' && !resolvedProf.regNumber) {
            setNeedsRegNumberBinding(true);
          } else {
            setNeedsRegNumberBinding(false);
          }
          if (resolvedProf.role === 'student' && resolvedProf.regNumber) {
            await syncRosterEnrollmentsForStudent(user.uid, resolvedProf.regNumber, resolvedProf.displayName);
          }
        } else {
          // If signed in directly and profile not yet created, check pending portal intention or staff registry
          const intendedPortal = sessionStorage.getItem('univ_intended_portal') || 'student';
          let role: UserRole = 'student';
          if (isSuper) {
            role = 'admin';
          } else if (staffEntry) {
            role = staffEntry.assignedRole === 'admin' ? 'admin' : 'faculty';
            if (role === 'admin') {
              await setDoc(doc(db, 'admins', user.uid), {
                uid: user.uid,
                email: emailLower,
                createdAt: serverTimestamp(),
              });
            }
          } else if (intendedPortal === 'faculty') {
            await signOut(auth);
            pushToast({
              title: 'Staff / Admin Authorization Required',
              message: 'This university email is not listed in the Administration & Faculty Registry. Contact an administrator to authorize your email.',
              tone: 'warning',
            });
            setAuthReady(true);
            return;
          }

          const resolvedName =
            staffEntry?.fullName ||
            user.displayName ||
            user.email?.split('@')[0] ||
            'University Member';

          const newProfile: UserProfile = {
            uid: user.uid,
            displayName: clampStr(resolvedName, 120),
            role,
            regNumber: '',
            department:
              staffEntry?.department ||
              (role === 'admin' ? 'University Administration' : role === 'faculty' ? 'Academic Faculty' : 'Undergraduate Studies'),
            yearOfStudy: role === 'student' ? 'Year 1' : '',
            semester: institution.academicTerm,
            shareDirectoryProfile: true,
          };
          await setDoc(userRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', user.uid, 'private', 'settings'), {
            uid: user.uid,
            email: user.email || '',
            phone: '',
            emailAlerts: true,
            pushMaterials: true,
            pushAbsence: true,
            pushEvents: true,
            showInClassAnalytics: true,
            updatedAt: serverTimestamp(),
          });
          setProfile(newProfile);
          if (role === 'student') {
            setNeedsRegNumberBinding(true);
          }
        }
      } catch (err) {
        console.error('Error loading user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubAuth();
  }, []);

  // Real-time Profile & Private Settings listeners
  useEffect(() => {
    if (!authReady || !currentUser || !profile) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', currentUser.uid),
      (snap) => {
        if (snap.exists()) {
          const next = snap.data() as UserProfile;
          if (next.role === 'student' && next.accountStatus === 'deactivated') {
            setAuthNotice(DEACTIVATED_ACCOUNT_MSG);
            void signOut(auth);
            return;
          }
          setProfile(next);
          if (next.role === 'student' && !next.regNumber) {
            setNeedsRegNumberBinding(true);
          } else {
            setNeedsRegNumberBinding(false);
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}`)
    );

    const unsubPrivate = onSnapshot(
      doc(db, 'users', currentUser.uid, 'private', 'settings'),
      (snap) => {
        if (snap.exists()) {
          setPrivateSettings(snap.data() as UserPrivateSettings);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${currentUser.uid}/private/settings`)
    );

    return () => {
      unsubProfile();
      unsubPrivate();
    };
  }, [authReady, currentUser?.uid, profile?.role]);

  const isSuperAdmin = Boolean(currentUser?.emailVerified && currentUser?.email === SUPER_ADMIN_EMAIL) || profile?.role === 'admin';
  const isFacultyOrAdmin = profile?.role === 'faculty' || isSuperAdmin;

  // Real-time Academic Data Sync across devices
  useEffect(() => {
    if (!authReady || !currentUser || !profile) return;

    const uid = currentUser.uid;
    const isAdminAccount = isSuperAdmin;

    // 0. Academic Semesters (Admin-configured date windows)
    const unsubSemesters = onSnapshot(
      query(collection(db, 'academicSemesters'), where('institutionActive', '==', true)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AcademicSemester, 'id'>) }));
        list.sort((a, b) => a.startDate.localeCompare(b.startDate));
        setAcademicSemesters(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'academicSemesters')
    );

    // 1. Courses (active catalog - empty by default until admin/faculty adds them)
    const unsubCourses = onSnapshot(
      query(collection(db, 'courses'), where('institutionActive', '==', true)),
      (snap) => {
        setCourses(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseUnit, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'courses')
    );

    // 2. Enrollments
    const enrQuery = isFacultyOrAdmin
      ? collection(db, 'enrollments')
      : query(collection(db, 'enrollments'), where('studentUid', '==', uid));
    const unsubEnrollments = onSnapshot(
      enrQuery,
      (snap) => {
        setEnrollments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enrollment, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
    );

    // 3. Assessments
    const assQuery = isAdminAccount
      ? collection(db, 'assessments')
      : isFacultyOrAdmin
        ? query(collection(db, 'assessments'), where('lecturerUid', '==', uid))
        : query(collection(db, 'assessments'), where('published', '==', true));
    const unsubAssessments = onSnapshot(
      assQuery,
      (snap) => {
        setAssessments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Assessment, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'assessments')
    );

    // 4. Grades
    const gradeQuery = isAdminAccount
      ? collection(db, 'grades')
      : isFacultyOrAdmin
        ? query(collection(db, 'grades'), where('lecturerUid', '==', uid))
        : query(collection(db, 'grades'), where('studentUid', '==', uid));
    const unsubGrades = onSnapshot(
      gradeQuery,
      (snap) => {
        setGrades(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GradeRecord, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'grades')
    );

    // 5. Attendance
    const attQuery = isAdminAccount
      ? collection(db, 'attendance')
      : isFacultyOrAdmin
        ? query(collection(db, 'attendance'), where('lecturerUid', '==', uid))
        : query(collection(db, 'attendance'), where('studentUid', '==', uid));
    const unsubAttendance = onSnapshot(
      attQuery,
      (snap) => {
        setAttendance(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
    );

    // 6. Materials
    const matQuery = isAdminAccount
      ? collection(db, 'materials')
      : isFacultyOrAdmin
        ? query(collection(db, 'materials'), where('lecturerUid', '==', uid))
        : query(collection(db, 'materials'), where('published', '==', true));
    const unsubMaterials = onSnapshot(
      matQuery,
      (snap) => {
        setMaterials(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CourseMaterial, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials')
    );

    // 6b. Collaborative Study Groups
    const studyGroupQuery = isAdminAccount || isFacultyOrAdmin
      ? collection(db, 'studyGroups')
      : query(collection(db, 'studyGroups'), where('status', 'in', ['open', 'full']));
    const unsubStudyGroups = onSnapshot(
      studyGroupQuery,
      (snap) => {
        setStudyGroups(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyGroup, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'studyGroups')
    );

    // 7. Messages
    const unsubMessages = onSnapshot(
      query(collection(db, 'messages'), where('participantUids', 'array-contains', uid)),
      (snap) => {
        setMessages(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectMessage, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'messages')
    );

    // 8. Campus Events
    const unsubEvents = onSnapshot(
      query(collection(db, 'events'), where('isCampusWide', '==', true)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampusEvent, 'id'>) }));
        setEvents(list);
        if (!initialEventsLoadedRef.current) {
          list.forEach((ev) => seenEventIdsRef.current.add(ev.id));
          initialEventsLoadedRef.current = true;
        } else {
          for (const ev of list) {
            if (!seenEventIdsRef.current.has(ev.id)) {
              seenEventIdsRef.current.add(ev.id);
              if (privateSettings?.pushEvents !== false) {
                pushToast({ title: `Campus Event: ${ev.title}`, message: `${ev.eventDate} · ${ev.location}`, tone: 'info' });
                triggerBrowserNotification(`Campus Event: ${ev.title}`, `${ev.eventDate} · ${ev.location}`);
              }
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'events')
    );

    // 9. Notifications
    const unsubNotifications = onSnapshot(
      query(collection(db, 'notifications'), where('recipientUid', '==', uid)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserNotification, 'id'>) }));
        setNotifications(list);
        if (!initialNotificationsLoadedRef.current) {
          list.forEach((n) => seenNotificationIdsRef.current.add(n.id));
          initialNotificationsLoadedRef.current = true;
          setNotificationsLoaded(true);
        } else {
          for (const n of list) {
            if (!seenNotificationIdsRef.current.has(n.id)) {
              seenNotificationIdsRef.current.add(n.id);
              if (!n.read) {
                const allowPush =
                  (n.type === 'material' && privateSettings?.pushMaterials !== false) ||
                  (n.type === 'absence' && privateSettings?.pushAbsence !== false) ||
                  (n.type !== 'material' && n.type !== 'absence');
                if (allowPush) {
                  pushToast({
                    title: n.title,
                    message: n.message,
                    tone: n.type === 'absence' ? 'warning' : 'info',
                  });
                  triggerBrowserNotification(n.title, n.message);
                }
              }
            }
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
    );

    // 10. Missed Class Summaries
    const missedQuery = isAdminAccount
      ? collection(db, 'missedClassSummaries')
      : isFacultyOrAdmin
        ? query(collection(db, 'missedClassSummaries'), where('lecturerUid', '==', uid))
        : query(collection(db, 'missedClassSummaries'), where('studentUid', '==', uid));
    const unsubMissed = onSnapshot(
      missedQuery,
      (snap) => {
        setMissedClassSummaries(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissedClassSummary, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'missedClassSummaries')
    );

    // 11. Directory Users
    const dirQuery = isAdminAccount
      ? collection(db, 'users')
      : query(collection(db, 'users'), where('shareDirectoryProfile', '==', true));
    const unsubDirectory = onSnapshot(
      dirQuery,
      (snap) => {
        setDirectoryUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'users')
    );

    // 12. Student Roster (Faculty/Admin only)
    let unsubRoster = () => {};
    if (isFacultyOrAdmin) {
      const rosterQuery = isAdminAccount
        ? collection(db, 'studentRoster')
        : query(collection(db, 'studentRoster'), where('createdBy', '==', uid));
      unsubRoster = onSnapshot(
        rosterQuery,
        (snap) => {
          setStudentRoster(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRosterEntry, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'studentRoster')
      );
    }

    // 13. Tuition Accounts
    const tuitionAcctQuery = isAdminAccount
      ? collection(db, 'tuitionAccounts')
      : query(collection(db, 'tuitionAccounts'), where('studentUid', '==', uid));
    const unsubTuitionAccounts = onSnapshot(
      tuitionAcctQuery,
      (snap) => {
        setTuitionAccounts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TuitionAccount, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tuitionAccounts')
    );

    // 14. Tuition Payments
    const tuitionPayQuery = isAdminAccount
      ? collection(db, 'tuitionPayments')
      : query(collection(db, 'tuitionPayments'), where('studentUid', '==', uid));
    const unsubTuitionPayments = onSnapshot(
      tuitionPayQuery,
      (snap) => {
        setTuitionPayments(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TuitionPayment, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'tuitionPayments')
    );

    // 15. Assessment Submissions
    const subQuery = isAdminAccount
      ? collection(db, 'assessmentSubmissions')
      : isFacultyOrAdmin
        ? query(collection(db, 'assessmentSubmissions'), where('lecturerUid', '==', uid))
        : query(collection(db, 'assessmentSubmissions'), where('studentUid', '==', uid));
    const unsubSubmissions = onSnapshot(
      subQuery,
      (snap) => {
        setAssessmentSubmissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AssessmentSubmission, 'id'>) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'assessmentSubmissions')
    );

    // 16. Staff & Admin Registry (Admin only)
    let unsubStaff = () => {};
    let unsubStudentLink = () => {};
    if (isAdminAccount) {
      unsubStaff = onSnapshot(
        collection(db, 'facultyRegistry'),
        (snap) => {
          setStaffRegistry(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FacultyRegistryEntry, 'id'>) })));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'facultyRegistry')
      );

      unsubStudentLink = onSnapshot(
        doc(db, 'universityIntegrations', 'student_sis'),
        (snap) => {
          if (snap.exists()) {
            setStudentLinkConfig({
              id: snap.id,
              ...(snap.data() as Omit<UniversityStudentLinkConfig, 'id'>),
            });
          } else {
            setStudentLinkConfig(null);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'universityIntegrations/student_sis')
      );
    }

    return () => {
      unsubSemesters();
      unsubCourses();
      unsubEnrollments();
      unsubAssessments();
      unsubGrades();
      unsubAttendance();
      unsubMaterials();
      unsubStudyGroups();
      unsubMessages();
      unsubEvents();
      unsubNotifications();
      unsubMissed();
      unsubDirectory();
      unsubRoster();
      unsubTuitionAccounts();
      unsubTuitionPayments();
      unsubSubmissions();
      unsubStaff();
      unsubStudentLink();
    };
  }, [authReady, currentUser?.uid, profile?.role, isFacultyOrAdmin, isSuperAdmin]);

  // Auth Actions
  const signInStudentWithReg = async (regNumber: string, password: string) => {
    const normalizedReg = normalizeStudentRegNumber(regNumber);
    if (!isValidStudentRegNumber(normalizedReg)) {
      throw new Error('Registration number must start with your faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
    }
    setAuthNotice('');
    sessionStorage.setItem('univ_intended_portal', 'student');
    const authEmail = regNumberToAuthEmail(normalizedReg);
    const cred = await signInWithEmailAndPassword(auth, authEmail, password);
    const regKey = normalizeRegKey(normalizedReg);
    try {
      const [userSnap, rosterSnap] = await Promise.all([
        getDoc(doc(db, 'users', cred.user.uid)),
        regKey ? getDoc(doc(db, 'studentRoster', regKey)) : Promise.resolve(null),
      ]);
      const userDeactivated =
        userSnap.exists() && (userSnap.data() as UserProfile).accountStatus === 'deactivated';
      const rosterDeactivated =
        Boolean(rosterSnap && rosterSnap.exists() && (rosterSnap.data() as Omit<StudentRosterEntry, 'id'>).accountStatus === 'deactivated');
      if (userDeactivated || rosterDeactivated) {
        setAuthNotice(DEACTIVATED_ACCOUNT_MSG);
        await signOut(auth);
        throw new Error(DEACTIVATED_ACCOUNT_MSG);
      }
    } catch (err) {
      if (err instanceof Error && err.message === DEACTIVATED_ACCOUNT_MSG) {
        throw err;
      }
    }
  };

  const registerStudentWithReg = async (params: {
    regNumber: string;
    fullName: string;
    department: string;
    yearOfStudy?: string;
    semester: string;
    password: string;
    email?: string;
  }) => {
    const cleanReg = clampStr(normalizeStudentRegNumber(params.regNumber), 48);
    if (!isValidStudentRegNumber(cleanReg)) {
      throw new Error('Registration number must start with your faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
    }
    const resolvedProgramme = params.department || findProgrammeForReg(cleanReg)?.name || 'General Studies';
    sessionStorage.setItem('univ_intended_portal', 'student');
    const authEmail = regNumberToAuthEmail(cleanReg);
    const cred = await createUserWithEmailAndPassword(auth, authEmail, params.password);
    const uid = cred.user.uid;
    const newProfile: UserProfile = {
      uid,
      displayName: clampStr(params.fullName, 120),
      role: 'student',
      regNumber: cleanReg,
      department: clampStr(resolvedProgramme, 100),
      yearOfStudy: clampStr(params.yearOfStudy || 'Year 1', 32),
      semester: clampStr(params.semester || institution.academicTerm, 64),
      shareDirectoryProfile: true,
    };
    try {
      await setDoc(doc(db, 'users', uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
        uid,
        email: clampStr(params.email || '', 160),
        phone: '',
        emailAlerts: true,
        pushMaterials: true,
        pushAbsence: true,
        pushEvents: true,
        showInClassAnalytics: true,
        updatedAt: serverTimestamp(),
      });
      setProfile(newProfile);
      await syncRosterEnrollmentsForStudent(uid, cleanReg, newProfile.displayName);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  const signInFacultyWithEmail = async (email: string, password: string) => {
    sessionStorage.setItem('univ_intended_portal', 'faculty');
    await signInWithEmailAndPassword(auth, email.trim(), password);
  };

  const registerFacultyWithEmail = async (params: {
    email: string;
    fullName: string;
    department: string;
    password: string;
  }) => {
    sessionStorage.setItem('univ_intended_portal', 'faculty');
    const cleanEmail = params.email.trim().toLowerCase();
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    const uid = cred.user.uid;
    const isSuper = cleanEmail === SUPER_ADMIN_EMAIL.toLowerCase() && cred.user.emailVerified;

    let role: UserRole = isSuper ? 'admin' : 'faculty';
    let regFullName = params.fullName;
    let regDept = params.department;

    if (!isSuper) {
      const regSnap = await getDoc(doc(db, 'facultyRegistry', cleanEmail));
      if (!regSnap.exists()) {
        await signOut(auth);
        throw new Error('This email has not been authorized yet. Ask an administrator to add you inside the Admin Portal.');
      }
      const regData = regSnap.data() as Omit<FacultyRegistryEntry, 'id'>;
      role = regData.assignedRole === 'admin' ? 'admin' : 'faculty';
      if (regData.fullName) regFullName = regData.fullName;
      if (regData.department) regDept = regData.department;
    }

    const newProfile: UserProfile = {
      uid,
      displayName: clampStr(regFullName, 120),
      role,
      regNumber: '',
      department: clampStr(regDept || (role === 'admin' ? 'University Administration' : 'Academic Faculty'), 100),
      semester: institution.academicTerm,
      shareDirectoryProfile: true,
    };
    try {
      if (role === 'admin') {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          email: cleanEmail,
          createdAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'users', uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', uid, 'private', 'settings'), {
        uid,
        email: clampStr(cleanEmail, 160),
        phone: '',
        emailAlerts: true,
        pushMaterials: true,
        pushAbsence: true,
        pushEvents: true,
        showInClassAnalytics: true,
        updatedAt: serverTimestamp(),
      });
      setProfile(newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
    }
  };

  const signInWithGooglePortal = async (portal: 'student' | 'faculty') => {
    sessionStorage.setItem('univ_intended_portal', portal);
    await signInWithPopup(auth, googleProvider);
  };

  const bindStudentRegNumber = async (regNumber: string, displayName: string, department: string, semester: string, yearOfStudy?: string) => {
    if (!currentUser || !profile) return;
    const cleanReg = clampStr(normalizeStudentRegNumber(regNumber), 48);
    if (!isValidStudentRegNumber(cleanReg)) {
      throw new Error('Registration number must start with your faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
    }
    const cleanName = clampStr(displayName || profile.displayName, 120);
    const cleanDept = clampStr(
      department || findProgrammeForReg(cleanReg)?.name || profile.department || 'Undergraduate Studies',
      100
    );
    const cleanYear = clampStr(yearOfStudy || profile.yearOfStudy || 'Year 1', 32);
    const cleanSem = clampStr(semester || institution.academicTerm, 64);
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        displayName: cleanName,
        regNumber: cleanReg,
        department: cleanDept,
        yearOfStudy: cleanYear,
        semester: cleanSem,
        updatedAt: serverTimestamp(),
      });
      setNeedsRegNumberBinding(false);
      await syncRosterEnrollmentsForStudent(currentUser.uid, cleanReg, cleanName);
      pushToast({ title: 'Registration Number Linked', message: `Active profile bound to ${cleanReg}`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  // Domain Mutations
  const updateInstitutionConfig = async (updates: Partial<InstitutionConfig>) => {
    if (!currentUser) return;
    const payload = {
      universityName: clampStr(updates.universityName ?? institution.universityName, 140),
      tagline: clampStr(updates.tagline ?? institution.tagline, 180),
      logoUrl: (updates.logoUrl ?? institution.logoUrl).slice(0, 260000),
      academicTerm: clampStr(updates.academicTerm ?? institution.academicTerm, 64),
      defaultSemesterTuition: Number(updates.defaultSemesterTuition ?? institution.defaultSemesterTuition ?? 0),
      courseworkMinTuitionPercent: Number(updates.courseworkMinTuitionPercent ?? institution.courseworkMinTuitionPercent ?? 50),
      examMinTuitionPercent: Number(updates.examMinTuitionPercent ?? institution.examMinTuitionPercent ?? 80),
      updatedBy: currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(doc(db, 'institution', 'config'), payload);
      pushToast({ title: 'Institutional Settings Updated', message: `${payload.universityName} synced across all devices.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'institution/config');
    }
  };

  const updatePrivacyAndProfile = async (
    profileUpdates: Partial<Pick<UserProfile, 'displayName' | 'department' | 'yearOfStudy' | 'semester' | 'regNumber' | 'photoUrl' | 'shareDirectoryProfile'>>,
    privateUpdates: Partial<Omit<UserPrivateSettings, 'uid' | 'updatedAt'>>
  ) => {
    if (!currentUser || !profile) return;
    const nextReg = normalizeStudentRegNumber(profileUpdates.regNumber ?? profile.regNumber ?? '');
    if (profile.role === 'student' && profileUpdates.regNumber !== undefined && !isValidStudentRegNumber(nextReg)) {
      throw new Error('Registration number must start with your faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
    }
    const nextPhotoRaw = profileUpdates.photoUrl !== undefined ? profileUpdates.photoUrl.trim() : profile.photoUrl;
    if (nextPhotoRaw && !isSafeAvatarUrl(nextPhotoRaw)) {
      throw new Error('Profile photo must be a valid image upload or https:// image URL.');
    }
    try {
      const userUpdatePayload: Record<string, unknown> = {
        displayName: clampStr(profileUpdates.displayName ?? profile.displayName, 120),
        yearOfStudy: clampStr(profileUpdates.yearOfStudy ?? profile.yearOfStudy ?? 'Year 1', 32),
        semester: clampStr(profileUpdates.semester ?? profile.semester ?? '', 64),
        shareDirectoryProfile: profileUpdates.shareDirectoryProfile ?? profile.shareDirectoryProfile,
        updatedAt: serverTimestamp(),
      };
      if (profileUpdates.photoUrl !== undefined) {
        userUpdatePayload.photoUrl = nextPhotoRaw ? nextPhotoRaw.slice(0, 150000) : '';
      }
      if (profile.role !== 'student') {
        userUpdatePayload.regNumber = clampStr(nextReg, 48);
        userUpdatePayload.department = clampStr(profileUpdates.department ?? profile.department ?? '', 100);
      }
      await updateDoc(doc(db, 'users', currentUser.uid), userUpdatePayload);

      const currentPriv: UserPrivateSettings = privateSettings || {
        uid: currentUser.uid,
        email: currentUser.email || '',
        phone: '',
        emailAlerts: true,
        pushMaterials: true,
        pushAbsence: true,
        pushEvents: true,
        showInClassAnalytics: true,
      };
      await setDoc(doc(db, 'users', currentUser.uid, 'private', 'settings'), {
        uid: currentUser.uid,
        email: clampStr(privateUpdates.email ?? currentPriv.email ?? '', 160),
        phone: clampStr(privateUpdates.phone ?? currentPriv.phone ?? '', 40),
        emailAlerts: privateUpdates.emailAlerts ?? currentPriv.emailAlerts,
        pushMaterials: privateUpdates.pushMaterials ?? currentPriv.pushMaterials,
        pushAbsence: privateUpdates.pushAbsence ?? currentPriv.pushAbsence,
        pushEvents: privateUpdates.pushEvents ?? currentPriv.pushEvents,
        showInClassAnalytics: privateUpdates.showInClassAnalytics ?? currentPriv.showInClassAnalytics,
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Settings Saved', message: 'Your privacy and notification preferences are updated.', tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const updateOwnProfilePhoto = async (photoUrl: string) => {
    if (!currentUser || !profile) return;
    const clean = photoUrl.trim();
    if (clean && !isSafeAvatarUrl(clean)) {
      pushToast({
        title: 'Invalid Profile Image',
        message: 'Upload a PNG/JPG/WebP image or enter a valid https:// image link.',
        tone: 'warning',
      });
      return;
    }
    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        photoUrl: clean ? clean.slice(0, 150000) : '',
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: clean ? 'Student Photo Updated' : 'Profile Photo Removed',
        message: clean ? 'Your small profile photo now appears beside your name across portals.' : 'Cleared your profile photo.',
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const addCourseUnit = async (
    course: Omit<CourseUnit, 'id' | 'lecturerUid' | 'lecturerName' | 'institutionActive' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser || !profile) return;
    const rawZoom = (course.zoomUrl || '').trim();
    if (rawZoom && !isSafeHttpUrl(rawZoom)) {
      pushToast({
        title: 'Invalid Zoom Link',
        message: 'Zoom link must start with https:// or http://.',
        tone: 'warning',
      });
      return;
    }
    try {
      await addDoc(collection(db, 'courses'), {
        code: clampStr(course.code.toUpperCase(), 24),
        title: clampStr(course.title, 140),
        department: clampStr(course.department, 100),
        semester: clampStr(course.semester, 64),
        credits: Number(course.credits),
        scheduleDay: clampStr(course.scheduleDay, 32),
        scheduleTime: clampStr(course.scheduleTime, 40),
        room: clampStr(course.room, 64),
        zoomUrl: clampStr(rawZoom, 500),
        lecturerUid: currentUser.uid,
        lecturerName: clampStr(profile.displayName, 120),
        institutionActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Course Unit Added', message: `${course.code.toUpperCase()} is now available for semester registration.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'courses');
    }
  };

  const updateCourseUnit = async (
    courseId: string,
    updates: { scheduleDay: string; scheduleTime: string; room: string; zoomUrl?: string }
  ) => {
    if (!currentUser) return;
    const rawZoom = (updates.zoomUrl || '').trim();
    if (rawZoom && !isSafeHttpUrl(rawZoom)) {
      pushToast({
        title: 'Invalid Zoom Link',
        message: 'Zoom link must start with https:// or http://.',
        tone: 'warning',
      });
      return;
    }
    const cleanDay = clampStr(updates.scheduleDay, 32);
    const cleanTime = clampStr(updates.scheduleTime, 40);
    const cleanRoom = clampStr(updates.room, 64);
    const cleanZoom = clampStr(rawZoom, 500);
    try {
      await updateDoc(doc(db, 'courses', courseId), {
        scheduleDay: cleanDay,
        scheduleTime: cleanTime,
        room: cleanRoom,
        zoomUrl: cleanZoom,
        updatedAt: serverTimestamp(),
      });
      const matchingEnrollments = enrollments.filter((e) => e.courseId === courseId && e.status === 'enrolled');
      for (const enr of matchingEnrollments) {
        try {
          await updateDoc(doc(db, 'enrollments', enr.id), {
            scheduleDay: cleanDay,
            scheduleTime: cleanTime,
            room: cleanRoom,
            zoomUrl: cleanZoom,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // Ignore individual enrollment sync permissions if another lecturer authored
        }
      }
      pushToast({
        title: 'Module Schedule & Zoom Updated',
        message: 'Timetable hours and Zoom link synced.',
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `courses/${courseId}`);
    }
  };

  const deleteCourseUnit = async (courseId: string) => {
    try {
      await deleteDoc(doc(db, 'courses', courseId));
      pushToast({ title: 'Course Unit Removed', message: 'Course unit removed from catalog.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `courses/${courseId}`);
    }
  };

  const activeSemesterInfo = resolveActiveSemester(academicSemesters, institution.academicTerm);

  const checkStudentSemesterWritable = (semesterName: string): string | null => {
    const cleanName = semesterName.trim().toLowerCase();
    const matched = academicSemesters.find((s) => s.name.trim().toLowerCase() === cleanName);
    if (!matched) return null;
    const lifecycle = getSemesterLifecycle(matched);
    if (lifecycle.status === 'closed') {
      return `${matched.name} closed on ${matched.endDate}. Past semester modules remain visible for viewing, while new changes are locked.`;
    }
    if (lifecycle.status === 'upcoming') {
      return `${matched.name} has not opened yet. Module selection opens on ${matched.startDate}.`;
    }
    return null;
  };

  const saveAcademicSemester = async (input: {
    id?: string;
    name: string;
    startDate: string;
    endDate: string;
  }) => {
    if (!currentUser) return;
    const cleanName = clampStr(input.name, 64);
    const cleanStart = input.startDate.trim();
    const cleanEnd = input.endDate.trim();
    if (!cleanName || !cleanStart || !cleanEnd) {
      throw new Error('Semester name, beginning date, and ending date are required.');
    }
    if (cleanEnd < cleanStart) {
      throw new Error('Ending date cannot be earlier than the beginning date.');
    }
    const semId = input.id && isValidFirestoreId(input.id) ? input.id : `sem_${normalizeRegKey(cleanName).toLowerCase()}_${Date.now().toString(36).slice(-4)}`;
    try {
      const existingSnap = await getDoc(doc(db, 'academicSemesters', semId));
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'academicSemesters', semId), {
          name: cleanName,
          startDate: cleanStart,
          endDate: cleanEnd,
          institutionActive: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'academicSemesters', semId), {
          name: cleanName,
          startDate: cleanStart,
          endDate: cleanEnd,
          institutionActive: true,
          createdBy: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const lifecycle = getSemesterLifecycle({ startDate: cleanStart, endDate: cleanEnd });
      if (lifecycle.status === 'open') {
        await setDoc(doc(db, 'institution', 'config'), {
          universityName: clampStr(institution.universityName, 140),
          tagline: clampStr(institution.tagline, 180),
          logoUrl: institution.logoUrl.slice(0, 260000),
          academicTerm: cleanName,
          defaultSemesterTuition: Number(institution.defaultSemesterTuition ?? 0),
          courseworkMinTuitionPercent: Number(institution.courseworkMinTuitionPercent ?? 50),
          examMinTuitionPercent: Number(institution.examMinTuitionPercent ?? 80),
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });
      }
      pushToast({
        title: 'Academic Semester Saved',
        message: `${cleanName} (${cleanStart} to ${cleanEnd}) · ${lifecycle.label}`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `academicSemesters/${semId}`);
    }
  };

  const deleteAcademicSemester = async (semesterId: string) => {
    try {
      await deleteDoc(doc(db, 'academicSemesters', semesterId));
      pushToast({ title: 'Semester Removed', message: 'Academic semester window removed.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `academicSemesters/${semesterId}`);
    }
  };

  const enrollSelfInCourse = async (course: CourseUnit) => {
    if (!currentUser || !profile) return;
    if (profile.role === 'student') {
      const blockedReason = checkStudentSemesterWritable(course.semester);
      if (blockedReason) {
        pushToast({ title: 'Semester Registration Locked', message: blockedReason, tone: 'warning' });
        return;
      }
    }
    const enrId = `${currentUser.uid}_${course.id}`;
    try {
      await setDoc(doc(db, 'enrollments', enrId), {
        studentUid: currentUser.uid,
        studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
        studentName: clampStr(profile.displayName, 120),
        courseId: course.id,
        courseCode: course.code,
        courseTitle: course.title,
        credits: course.credits,
        semester: course.semester,
        scheduleDay: course.scheduleDay,
        scheduleTime: course.scheduleTime,
        room: course.room,
        zoomUrl: clampStr(course.zoomUrl || '', 500),
        lecturerUid: course.lecturerUid,
        lecturerName: course.lecturerName,
        status: 'enrolled',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Module Registered', message: `Selected ${course.code} — ${course.title}.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `enrollments/${enrId}`);
    }
  };

  const enrollSelfInCourses = async (courseList: CourseUnit[]) => {
    if (!currentUser || !profile || courseList.length === 0) return;
    const writableCourses = courseList.filter((c) => {
      if (profile.role !== 'student') return true;
      return checkStudentSemesterWritable(c.semester) === null;
    });
    if (writableCourses.length === 0) {
      const firstErr = checkStudentSemesterWritable(courseList[0].semester) || 'Selected semester is not open for registration.';
      pushToast({ title: 'Semester Registration Locked', message: firstErr, tone: 'warning' });
      return;
    }
    for (const course of writableCourses) {
      const enrId = `${currentUser.uid}_${course.id}`;
      try {
        await setDoc(doc(db, 'enrollments', enrId), {
          studentUid: currentUser.uid,
          studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
          studentName: clampStr(profile.displayName, 120),
          courseId: course.id,
          courseCode: course.code,
          courseTitle: course.title,
          credits: course.credits,
          semester: course.semester,
          scheduleDay: course.scheduleDay,
          scheduleTime: course.scheduleTime,
          room: course.room,
          zoomUrl: clampStr(course.zoomUrl || '', 500),
          lecturerUid: course.lecturerUid,
          lecturerName: course.lecturerName,
          status: 'enrolled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `enrollments/${enrId}`);
      }
    }
    pushToast({
      title: 'Semester Modules Registered',
      message: `Registered ${writableCourses.length} module(s) for ${writableCourses[0].semester}.`,
      tone: 'success',
    });
  };

  const enrollStudentInCourses = async (
    student: { uid: string; regNumber: string; fullName: string },
    courseIds: string[]
  ) => {
    for (const courseId of courseIds) {
      const course = courses.find((c) => c.id === courseId);
      if (!course) continue;
      const enrId = `${student.uid}_${course.id}`;
      try {
        await setDoc(doc(db, 'enrollments', enrId), {
          studentUid: student.uid,
          studentRegNumber: clampStr(student.regNumber || student.uid.slice(0, 10), 48),
          studentName: clampStr(student.fullName, 120),
          courseId: course.id,
          courseCode: course.code,
          courseTitle: course.title,
          credits: course.credits,
          semester: course.semester,
          scheduleDay: course.scheduleDay,
          scheduleTime: course.scheduleTime,
          room: course.room,
          zoomUrl: clampStr(course.zoomUrl || '', 500),
          lecturerUid: course.lecturerUid,
          lecturerName: course.lecturerName,
          status: 'enrolled',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `enrollments/${enrId}`);
      }
    }
    pushToast({ title: 'Enrollments Updated', message: `Assigned ${courseIds.length} course unit(s) to ${student.fullName}.`, tone: 'success' });
  };

  const dropEnrollment = async (enrollmentId: string) => {
    const existingEnr = enrollments.find((e) => e.id === enrollmentId);
    if (profile?.role === 'student' && existingEnr) {
      const blockedReason = checkStudentSemesterWritable(existingEnr.semester);
      if (blockedReason) {
        pushToast({ title: 'Semester Closed', message: blockedReason, tone: 'warning' });
        return;
      }
    }
    try {
      await deleteDoc(doc(db, 'enrollments', enrollmentId));
      pushToast({ title: 'Module Dropped', message: 'Semester registration updated.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `enrollments/${enrollmentId}`);
    }
  };

  const addRosterStudent = async (entry: {
    regNumber: string;
    fullName: string;
    department: string;
    yearOfStudy?: string;
    semester: string;
    assignedCourseIds: string[];
    initialPassword?: string;
  }) => {
    if (!currentUser) return;
    const cleanReg = clampStr(normalizeStudentRegNumber(entry.regNumber), 48);
    if (!isValidStudentRegNumber(cleanReg)) {
      throw new Error('Registration number must start with a valid faculty programme code followed by "/" (e.g., BAIT/..., BBA/..., BAED/...).');
    }
    const regKey = normalizeRegKey(cleanReg);
    if (!regKey) throw new Error('Invalid registration number.');
    const cleanFullName = clampStr(entry.fullName, 120);
    const cleanDept = clampStr(entry.department || findProgrammeForReg(cleanReg)?.name || 'General Studies', 100);
    const cleanYear = clampStr(entry.yearOfStudy || 'Year 1', 32);
    const cleanSem = clampStr(entry.semester, 64);
    const pwd = (entry.initialPassword || DEFAULT_STUDENT_PASSWORD).trim() || DEFAULT_STUDENT_PASSWORD;
    const authEmail = regNumberToAuthEmail(cleanReg);

    let studentUid = studentRoster.find((r) => normalizeRegKey(r.regNumber) === regKey)?.claimedUid || '';
    let providerDisabled = false;
    if (!studentUid) {
      const provAuth = getProvisioningAuth();
      try {
        const cred = await createUserWithEmailAndPassword(provAuth, authEmail, pwd);
        studentUid = cred.user.uid;
        await signOut(provAuth);
      } catch (authErr) {
        const code = (authErr as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
          providerDisabled = true;
        } else if (code === 'auth/email-already-in-use') {
          try {
            const existingCred = await signInWithEmailAndPassword(provAuth, authEmail, pwd);
            studentUid = existingCred.user.uid;
            await signOut(provAuth);
          } catch {
            const matchedDir = directoryUsers.find(
              (u) => normalizeRegKey(u.regNumber || '') === regKey
            );
            if (matchedDir) studentUid = matchedDir.uid;
          }
        } else {
          console.warn('Student login provisioning note:', authErr);
        }
      }
    }

    const existingRosterEntry = studentRoster.find((r) => normalizeRegKey(r.regNumber) === regKey);
    const preservedStatus: StudentAccountStatus =
      existingRosterEntry?.accountStatus === 'deactivated'
        ? 'deactivated'
        : studentUid
          ? 'active'
          : 'pending';

    try {
      await setDoc(doc(db, 'studentRoster', regKey), {
        regNumber: cleanReg,
        fullName: cleanFullName,
        department: cleanDept,
        yearOfStudy: cleanYear,
        semester: cleanSem,
        assignedCourseIds: entry.assignedCourseIds.slice(0, 20),
        claimedUid: studentUid,
        accountStatus: preservedStatus,
        createdBy: existingRosterEntry?.createdBy || currentUser.uid,
        createdAt: existingRosterEntry?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (studentUid) {
        const existingUserSnap = await getDoc(doc(db, 'users', studentUid));
        if (existingUserSnap.exists()) {
          await updateDoc(doc(db, 'users', studentUid), {
            displayName: cleanFullName,
            regNumber: cleanReg,
            department: cleanDept,
            yearOfStudy: cleanYear,
            semester: cleanSem,
            accountStatus: preservedStatus === 'deactivated' ? 'deactivated' : 'active',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', studentUid), {
            uid: studentUid,
            displayName: cleanFullName,
            role: 'student',
            regNumber: cleanReg,
            department: cleanDept,
            yearOfStudy: cleanYear,
            semester: cleanSem,
            accountStatus: preservedStatus === 'deactivated' ? 'deactivated' : 'active',
            shareDirectoryProfile: preservedStatus !== 'deactivated',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', studentUid, 'private', 'settings'), {
            uid: studentUid,
            email: '',
            phone: '',
            emailAlerts: true,
            pushMaterials: true,
            pushAbsence: true,
            pushEvents: true,
            showInClassAnalytics: true,
            updatedAt: serverTimestamp(),
          });
        }

        if (entry.assignedCourseIds.length > 0) {
          await enrollStudentInCourses(
            { uid: studentUid, regNumber: cleanReg, fullName: cleanFullName },
            entry.assignedCourseIds
          );
        }
      }

      if (providerDisabled) {
        pushToast({
          title: 'Saved to Roster (Login Pending)',
          message: `${cleanFullName} (${cleanReg}) was saved, but Email/Password is disabled in Firebase Console. Enable it under Branding & Admin Access, then click Provision Pending Logins.`,
          tone: 'warning',
        });
      } else {
        pushToast({
          title: 'Student Enrolled & Login Ready',
          message: `${cleanFullName} (${cleanReg}) can sign in with password "${pwd}".`,
          tone: 'success',
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `studentRoster/${regKey}`);
    }
  };

  const updateRosterStudentCourses = async (rosterId: string, assignedCourseIds: string[]) => {
    try {
      await updateDoc(doc(db, 'studentRoster', rosterId), {
        assignedCourseIds: assignedCourseIds.slice(0, 20),
        updatedAt: serverTimestamp(),
      });
      const existingRoster = studentRoster.find((r) => r.id === rosterId);
      if (existingRoster && existingRoster.claimedUid) {
        await enrollStudentInCourses(
          { uid: existingRoster.claimedUid, regNumber: existingRoster.regNumber, fullName: existingRoster.fullName },
          assignedCourseIds
        );
      } else {
        pushToast({ title: 'Semester Units Updated', message: 'Assigned course units saved to student roster.', tone: 'success' });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `studentRoster/${rosterId}`);
    }
  };

  const setStudentAccountStatus = async (params: {
    rosterId?: string;
    studentUid?: string;
    regNumber?: string;
    nextStatus: 'active' | 'deactivated';
  }) => {
    if (!currentUser || !isSuperAdmin) return;
    const rosterKey = params.rosterId || (params.regNumber ? normalizeRegKey(params.regNumber) : '');
    let effectiveUid = params.studentUid || '';
    if (!effectiveUid && rosterKey) {
      const matched = studentRoster.find((r) => r.id === rosterKey || normalizeRegKey(r.regNumber) === rosterKey);
      if (matched?.claimedUid) effectiveUid = matched.claimedUid;
    }
    const resolvedRosterStatus: StudentAccountStatus =
      params.nextStatus === 'deactivated' ? 'deactivated' : effectiveUid ? 'active' : 'pending';

    try {
      if (rosterKey) {
        const rRef = doc(db, 'studentRoster', rosterKey);
        const rSnap = await getDoc(rRef);
        if (rSnap.exists()) {
          await updateDoc(rRef, {
            accountStatus: resolvedRosterStatus,
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (effectiveUid) {
        const uRef = doc(db, 'users', effectiveUid);
        const uSnap = await getDoc(uRef);
        if (uSnap.exists()) {
          await updateDoc(uRef, {
            accountStatus: params.nextStatus === 'deactivated' ? 'deactivated' : 'active',
            shareDirectoryProfile: params.nextStatus !== 'deactivated',
            updatedAt: serverTimestamp(),
          });
        }
      }
      pushToast({
        title: params.nextStatus === 'deactivated' ? 'Student Account Deactivated' : 'Student Account Reactivated',
        message:
          params.nextStatus === 'deactivated'
            ? 'Portal sign-in blocked while all academic records remain preserved.'
            : effectiveUid
              ? 'Student can now sign in to their academic portal.'
              : 'Student restored to Pending Activation.',
        tone: params.nextStatus === 'deactivated' ? 'warning' : 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, rosterKey ? `studentRoster/${rosterKey}` : `users/${effectiveUid}`);
    }
  };

  const adminUpdateStudentProgramme = async (params: {
    rosterId?: string;
    studentUid?: string;
    regNumber?: string;
    nextDepartment: string;
  }) => {
    if (!currentUser || !isSuperAdmin) return;
    const cleanDept = clampStr(params.nextDepartment, 100);
    if (!cleanDept) return;
    const rosterKey = params.rosterId || (params.regNumber ? normalizeRegKey(params.regNumber) : '');
    let effectiveUid = params.studentUid || '';
    if (!effectiveUid && rosterKey) {
      const matched = studentRoster.find((r) => r.id === rosterKey || normalizeRegKey(r.regNumber) === rosterKey);
      if (matched?.claimedUid) effectiveUid = matched.claimedUid;
    }

    try {
      if (rosterKey) {
        const rRef = doc(db, 'studentRoster', rosterKey);
        const rSnap = await getDoc(rRef);
        if (rSnap.exists()) {
          await updateDoc(rRef, {
            department: cleanDept,
            updatedAt: serverTimestamp(),
          });
        }
      }
      if (effectiveUid) {
        const uRef = doc(db, 'users', effectiveUid);
        const uSnap = await getDoc(uRef);
        if (uSnap.exists()) {
          await updateDoc(uRef, {
            department: cleanDept,
            updatedAt: serverTimestamp(),
          });
        }
      }
      pushToast({
        title: 'Student Course Updated',
        message: `Assigned programme updated to ${cleanDept}.`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, rosterKey ? `studentRoster/${rosterKey}` : `users/${effectiveUid}`);
    }
  };

  const deleteRosterStudent = async (rosterId: string) => {
    try {
      await deleteDoc(doc(db, 'studentRoster', rosterId));
      pushToast({ title: 'Roster Entry Removed', message: 'Student removed from pre-enrollment roster.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `studentRoster/${rosterId}`);
    }
  };

  const saveUniversityStudentLinkConfig = async (input: {
    providerLabel: string;
    feedType: StudentFeedType;
    endpointUrl: string;
    regField: string;
    nameField: string;
    departmentField: string;
    yearField: string;
    semesterField: string;
    defaultCourseIds: string[];
  }) => {
    if (!currentUser) return;
    try {
      const payload: Record<string, unknown> = {
        providerLabel: clampStr(input.providerLabel || 'University Student Registry SIS', 120),
        feedType: input.feedType,
        endpointUrl: clampStr(input.endpointUrl, 500),
        regField: clampStr(input.regField || 'regNumber', 64),
        nameField: clampStr(input.nameField || 'fullName', 64),
        departmentField: clampStr(input.departmentField || 'department', 64),
        yearField: clampStr(input.yearField || 'yearOfStudy', 64),
        semesterField: clampStr(input.semesterField || 'semester', 64),
        defaultCourseIds: input.defaultCourseIds.slice(0, 20),
        lastSyncCount: studentLinkConfig?.lastSyncCount ?? 0,
        updatedBy: currentUser.uid,
        updatedAt: serverTimestamp(),
      };
      if (studentLinkConfig?.lastSyncedAt) {
        payload.lastSyncedAt = studentLinkConfig.lastSyncedAt;
      }
      await setDoc(doc(db, 'universityIntegrations', 'student_sis'), payload);
      pushToast({
        title: 'University Student Link Saved',
        message: 'Connector settings saved securely for instant synchronization.',
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'universityIntegrations/student_sis');
    }
  };

  const fetchUniversityStudentFeed = async (input: {
    endpointUrl: string;
    feedType: StudentFeedType;
    bearerToken?: string;
    regField: string;
    nameField: string;
    departmentField: string;
    yearField: string;
    semesterField: string;
  }): Promise<ParsedStudentImportRow[]> => {
    if (!currentUser) throw new Error('Sign in required.');
    const idToken = await currentUser.getIdToken();
    const resp = await fetch('/api/admin/fetch-student-feed', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        endpointUrl: input.endpointUrl,
        feedType: input.feedType,
        bearerToken: input.bearerToken || '',
        regField: input.regField,
        nameField: input.nameField,
        departmentField: input.departmentField,
        yearField: input.yearField,
        semesterField: input.semesterField,
        defaultDepartment: 'Bachelor of Information Technology',
        defaultSemester: institution.academicTerm,
      }),
    });
    const data = (await resp.json()) as { error?: string; students?: ParsedStudentImportRow[] };
    if (!resp.ok) {
      throw new Error(data.error || 'Unable to fetch university student data.');
    }
    return Array.isArray(data.students) ? data.students : [];
  };

  const importStudentsBatch = async (input: {
    rows: ParsedStudentImportRow[];
    assignedCourseIds: string[];
    initialPassword?: string;
    markFeedSynced?: boolean;
    onProgress?: (done: number, total: number) => void;
  }): Promise<{ imported: number; provisioned: number; pending: number; failed: number; providerDisabled: boolean }> => {
    if (!currentUser) {
      return { imported: 0, provisioned: 0, pending: 0, failed: 0, providerDisabled: false };
    }
    const deduped = new Map<string, ParsedStudentImportRow>();
    let invalidPrefixCount = 0;
    for (const r of input.rows) {
      const normalizedReg = normalizeStudentRegNumber(r.regNumber);
      if (!isValidStudentRegNumber(normalizedReg)) {
        invalidPrefixCount += 1;
        continue;
      }
      const regKey = normalizeRegKey(normalizedReg);
      if (!regKey || !r.fullName.trim()) continue;
      deduped.set(regKey, {
        regNumber: clampStr(normalizedReg, 48),
        fullName: clampStr(r.fullName, 120),
        department: clampStr(r.department || findProgrammeForReg(normalizedReg)?.name || 'General Studies', 100),
        yearOfStudy: clampStr(r.yearOfStudy || 'Year 1', 32),
        semester: clampStr(r.semester || institution.academicTerm, 64),
      });
    }

    const list = Array.from(deduped.entries());
    const pwd = (input.initialPassword || DEFAULT_STUDENT_PASSWORD).trim() || DEFAULT_STUDENT_PASSWORD;
    const provAuth = getProvisioningAuth();
    let imported = 0;
    let provisioned = 0;
    let pending = 0;
    let failed = invalidPrefixCount;
    let providerDisabled = false;

    for (let i = 0; i < list.length; i++) {
      const [regKey, row] = list[i];
      try {
        let studentUid = studentRoster.find((r) => normalizeRegKey(r.regNumber) === regKey)?.claimedUid || '';
        if (!studentUid && !providerDisabled) {
          const authEmail = regNumberToAuthEmail(row.regNumber);
          try {
            const cred = await createUserWithEmailAndPassword(provAuth, authEmail, pwd);
            studentUid = cred.user.uid;
            await signOut(provAuth);
          } catch (authErr) {
            const code = (authErr as { code?: string })?.code || '';
            if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
              providerDisabled = true;
            } else if (code === 'auth/email-already-in-use') {
              try {
                const existingCred = await signInWithEmailAndPassword(provAuth, authEmail, pwd);
                studentUid = existingCred.user.uid;
                await signOut(provAuth);
              } catch {
                const matchedDir = directoryUsers.find(
                  (u) => normalizeRegKey(u.regNumber || '') === regKey
                );
                if (matchedDir) studentUid = matchedDir.uid;
              }
            }
          }
        }

        const existingRosterSnap = await getDoc(doc(db, 'studentRoster', regKey));
        const existingStatus = existingRosterSnap.exists()
          ? (existingRosterSnap.data() as Omit<StudentRosterEntry, 'id'>).accountStatus
          : undefined;
        const nextStatus: StudentAccountStatus =
          existingStatus === 'deactivated' ? 'deactivated' : studentUid ? 'active' : 'pending';

        if (existingRosterSnap.exists()) {
          await updateDoc(doc(db, 'studentRoster', regKey), {
            fullName: row.fullName,
            department: row.department,
            yearOfStudy: row.yearOfStudy,
            semester: row.semester,
            assignedCourseIds: input.assignedCourseIds.slice(0, 20),
            accountStatus: nextStatus,
            ...(studentUid ? { claimedUid: studentUid } : {}),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'studentRoster', regKey), {
            regNumber: row.regNumber,
            fullName: row.fullName,
            department: row.department,
            yearOfStudy: row.yearOfStudy,
            semester: row.semester,
            assignedCourseIds: input.assignedCourseIds.slice(0, 20),
            claimedUid: studentUid,
            accountStatus: nextStatus,
            createdBy: currentUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (studentUid) {
          const existingUserSnap = await getDoc(doc(db, 'users', studentUid));
          if (existingUserSnap.exists()) {
            await updateDoc(doc(db, 'users', studentUid), {
              displayName: row.fullName,
              regNumber: row.regNumber,
              department: row.department,
              yearOfStudy: row.yearOfStudy,
              semester: row.semester,
              accountStatus: nextStatus === 'deactivated' ? 'deactivated' : 'active',
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(doc(db, 'users', studentUid), {
              uid: studentUid,
              displayName: row.fullName,
              role: 'student',
              regNumber: row.regNumber,
              department: row.department,
              yearOfStudy: row.yearOfStudy,
              semester: row.semester,
              accountStatus: nextStatus === 'deactivated' ? 'deactivated' : 'active',
              shareDirectoryProfile: nextStatus !== 'deactivated',
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'users', studentUid, 'private', 'settings'), {
              uid: studentUid,
              email: '',
              phone: '',
              emailAlerts: true,
              pushMaterials: true,
              pushAbsence: true,
              pushEvents: true,
              showInClassAnalytics: true,
              updatedAt: serverTimestamp(),
            });
          }

          if (input.assignedCourseIds.length > 0) {
            await enrollStudentInCourses(
              { uid: studentUid, regNumber: row.regNumber, fullName: row.fullName },
              input.assignedCourseIds
            );
          }
          provisioned += 1;
        } else {
          pending += 1;
        }

        imported += 1;
      } catch {
        failed += 1;
      }
      input.onProgress?.(i + 1, list.length);
    }

    if (input.markFeedSynced && isSuperAdmin && studentLinkConfig) {
      try {
        await setDoc(doc(db, 'universityIntegrations', 'student_sis'), {
          providerLabel: studentLinkConfig.providerLabel,
          feedType: studentLinkConfig.feedType,
          endpointUrl: studentLinkConfig.endpointUrl,
          regField: studentLinkConfig.regField,
          nameField: studentLinkConfig.nameField,
          departmentField: studentLinkConfig.departmentField,
          yearField: studentLinkConfig.yearField,
          semesterField: studentLinkConfig.semesterField,
          defaultCourseIds: input.assignedCourseIds.slice(0, 20),
          lastSyncCount: imported,
          lastSyncedAt: serverTimestamp(),
          updatedBy: currentUser.uid,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking sync timestamp update
      }
    }

    pushToast({
      title: providerDisabled ? 'Student Records Saved (Logins Pending)' : 'Student Batch Imported',
      message: providerDisabled
        ? `Saved ${imported} student(s). Enable Email/Password in Firebase Console to activate ${pwd} logins.`
        : `Imported ${imported} student(s); ${provisioned} login account(s) ready with password "${pwd}".`,
      tone: providerDisabled ? 'warning' : 'success',
    });

    return { imported, provisioned, pending, failed, providerDisabled };
  };

  const addAssessment = async (input: {
    course: CourseUnit;
    title: string;
    type: AssessmentType;
    maxScore: number;
    weightPercent: number;
    dueDate: string;
    description?: string;
    minTuitionPercent?: number;
    allowAnswerSheetDownload?: boolean;
    allowCopyPaste?: boolean;
  }) => {
    if (!currentUser) return;
    const defaultMin =
      input.type === 'exam'
        ? institution.examMinTuitionPercent ?? 80
        : institution.courseworkMinTuitionPercent ?? 50;
    try {
      await addDoc(collection(db, 'assessments'), {
        courseId: input.course.id,
        courseCode: input.course.code,
        courseTitle: input.course.title,
        lecturerUid: currentUser.uid,
        title: clampStr(input.title, 140),
        type: input.type,
        maxScore: Number(input.maxScore),
        weightPercent: Number(input.weightPercent),
        dueDate: clampStr(input.dueDate, 32),
        description: clampStr(input.description || '', 2000),
        minTuitionPercent: Math.min(100, Math.max(0, Number(input.minTuitionPercent ?? defaultMin))),
        allowAnswerSheetDownload: input.allowAnswerSheetDownload ?? true,
        allowCopyPaste: input.allowCopyPaste ?? false,
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      // Notify enrolled students
      const enrolledInCourse = enrollments.filter((e) => e.courseId === input.course.id && e.status === 'enrolled');
      for (const enr of enrolledInCourse) {
        if (enr.studentUid.startsWith('roster_')) continue;
        await addDoc(collection(db, 'notifications'), {
          recipientUid: enr.studentUid,
          type: 'assessment',
          title: `New ${input.type}: ${input.course.code}`,
          message: `${input.title} due ${input.dueDate}.`,
          courseCode: input.course.code,
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast({ title: 'Assessment Published', message: `${input.title} added to ${input.course.code} & academic calendar.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'assessments');
    }
  };

  const updateAssessmentControls = async (
    assessmentId: string,
    updates: { minTuitionPercent: number; allowAnswerSheetDownload: boolean; allowCopyPaste: boolean }
  ) => {
    try {
      await updateDoc(doc(db, 'assessments', assessmentId), {
        minTuitionPercent: Math.min(100, Math.max(0, Number(updates.minTuitionPercent))),
        allowAnswerSheetDownload: Boolean(updates.allowAnswerSheetDownload),
        allowCopyPaste: Boolean(updates.allowCopyPaste),
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Assessment Policy Updated', message: 'Tuition approval and answer sheet settings saved.', tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `assessments/${assessmentId}`);
    }
  };

  const deleteAssessment = async (assessmentId: string) => {
    try {
      await deleteDoc(doc(db, 'assessments', assessmentId));
      pushToast({ title: 'Assessment Removed', message: 'Exam or coursework removed.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `assessments/${assessmentId}`);
    }
  };

  const submitAnswerSheet = async (input: {
    assessment: Assessment;
    yearOfStudy: string;
    semester: string;
    answerText: string;
  }) => {
    if (!currentUser || !profile) return;
    const subId = `${input.assessment.id}_${currentUser.uid}`;
    try {
      const existingSnap = await getDoc(doc(db, 'assessmentSubmissions', subId));
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'assessmentSubmissions', subId), {
          yearOfStudy: clampStr(input.yearOfStudy || profile.yearOfStudy || 'Year 1', 32),
          semester: clampStr(input.semester || profile.semester || institution.academicTerm, 64),
          answerText: clampStr(input.answerText, 10000),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'assessmentSubmissions', subId), {
          assessmentId: input.assessment.id,
          courseId: input.assessment.courseId,
          courseCode: input.assessment.courseCode,
          lecturerUid: input.assessment.lecturerUid,
          studentUid: currentUser.uid,
          studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
          studentName: clampStr(profile.displayName, 120),
          yearOfStudy: clampStr(input.yearOfStudy || profile.yearOfStudy || 'Year 1', 32),
          semester: clampStr(input.semester || profile.semester || institution.academicTerm, 64),
          answerText: clampStr(input.answerText, 10000),
          submittedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast({ title: 'Answer Sheet Submitted', message: `Response saved for ${input.assessment.title}.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `assessmentSubmissions/${subId}`);
    }
  };

  const submitTuitionPayment = async (input: {
    amountPaid: number;
    paymentMethod: PaymentMethod;
    referenceCode: string;
  }) => {
    if (!currentUser || !profile) return;
    const amt = Math.max(1, Number(input.amountPaid));
    const acctRef = doc(db, 'tuitionAccounts', currentUser.uid);
    try {
      const acctSnap = await getDoc(acctRef);
      const defaultFee = Number(institution.defaultSemesterTuition ?? 0);
      const prevPaid = acctSnap.exists() ? Number((acctSnap.data() as TuitionAccount).amountPaid ?? 0) : 0;
      const totalFee = acctSnap.exists() ? Number((acctSnap.data() as TuitionAccount).totalTuitionFee ?? defaultFee) : defaultFee;
      const manualOverride = acctSnap.exists() ? Boolean((acctSnap.data() as TuitionAccount).manualApprovalOverride) : false;
      const newPaid = prevPaid + amt;
      const paidPercent = totalFee > 0 ? Math.min(100, Math.round((newPaid / totalFee) * 100)) : 100;

      await addDoc(collection(db, 'tuitionPayments'), {
        studentUid: currentUser.uid,
        studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
        studentName: clampStr(profile.displayName, 120),
        semester: clampStr(profile.semester || institution.academicTerm, 64),
        amountPaid: amt,
        paymentMethod: input.paymentMethod,
        referenceCode: clampStr(input.referenceCode, 64),
        status: 'verified',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await setDoc(acctRef, {
        studentUid: currentUser.uid,
        studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
        studentName: clampStr(profile.displayName, 120),
        semester: clampStr(profile.semester || institution.academicTerm, 64),
        totalTuitionFee: totalFee,
        amountPaid: newPaid,
        paidPercent,
        manualApprovalOverride: manualOverride,
        updatedAt: serverTimestamp(),
      });

      pushToast({
        title: 'Tuition Payment Recorded',
        message: `Paid ${amt.toLocaleString()} · Tuition coverage is now ${paidPercent}%.`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `tuitionAccounts/${currentUser.uid}`);
    }
  };

  const adminUpdateTuitionAccount = async (input: {
    studentUid: string;
    studentRegNumber: string;
    studentName: string;
    semester: string;
    totalTuitionFee: number;
    amountPaid: number;
    manualApprovalOverride: boolean;
  }) => {
    const totalFee = Math.max(0, Number(input.totalTuitionFee));
    const paid = Math.max(0, Number(input.amountPaid));
    const paidPercent = totalFee > 0 ? Math.min(100, Math.round((paid / totalFee) * 100)) : paid > 0 ? 100 : 0;
    try {
      await setDoc(doc(db, 'tuitionAccounts', input.studentUid), {
        studentUid: input.studentUid,
        studentRegNumber: clampStr(input.studentRegNumber, 48),
        studentName: clampStr(input.studentName, 120),
        semester: clampStr(input.semester || institution.academicTerm, 64),
        totalTuitionFee: totalFee,
        amountPaid: paid,
        paidPercent,
        manualApprovalOverride: Boolean(input.manualApprovalOverride),
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: 'Student Tuition Updated',
        message: `${input.studentName}: ${paidPercent}% paid${input.manualApprovalOverride ? ' · Manual Clearance Active' : ''}.`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `tuitionAccounts/${input.studentUid}`);
    }
  };

  const upsertGradeRecord = async (input: {
    studentUid: string;
    studentRegNumber: string;
    studentName: string;
    course: CourseUnit;
    assessment: Assessment;
    score: number;
    participationScore: number;
    remarks?: string;
  }) => {
    if (!currentUser) return;
    const gradeId = `${input.assessment.id}_${input.studentUid}`;
    try {
      const existingSnap = await getDoc(doc(db, 'grades', gradeId));
      if (existingSnap.exists()) {
        await updateDoc(doc(db, 'grades', gradeId), {
          score: Math.min(Math.max(0, Number(input.score)), input.assessment.maxScore),
          participationScore: Math.min(Math.max(0, Number(input.participationScore)), 100),
          remarks: clampStr(input.remarks || '', 400),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'grades', gradeId), {
          studentUid: input.studentUid,
          studentRegNumber: clampStr(input.studentRegNumber, 48),
          studentName: clampStr(input.studentName, 120),
          courseId: input.course.id,
          courseCode: input.course.code,
          assessmentId: input.assessment.id,
          assessmentTitle: input.assessment.title,
          assessmentType: input.assessment.type,
          lecturerUid: currentUser.uid,
          score: Math.min(Math.max(0, Number(input.score)), input.assessment.maxScore),
          maxScore: input.assessment.maxScore,
          participationScore: Math.min(Math.max(0, Number(input.participationScore)), 100),
          remarks: clampStr(input.remarks || '', 400),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      pushToast({ title: 'Grade & Participation Saved', message: `Recorded for ${input.studentName}.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `grades/${gradeId}`);
    }
  };

  const recordSessionAttendance = async (input: {
    course: CourseUnit;
    sessionDate: string;
    weekNumber: number;
    entries: Array<{
      studentUid: string;
      studentRegNumber: string;
      studentName: string;
      status: AttendanceStatus;
      participationPoints: number;
      arrivalTime?: string;
      departureTime?: string;
      notes?: string;
    }>;
  }) => {
    if (!currentUser) return;
    const dateSlug = input.sessionDate.replace(/[^a-zA-Z0-9]/g, '');
    let absentCount = 0;

    for (const entry of input.entries) {
      const attId = `${input.course.id}_${dateSlug}_${entry.studentUid}`;
      const cleanArrival = clampStr(entry.arrivalTime || '', 16);
      const cleanDeparture = clampStr(entry.departureTime || '', 16);
      try {
        const existingSnap = await getDoc(doc(db, 'attendance', attId));
        if (existingSnap.exists()) {
          const prevData = existingSnap.data() as Partial<AttendanceRecord>;
          await updateDoc(doc(db, 'attendance', attId), {
            status: entry.status,
            participationPoints: Math.min(Math.max(0, Number(entry.participationPoints)), 100),
            arrivalTime: cleanArrival || (prevData.arrivalTime ?? ''),
            departureTime: cleanDeparture || (prevData.departureTime ?? ''),
            notes: clampStr(entry.notes || '', 300),
            weekNumber: Number(input.weekNumber),
            sessionDate: clampStr(input.sessionDate, 32),
            checkInMethod:
              entry.status === 'present' && prevData.checkInMethod === 'zoom_live'
                ? 'zoom_live'
                : 'lecturer',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'attendance', attId), {
            studentUid: entry.studentUid,
            studentRegNumber: clampStr(entry.studentRegNumber, 48),
            studentName: clampStr(entry.studentName, 120),
            courseId: input.course.id,
            courseCode: input.course.code,
            lecturerUid: currentUser.uid,
            sessionDate: clampStr(input.sessionDate, 32),
            weekNumber: Number(input.weekNumber),
            status: entry.status,
            participationPoints: Math.min(Math.max(0, Number(entry.participationPoints)), 100),
            checkInMethod: 'lecturer',
            arrivalTime: cleanArrival,
            departureTime: cleanDeparture,
            notes: clampStr(entry.notes || '', 300),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (entry.status === 'absent') {
          absentCount += 1;
          // 1. Real-time push notification for absent student
          await addDoc(collection(db, 'notifications'), {
            recipientUid: entry.studentUid,
            type: 'absence',
            title: `Absence Alert: ${input.course.code}`,
            message: `You were marked absent for ${input.course.code} on ${input.sessionDate} (Week ${input.weekNumber}). Review the missed-class summary and course materials.`,
            courseCode: input.course.code,
            read: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          // 2. Automated email summary for missed class
          const courseMats = materials.filter((m) => m.courseId === input.course.id).slice(0, 3);
          const matLines = courseMats.length > 0
            ? courseMats.map((m) => `- ${m.title} (${m.category})`).join('\n')
            : '- Check the Centralized Document Repository for uploaded lecture slides and notes.';
          const subject = `[${input.course.code}] Missed Class Summary — ${input.sessionDate} (Week ${input.weekNumber})`;
          const summaryBody = [
            `Dear ${entry.studentName} (${entry.studentRegNumber}),`,
            '',
            `You were recorded as ABSENT for ${input.course.code}: ${input.course.title} on ${input.sessionDate} (Week ${input.weekNumber}).`,
            entry.notes ? `Lecturer Note: ${entry.notes}` : '',
            '',
            'Recommended Catch-Up Materials:',
            matLines,
            '',
            `Please review the Course Materials repository and reach out via the Messaging Portal if you have questions.`,
            `${profile?.displayName || input.course.lecturerName}`,
            'Academic Office',
          ]
            .filter(Boolean)
            .join('\n');

          let dispatchStatus: 'sent_smtp' | 'queued_in_app' = 'queued_in_app';
          try {
            const resp = await fetch('/api/notifications/missed-class-email', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                recipientEmail: '',
                studentName: entry.studentName,
                courseCode: input.course.code,
                sessionDate: input.sessionDate,
                subject,
                summaryBody,
                institutionName: institution.universityName,
              }),
            });
            if (resp.ok) {
              const data = (await resp.json()) as { dispatchStatus?: 'sent_smtp' | 'queued_in_app' };
              if (data.dispatchStatus === 'sent_smtp') {
                dispatchStatus = 'sent_smtp';
              }
            }
          } catch {
            // Keep queued_in_app
          }

          await addDoc(collection(db, 'missedClassSummaries'), {
            studentUid: entry.studentUid,
            studentRegNumber: clampStr(entry.studentRegNumber, 48),
            studentName: clampStr(entry.studentName, 120),
            lecturerUid: currentUser.uid,
            courseId: input.course.id,
            courseCode: input.course.code,
            sessionDate: clampStr(input.sessionDate, 32),
            subject: clampStr(subject, 180),
            summaryBody: clampStr(summaryBody, 4000),
            dispatchStatus,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `attendance/${attId}`);
      }

      // 3. Automatic threshold check: notify student via in-portal alert if Week X drops below 50%
      if (!entry.studentUid.startsWith('roster_') && isValidFirestoreId(entry.studentUid)) {
        const weekNum = Number(input.weekNumber);
        const existingWeekRecs = attendance.filter(
          (a) =>
            a.studentUid === entry.studentUid &&
            a.weekNumber === weekNum &&
            !(a.courseId === input.course.id && a.sessionDate === input.sessionDate)
        );
        const totalInWeek = existingWeekRecs.length + 1;
        const attendedInWeek =
          existingWeekRecs.filter((a) => a.status !== 'absent').length + (entry.status !== 'absent' ? 1 : 0);
        const weekRate = Math.round((attendedInWeek / totalInWeek) * 100);
        if (weekRate < 50) {
          try {
            await addDoc(collection(db, 'notifications'), {
              recipientUid: entry.studentUid,
              type: 'absence',
              title: clampStr(`Low Weekly Attendance Alert: Week ${weekNum} (${weekRate}%)`, 160),
              message: clampStr(
                `Your Week ${weekNum} attendance dropped to ${weekRate}% (${attendedInWeek}/${totalInWeek} classes attended), below the 50% minimum requirement. Attend upcoming lectures and review missed materials.`,
                600
              ),
              courseCode: clampStr(`WK${weekNum}`, 24),
              read: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Non-blocking secondary alert
          }
        }
      }
    }

    pushToast({
      title: 'Session Attendance Saved',
      message: absentCount > 0
        ? `Recorded ${input.entries.length} students. Sent ${absentCount} absence alert(s) & missed-class summaries.`
        : `Recorded attendance for ${input.entries.length} student(s).`,
      tone: 'success',
    });
  };

  const recordStudentZoomAttendance = async (input: {
    courseId: string;
    courseCode: string;
    lecturerUid: string;
    sessionDate: string;
    weekNumber: number;
  }) => {
    if (!currentUser || !profile) return;
    const dateSlug = input.sessionDate.replace(/[^a-zA-Z0-9]/g, '');
    const attId = `${input.courseId}_${dateSlug}_${currentUser.uid}`;
    const liveCourse = courses.find((c) => c.id === input.courseId);
    const resolvedLecturerUid = liveCourse?.lecturerUid || input.lecturerUid;
    try {
      const existingSnap = await getDoc(doc(db, 'attendance', attId));
      if (existingSnap.exists()) {
        return;
      }
      const nowDt = new Date();
      const arrivalClock = `${String(nowDt.getHours()).padStart(2, '0')}:${String(nowDt.getMinutes()).padStart(2, '0')}`;
      await setDoc(doc(db, 'attendance', attId), {
        studentUid: currentUser.uid,
        studentRegNumber: clampStr(profile.regNumber || currentUser.uid.slice(0, 10), 48),
        studentName: clampStr(profile.displayName, 120),
        courseId: input.courseId,
        courseCode: clampStr(input.courseCode, 24),
        lecturerUid: resolvedLecturerUid,
        sessionDate: clampStr(input.sessionDate, 32),
        weekNumber: Math.max(1, Math.min(52, Number(input.weekNumber) || 1)),
        status: 'present',
        participationPoints: 100,
        checkInMethod: 'zoom_live',
        arrivalTime: arrivalClock,
        notes: `Attended live online Zoom lecture (joined at ${arrivalClock})`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: 'Lecture Attendance Recorded',
        message: `Marked present for ${input.courseCode} (${input.sessionDate}) via live Zoom.`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `attendance/${attId}`);
    }
  };

  const publishCourseMaterial = async (input: {
    course: CourseUnit;
    title: string;
    category: MaterialCategory;
    description?: string;
    resourceUrl?: string;
    fileName?: string;
    fileDataUrl?: string;
    fileSizeBytes?: number;
    mimeType?: string;
  }) => {
    if (!currentUser || !profile) return;
    const rawFileDataUrl = (input.fileDataUrl || '').trim();
    const safeFileDataUrl = rawFileDataUrl && isSafeDownloadUrl(rawFileDataUrl) ? rawFileDataUrl.slice(0, 550000) : '';
    const safeSizeBytes =
      typeof input.fileSizeBytes === 'number' && input.fileSizeBytes >= 0 && input.fileSizeBytes <= 50000000
        ? Math.round(input.fileSizeBytes)
        : undefined;
    try {
      const payload: Record<string, unknown> = {
        courseId: input.course.id,
        courseCode: input.course.code,
        courseTitle: input.course.title,
        lecturerUid: currentUser.uid,
        lecturerName: clampStr(profile.displayName, 120),
        title: clampStr(input.title, 160),
        category: input.category,
        description: clampStr(input.description || '', 1000),
        resourceUrl: clampStr(input.resourceUrl || '', 2000),
        fileName: clampStr(input.fileName || '', 200),
        fileDataUrl: safeFileDataUrl,
        mimeType: clampStr(input.mimeType || '', 120),
        published: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (safeSizeBytes !== undefined) {
        payload.fileSizeBytes = safeSizeBytes;
      }

      await addDoc(collection(db, 'materials'), payload);

      const enrolledInCourse = enrollments.filter((e) => e.courseId === input.course.id && e.status === 'enrolled');
      for (const enr of enrolledInCourse) {
        if (enr.studentUid.startsWith('roster_')) continue;
        await addDoc(collection(db, 'notifications'), {
          recipientUid: enr.studentUid,
          type: 'material',
          title: clampStr(`New Course Material: ${input.course.code}`, 160),
          message: clampStr(
            `"${input.title}"${input.fileName ? ` (${input.fileName}${safeSizeBytes ? `, ${formatFileSizeBytes(safeSizeBytes)}` : ''})` : ''} added to the Course Resource Library.`,
            600
          ),
          courseCode: input.course.code,
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      pushToast({
        title: 'Course Material Published',
        message: `Uploaded "${input.title}" and notified ${enrolledInCourse.length} enrolled student(s).`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'materials');
    }
  };

  const deleteCourseMaterial = async (materialId: string) => {
    try {
      await deleteDoc(doc(db, 'materials', materialId));
      pushToast({ title: 'Material Removed', message: 'Course material removed from repository.', tone: 'info' });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `materials/${materialId}`);
    }
  };

  const createStudyGroup = async (input: {
    course: CourseUnit;
    topic: string;
    description?: string;
    sessionDate: string;
    sessionTime: string;
    meetingMode: StudyGroupMeetingMode;
    meetingLink?: string;
    location?: string;
    maxMembers: number;
  }) => {
    if (!currentUser || !profile) return;
    const rawLink = (input.meetingLink || '').trim();
    if (rawLink && !isSafeHttpUrl(rawLink)) {
      pushToast({
        title: 'Invalid Breakout Link',
        message: 'Online meeting link must start with https:// or http://.',
        tone: 'warning',
      });
      return;
    }
    const clampedMax = Math.max(2, Math.min(20, Number(input.maxMembers) || 6));
    try {
      await addDoc(collection(db, 'studyGroups'), {
        courseId: input.course.id,
        courseCode: clampStr(input.course.code, 24),
        courseTitle: clampStr(input.course.title, 140),
        topic: clampStr(input.topic, 160),
        description: clampStr(input.description || '', 600),
        sessionDate: clampStr(input.sessionDate, 32),
        sessionTime: clampStr(input.sessionTime, 40),
        meetingMode: input.meetingMode,
        meetingLink: clampStr(rawLink, 500),
        location: clampStr(
          input.location || (input.meetingMode === 'online' ? 'Online Breakout Room' : 'Campus Library Study Room'),
          120
        ),
        creatorUid: currentUser.uid,
        creatorName: clampStr(profile.displayName || 'Student', 120),
        creatorRegNumber: clampStr(profile.regNumber || '', 48),
        maxMembers: clampedMax,
        memberUids: [currentUser.uid],
        memberNames: [clampStr(profile.displayName || 'Student', 120)],
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: 'Study Group Created',
        message: `Breakout session "${input.topic}" opened for ${input.course.code} classmates.`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'studyGroups');
    }
  };

  const joinStudyGroup = async (group: StudyGroup) => {
    if (!currentUser || !profile) return;
    if (group.memberUids.includes(currentUser.uid)) return;
    if (group.memberUids.length >= group.maxMembers) {
      pushToast({
        title: 'Study Group Full',
        message: `"${group.topic}" has reached its ${group.maxMembers}-member limit.`,
        tone: 'warning',
      });
      return;
    }
    const nextUids = [...group.memberUids, currentUser.uid];
    const nextNames = [...group.memberNames, clampStr(profile.displayName || 'Student', 120)];
    const nextStatus = nextUids.length >= group.maxMembers ? 'full' : 'open';
    try {
      await updateDoc(doc(db, 'studyGroups', group.id), {
        memberUids: nextUids,
        memberNames: nextNames,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: 'Joined Study Group',
        message: `You joined "${group.topic}" (${group.courseCode}).`,
        tone: 'success',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `studyGroups/${group.id}`);
    }
  };

  const leaveStudyGroup = async (group: StudyGroup) => {
    if (!currentUser) return;
    if (group.creatorUid === currentUser.uid) {
      pushToast({
        title: 'Group Organizer',
        message: 'As the session organizer, you can delete the study group if you need to cancel it.',
        tone: 'info',
      });
      return;
    }
    const idx = group.memberUids.indexOf(currentUser.uid);
    if (idx === -1) return;
    const nextUids = group.memberUids.filter((_, i) => i !== idx);
    const nextNames = group.memberNames.filter((_, i) => i !== idx);
    if (nextUids.length === 0) return;
    try {
      await updateDoc(doc(db, 'studyGroups', group.id), {
        memberUids: nextUids,
        memberNames: nextNames,
        status: nextUids.length >= group.maxMembers ? 'full' : 'open',
        updatedAt: serverTimestamp(),
      });
      pushToast({
        title: 'Left Study Group',
        message: `Removed you from "${group.topic}".`,
        tone: 'info',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `studyGroups/${group.id}`);
    }
  };

  const deleteStudyGroup = async (groupId: string) => {
    try {
      await deleteDoc(doc(db, 'studyGroups', groupId));
      pushToast({
        title: 'Study Group Closed',
        message: 'Breakout study session removed.',
        tone: 'info',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `studyGroups/${groupId}`);
    }
  };

  const sendDirectMessage = async (input: {
    recipientUid: string;
    recipientName: string;
    courseCode?: string;
    subject: string;
    body: string;
  }) => {
    if (!currentUser || !profile) return;
    try {
      await addDoc(collection(db, 'messages'), {
        senderUid: currentUser.uid,
        senderName: clampStr(profile.displayName, 120),
        senderRole: profile.role,
        recipientUid: input.recipientUid,
        recipientName: clampStr(input.recipientName, 120),
        participantUids: [currentUser.uid, input.recipientUid],
        courseCode: clampStr(input.courseCode || '', 24),
        subject: clampStr(input.subject, 160),
        body: clampStr(input.body, 4000),
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Message Sent', message: `Delivered to ${input.recipientName}.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'messages');
    }
  };

  const markMessageRead = async (messageId: string) => {
    try {
      await updateDoc(doc(db, 'messages', messageId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `messages/${messageId}`);
    }
  };

  const publishCampusEvent = async (input: {
    title: string;
    category: EventCategory;
    eventDate: string;
    endDate?: string;
    location: string;
    description?: string;
  }) => {
    if (!currentUser || !profile) return;
    const cleanStart = clampStr(input.eventDate, 32);
    const cleanEnd = input.endDate ? clampStr(input.endDate, 32) : '';
    try {
      await addDoc(collection(db, 'events'), {
        title: clampStr(input.title, 160),
        category: input.category,
        eventDate: cleanStart,
        ...(cleanEnd && cleanEnd >= cleanStart ? { endDate: cleanEnd } : {}),
        location: clampStr(input.location, 120),
        description: clampStr(input.description || '', 1200),
        authorUid: currentUser.uid,
        authorName: clampStr(profile.displayName, 120),
        isCampusWide: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushToast({ title: 'Academic Calendar Updated', message: `${input.title} synced across all user calendars.`, tone: 'success' });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'events');
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notificationId), {
        read: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
    }
  };

  const markAllNotificationsRead = async () => {
    const unread = notifications.filter((n) => !n.read);
    for (const n of unread) {
      await markNotificationRead(n.id);
    }
  };

  const dispatchAutoWeeklyAttendanceAlert = async (input: {
    weekNumber: number;
    rate: number;
    attendedCount: number;
    completedCount: number;
  }) => {
    if (!currentUser || !profile || profile.role !== 'student' || !notificationsLoaded) return;
    if (input.completedCount <= 0 || input.rate >= 50) return;

    const weekTag = `WK${input.weekNumber}`;
    if (autoWeeklyAlertSentRef.current.has(weekTag)) return;

    const alreadyNotified = notifications.some(
      (n) => n.type === 'absence' && n.courseCode === weekTag
    );
    if (alreadyNotified) {
      autoWeeklyAlertSentRef.current.add(weekTag);
      return;
    }

    autoWeeklyAlertSentRef.current.add(weekTag);
    try {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: currentUser.uid,
        type: 'absence',
        title: clampStr(`Low Weekly Attendance Alert: Week ${input.weekNumber} (${input.rate}%)`, 160),
        message: clampStr(
          `Your Week ${input.weekNumber} lecture attendance dropped to ${input.rate}% (${input.attendedCount}/${input.completedCount} sessions attended), below the 50% threshold. Review your timetable and catch-up resources.`,
          600
        ),
        courseCode: clampStr(weekTag, 24),
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      autoWeeklyAlertSentRef.current.delete(weekTag);
    }
  };

  const sendAbsenteeismAlert = async (input: {
    studentUid?: string;
    studentName: string;
    regNumber: string;
    channel: 'in_portal' | 'email' | 'both';
    absentCount: number;
    attendanceRate: number | null;
    recipientEmail?: string;
    customNote?: string;
  }): Promise<{
    inPortalSent: boolean;
    emailDispatchStatus: 'sent_smtp' | 'queued_in_app' | 'not_requested';
  }> => {
    if (!currentUser || !profile) {
      return { inPortalSent: false, emailDispatchStatus: 'not_requested' };
    }
    const cleanUid = (input.studentUid || '').trim();
    const hasValidUid = isValidFirestoreId(cleanUid);
    const rateLabel = input.attendanceRate !== null ? `${input.attendanceRate}% attendance rate` : 'attendance below threshold';
    const summaryText = `Urgent Attendance Notice (${input.regNumber}): ${input.absentCount} recorded absence(s) (${rateLabel}). Please resume attending scheduled lectures immediately or contact Academic Administration.`;
    const fullBody = [
      `Dear ${input.studentName} (${input.regNumber}),`,
      '',
      `URGENT ABSENTEEISM ALERT from ${institution.universityName}:`,
      `Our academic attendance records show ${input.absentCount} recorded absence(s) (${rateLabel}).`,
      input.customNote?.trim() ? `Admin Note: ${input.customNote.trim()}` : '',
      '',
      'Please ensure you attend all upcoming live/in-person lectures or reply via the Portal Messaging Center with valid documentation.',
      '',
      `${profile.displayName || 'Academic Administration'}`,
      institution.universityName,
    ]
      .filter(Boolean)
      .join('\n');

    let inPortalSent = false;
    let emailDispatchStatus: 'sent_smtp' | 'queued_in_app' | 'not_requested' = 'not_requested';

    if ((input.channel === 'in_portal' || input.channel === 'both') && hasValidUid) {
      try {
        await addDoc(collection(db, 'notifications'), {
          recipientUid: cleanUid,
          type: 'absence',
          title: clampStr(
            `Urgent Absenteeism Alert (${input.absentCount} Absence${input.absentCount === 1 ? '' : 's'})`,
            160
          ),
          message: clampStr(
            input.customNote?.trim()
              ? `${summaryText} Note: ${input.customNote.trim()}`
              : summaryText,
            600
          ),
          courseCode: 'ATTEND',
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await addDoc(collection(db, 'messages'), {
          senderUid: currentUser.uid,
          senderName: clampStr(profile.displayName || 'Administration', 120),
          senderRole: profile.role,
          recipientUid: cleanUid,
          recipientName: clampStr(input.studentName, 120),
          participantUids: [currentUser.uid, cleanUid],
          courseCode: 'ATTEND',
          subject: clampStr(`Urgent Absenteeism Alert — ${input.regNumber}`, 160),
          body: clampStr(fullBody, 4000),
          read: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        inPortalSent = true;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'notifications');
      }
    }

    if (input.channel === 'email' || input.channel === 'both') {
      emailDispatchStatus = 'queued_in_app';
      try {
        const resp = await fetch('/api/notifications/missed-class-email', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientEmail: (input.recipientEmail || '').trim(),
            studentName: input.studentName,
            courseCode: 'ATTEND',
            sessionDate: getTodayIsoDate(),
            subject: clampStr(`[URGENT] Absenteeism Alert — ${input.studentName} (${input.regNumber})`, 180),
            summaryBody: clampStr(fullBody, 4000),
            institutionName: institution.universityName,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { dispatchStatus?: 'sent_smtp' | 'queued_in_app' };
          if (data.dispatchStatus === 'sent_smtp') {
            emailDispatchStatus = 'sent_smtp';
          }
        }
      } catch {
        emailDispatchStatus = 'queued_in_app';
      }

      // Ensure email-only fallback persists an urgent portal alert if student has an active UID and SMTP isn't configured
      if (!inPortalSent && hasValidUid && emailDispatchStatus === 'queued_in_app') {
        try {
          await addDoc(collection(db, 'notifications'), {
            recipientUid: cleanUid,
            type: 'absence',
            title: clampStr(
              `Urgent Absenteeism Alert (${input.absentCount} Absence${input.absentCount === 1 ? '' : 's'})`,
              160
            ),
            message: clampStr(summaryText, 600),
            courseCode: 'ATTEND',
            read: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          inPortalSent = true;
        } catch {
          // ignore
        }
      }
    }

    if (input.channel === 'in_portal' && !hasValidUid) {
      pushToast({
        title: 'Account Login Pending',
        message: `${input.studentName} has not activated a portal login yet. Provision pending logins first or enter their email address for email delivery.`,
        tone: 'warning',
      });
    } else if (emailDispatchStatus === 'sent_smtp') {
      pushToast({
        title: 'Urgent Absenteeism Alert Sent',
        message: inPortalSent
          ? `Dispatched urgent email and in-portal alert to ${input.studentName}.`
          : `Dispatched urgent absenteeism email to ${input.studentName}.`,
        tone: 'success',
      });
    } else if (input.channel === 'email' || input.channel === 'both') {
      pushToast({
        title: inPortalSent ? 'Urgent Alert Queued In-Portal' : 'Email Delivery Unavailable',
        message: inPortalSent
          ? `Delivered urgent in-portal alert to ${input.studentName} (provide a valid email + SMTP config for direct email relay).`
          : `Could not reach ${input.studentName} by email — ensure student email & SMTP relay are configured or provision portal login.`,
        tone: inPortalSent ? 'info' : 'warning',
      });
    } else if (inPortalSent) {
      pushToast({
        title: 'Urgent In-Portal Alert Sent',
        message: `Delivered urgent absenteeism notification & message to ${input.studentName}.`,
        tone: 'success',
      });
    }

    return { inPortalSent, emailDispatchStatus };
  };

  const authorizeStaffMember = async (input: {
    email: string;
    fullName: string;
    department: string;
    assignedRole: 'admin' | 'faculty';
    initialPassword?: string;
  }) => {
    if (!currentUser) return;
    const cleanEmail = input.email.trim().toLowerCase();
    if (!cleanEmail) return;
    const cleanName = clampStr(input.fullName || cleanEmail.split('@')[0], 120);
    const cleanDept = clampStr(
      input.department || (input.assignedRole === 'admin' ? 'University Administration' : 'Academic Faculty'),
      100
    );

    try {
      await setDoc(doc(db, 'facultyRegistry', cleanEmail), {
        email: cleanEmail,
        fullName: cleanName,
        department: cleanDept,
        assignedRole: input.assignedRole,
        authorizedBy: currentUser.uid,
        createdAt: serverTimestamp(),
      });

      const pwd = (input.initialPassword || '').trim();
      let provisionedUid = '';
      let providerDisabled = false;
      if (pwd.length >= 6) {
        const provAuth = getProvisioningAuth();
        try {
          const cred = await createUserWithEmailAndPassword(provAuth, cleanEmail, pwd);
          provisionedUid = cred.user.uid;
          await signOut(provAuth);
        } catch (authErr) {
          const code = (authErr as { code?: string })?.code || '';
          if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
            providerDisabled = true;
          } else if (code === 'auth/email-already-in-use') {
            try {
              const existingCred = await signInWithEmailAndPassword(provAuth, cleanEmail, pwd);
              provisionedUid = existingCred.user.uid;
              await signOut(provAuth);
            } catch {
              // Existing account will auto-promote on login
            }
          }
        }
      }

      if (provisionedUid) {
        if (input.assignedRole === 'admin') {
          await setDoc(doc(db, 'admins', provisionedUid), {
            uid: provisionedUid,
            email: cleanEmail,
            addedBy: currentUser.uid,
            createdAt: serverTimestamp(),
          });
        }
        const existingUserSnap = await getDoc(doc(db, 'users', provisionedUid));
        if (existingUserSnap.exists()) {
          await updateDoc(doc(db, 'users', provisionedUid), {
            displayName: cleanName,
            role: input.assignedRole,
            department: cleanDept,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', provisionedUid), {
            uid: provisionedUid,
            displayName: cleanName,
            role: input.assignedRole,
            regNumber: '',
            department: cleanDept,
            yearOfStudy: '',
            semester: institution.academicTerm,
            shareDirectoryProfile: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', provisionedUid, 'private', 'settings'), {
            uid: provisionedUid,
            email: clampStr(cleanEmail, 160),
            phone: '',
            emailAlerts: true,
            pushMaterials: true,
            pushAbsence: true,
            pushEvents: true,
            showInClassAnalytics: true,
            updatedAt: serverTimestamp(),
          });
        }
      }

      if (providerDisabled) {
        pushToast({
          title: 'Authorized via Google SSO (Password Pending)',
          message: `${cleanName} (${cleanEmail}) can sign in with Google SSO immediately. Enable Email/Password in Firebase Console to allow password sign-in.`,
          tone: 'warning',
        });
      } else {
        pushToast({
          title: input.assignedRole === 'admin' ? 'Administrator Added' : 'Faculty Member Added',
          message: `${cleanName} (${cleanEmail}) can now sign in via the private Staff/Admin link.`,
          tone: 'success',
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `facultyRegistry/${cleanEmail}`);
    }
  };

  const authorizeFacultyEmail = async (email: string) => {
    await authorizeStaffMember({
      email,
      fullName: email.split('@')[0] || 'Faculty Member',
      department: 'Academic Faculty',
      assignedRole: 'faculty',
    });
  };

  const removeStaffAuthorization = async (emailKey: string) => {
    try {
      await deleteDoc(doc(db, 'facultyRegistry', emailKey));
      pushToast({
        title: 'Access Removed',
        message: `${emailKey} removed from authorized staff registry.`,
        tone: 'info',
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `facultyRegistry/${emailKey}`);
    }
  };

  const checkEmailPasswordProviderStatus = async (): Promise<'enabled' | 'disabled'> => {
    const provAuth = getProvisioningAuth();
    try {
      await signInWithEmailAndPassword(
        provAuth,
        '__slau_provider_probe__@student.portal.local',
        'SlauProbeCheck!2026'
      );
      await signOut(provAuth);
      return 'enabled';
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
        return 'disabled';
      }
      return 'enabled';
    }
  };

  const provisionPendingRosterLogins = async (): Promise<{
    provisioned: number;
    skipped: number;
    providerDisabled: boolean;
  }> => {
    if (!currentUser) return { provisioned: 0, skipped: 0, providerDisabled: false };
    const pending = studentRoster.filter((r) => !r.claimedUid && r.accountStatus !== 'deactivated');
    if (pending.length === 0) {
      pushToast({
        title: 'All Roster Students Active',
        message: 'Every eligible roster student already has an active login account.',
        tone: 'info',
      });
      return { provisioned: 0, skipped: 0, providerDisabled: false };
    }

    const provAuth = getProvisioningAuth();
    let provisioned = 0;
    let skipped = 0;

    for (const r of pending) {
      const authEmail = regNumberToAuthEmail(r.regNumber);
      let studentUid = '';
      try {
        const cred = await createUserWithEmailAndPassword(provAuth, authEmail, DEFAULT_STUDENT_PASSWORD);
        studentUid = cred.user.uid;
        await signOut(provAuth);
      } catch (authErr) {
        const code = (authErr as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
          pushToast({
            title: 'Email/Password Still Disabled',
            message: 'Enable the Email/Password provider in Firebase Console first, then retry provisioning.',
            tone: 'warning',
          });
          return { provisioned, skipped: pending.length - provisioned, providerDisabled: true };
        }
        if (code === 'auth/email-already-in-use') {
          try {
            const existingCred = await signInWithEmailAndPassword(provAuth, authEmail, DEFAULT_STUDENT_PASSWORD);
            studentUid = existingCred.user.uid;
            await signOut(provAuth);
          } catch {
            skipped += 1;
            continue;
          }
        } else {
          skipped += 1;
          continue;
        }
      }

      if (studentUid) {
        try {
          await updateDoc(doc(db, 'studentRoster', r.id), {
            claimedUid: studentUid,
            accountStatus: 'active',
            updatedAt: serverTimestamp(),
          });
          const userSnap = await getDoc(doc(db, 'users', studentUid));
          if (!userSnap.exists()) {
            await setDoc(doc(db, 'users', studentUid), {
              uid: studentUid,
              displayName: clampStr(r.fullName, 120),
              role: 'student',
              regNumber: clampStr(r.regNumber.toUpperCase(), 48),
              department: clampStr(r.department || 'Bachelor of Information Technology', 100),
              yearOfStudy: clampStr(r.yearOfStudy || 'Year 1', 32),
              semester: clampStr(r.semester || institution.academicTerm, 64),
              accountStatus: 'active',
              shareDirectoryProfile: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'users', studentUid, 'private', 'settings'), {
              uid: studentUid,
              email: '',
              phone: '',
              emailAlerts: true,
              pushMaterials: true,
              pushAbsence: true,
              pushEvents: true,
              showInClassAnalytics: true,
              updatedAt: serverTimestamp(),
            });
          }
          if (Array.isArray(r.assignedCourseIds) && r.assignedCourseIds.length > 0) {
            await enrollStudentInCourses(
              { uid: studentUid, regNumber: r.regNumber, fullName: r.fullName },
              r.assignedCourseIds
            );
          }
          provisioned += 1;
        } catch {
          skipped += 1;
        }
      }
    }

    pushToast({
      title: 'Pending Student Logins Provisioned',
      message: `Activated ${provisioned} student account(s) with password "${DEFAULT_STUDENT_PASSWORD}"${skipped > 0 ? ` (${skipped} already customized)` : ''}.`,
      tone: 'success',
    });
    return { provisioned, skipped, providerDisabled: false };
  };

  // Automatically provision Firebase Auth logins (`slau@2026`) for any unclaimed studentRoster entries
  // once Email/Password authentication is enabled, when an admin/faculty member is signed in.
  useEffect(() => {
    if (!authReady || !currentUser || !isFacultyOrAdmin) return;
    const unclaimed = studentRoster.filter(
      (r) => !r.claimedUid && r.accountStatus !== 'deactivated' && !autoProvisionAttemptedKeysRef.current.has(r.id)
    );
    if (unclaimed.length === 0) return;
    unclaimed.forEach((r) => autoProvisionAttemptedKeysRef.current.add(r.id));

    let cancelled = false;
    (async () => {
      const status = await checkEmailPasswordProviderStatus();
      if (cancelled || status !== 'enabled') return;
      await provisionPendingRosterLogins();
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, currentUser?.uid, isFacultyOrAdmin, studentRoster]);

  const changeOwnPassword = async (currentPassword: string, newPassword: string) => {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Password changes require an active Email/Password or Registration Number sign-in session.');
    }
    const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
    if (!hasPasswordProvider) {
      throw new Error('This account signs in through Google Authentication and has no portal password to update.');
    }
    if (newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters long.');
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
    pushToast({
      title: 'Password Updated',
      message: 'Your portal login password has been updated across all devices.',
      tone: 'success',
    });
  };

  return (
    <AcademicContext.Provider
      value={{
        authReady,
        currentUser,
        profile,
        privateSettings,
        institution,
        academicSemesters,
        activeSemesterInfo,
        courses,
        enrollments,
        assessments,
        grades,
        attendance,
        materials,
        studyGroups,
        messages,
        events,
        notifications,
        notificationsLoaded,
        missedClassSummaries,
        directoryUsers,
        studentRoster,
        staffRegistry,
        studentLinkConfig,
        tuitionAccounts,
        tuitionPayments,
        assessmentSubmissions,
        toasts,
        dismissToast,
        pushToast,
        authNotice,
        clearAuthNotice,
        needsRegNumberBinding,
        bindStudentRegNumber,
        signInStudentWithReg,
        registerStudentWithReg,
        signInFacultyWithEmail,
        registerFacultyWithEmail,
        signInWithGooglePortal,
        logout,
        updateInstitutionConfig,
        updatePrivacyAndProfile,
        updateOwnProfilePhoto,
        addCourseUnit,
        updateCourseUnit,
        deleteCourseUnit,
        saveAcademicSemester,
        deleteAcademicSemester,
        enrollSelfInCourse,
        enrollSelfInCourses,
        enrollStudentInCourses,
        dropEnrollment,
        addRosterStudent,
        importStudentsBatch,
        saveUniversityStudentLinkConfig,
        fetchUniversityStudentFeed,
        updateRosterStudentCourses,
        setStudentAccountStatus,
        adminUpdateStudentProgramme,
        deleteRosterStudent,
        addAssessment,
        updateAssessmentControls,
        deleteAssessment,
        submitAnswerSheet,
        submitTuitionPayment,
        adminUpdateTuitionAccount,
        upsertGradeRecord,
        recordSessionAttendance,
        recordStudentZoomAttendance,
        publishCourseMaterial,
        deleteCourseMaterial,
        createStudyGroup,
        joinStudyGroup,
        leaveStudyGroup,
        deleteStudyGroup,
        sendDirectMessage,
        markMessageRead,
        publishCampusEvent,
        markNotificationRead,
        markAllNotificationsRead,
        dispatchAutoWeeklyAttendanceAlert,
        sendAbsenteeismAlert,
        authorizeFacultyEmail,
        authorizeStaffMember,
        removeStaffAuthorization,
        checkEmailPasswordProviderStatus,
        provisionPendingRosterLogins,
        changeOwnPassword,
        isSuperAdmin,
        isFacultyOrAdmin,
      }}
    >
      {children}
    </AcademicContext.Provider>
  );
}

export function useAcademic() {
  const ctx = useContext(AcademicContext);
  if (!ctx) throw new Error('useAcademic must be used inside AcademicProvider');
  return ctx;
}
