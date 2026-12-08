import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  KeyRound,
  Layers,
  LayoutDashboard,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldBan,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { DEFAULT_STUDENT_PASSWORD, FIREBASE_CONSOLE_AUTH_URL, FIREBASE_PROJECT_ID } from '../firebase';
import { useAcademic } from '../context/AcademicContext';
import {
  ALL_PROGRAMMES,
  ALL_WEEK_DAYS,
  doesModuleMatchProgramme,
  findProgrammeByNameOrCode,
  findProgrammeForReg,
  formatFileSizeBytes,
  formatSafeDate,
  getLectureSessionWindowStatus,
  getSemesterLifecycle,
  getWeekDates,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  isValidStudentRegNumber,
  normalizeRegKey,
  normalizeScheduleDayName,
  normalizeStudentRegNumber,
  resolveAcademicWeekNumber,
  sanitizeMoneyInput,
  resolveStudentAccountStatus,
  UNIVERSITY_FACULTIES,
  type AssessmentType,
  type AttendanceStatus,
  type MaterialCategory,
  type StudentAccountStatus,
} from '../types/academic';
import {
  computeStudentAbsenteeism,
  type AlertDeliveryChannel,
} from '../utils/absenteeism';
import {
  AbsenteeismToolbarControls,
  StudentAbsenteeismRowControl,
} from './AbsenteeismAlertToggle';
import { AcademicCalendar } from './AcademicCalendar';
import { AttendanceHeatMap } from './AttendanceHeatMap';
import { InstitutionBrandEditor } from './InstitutionBrandEditor';
import { LecturerResourceDropzone } from './LecturerResourceDropzone';
import { MessagingPortal } from './MessagingPortal';
import { PortalShell, type NavItem } from './PortalShell';
import { StudentAvatar } from './StudentAvatar';
import { StudentDirectoryAndLinkPanel } from './StudentDirectoryAndLinkPanel';
import { StudentStatusBadge } from './StudentStatusBadge';

export function FacultyAdminDashboard() {
  const {
    currentUser,
    profile,
    institution,
    academicSemesters,
    activeSemesterInfo,
    courses,
    enrollments,
    assessments,
    grades,
    attendance,
    materials,
    messages,
    missedClassSummaries,
    directoryUsers,
    studentRoster,
    staffRegistry,
    tuitionAccounts,
    tuitionPayments,
    assessmentSubmissions,
    isSuperAdmin,
    addCourseUnit,
    updateCourseUnit,
    deleteCourseUnit,
    saveAcademicSemester,
    deleteAcademicSemester,
    enrollStudentInCourses,
    dropEnrollment,
    addRosterStudent,
    updateRosterStudentCourses,
    setStudentAccountStatus,
    adminUpdateStudentProgramme,
    deleteRosterStudent,
    addAssessment,
    updateAssessmentControls,
    adminUpdateTuitionAccount,
    upsertGradeRecord,
    recordSessionAttendance,
    publishCourseMaterial,
    authorizeStaffMember,
    removeStaffAuthorization,
    checkEmailPasswordProviderStatus,
    provisionPendingRosterLogins,
    sendAbsenteeismAlert,
    pushToast,
  } = useAcademic();

  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (['student_records', 'student-records', 'registration', 'records', 'students'].includes(hash)) {
        return 'student_records';
      }
      if (['courses', 'assessments', 'attendance', 'materials', 'calendar', 'messages', 'tuition', 'institution', 'overview'].includes(hash)) {
        return hash;
      }
    }
    return 'overview';
  });

  React.useEffect(() => {
    if (typeof window !== 'undefined') {
      const targetHash = activeTab === 'student_records' ? 'student-records' : activeTab;
      if (window.location.hash !== `#${targetHash}`) {
        window.location.hash = targetHash;
      }
    }
  }, [activeTab]);

  React.useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '').toLowerCase();
      if (['student_records', 'student-records', 'registration', 'records', 'students'].includes(hash)) {
        setActiveTab('student_records');
      } else if (hash && ['overview', 'courses', 'assessments', 'attendance', 'materials', 'calendar', 'messages', 'tuition', 'institution'].includes(hash)) {
        setActiveTab(hash);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Academic Semester Schedule Form State (Admin)
  const [editingSemId, setEditingSemId] = useState<string | null>(null);
  const [semName, setSemName] = useState('');
  const [semStartDate, setSemStartDate] = useState('');
  const [semEndDate, setSemEndDate] = useState('');
  const [savingSem, setSavingSem] = useState(false);
  const [semError, setSemError] = useState('');

  // Course / Module Form State & Course-First Scope
  const [selectedCourseScope, setSelectedCourseScope] = useState<string>('all');
  const courseWorkspaceRef = React.useRef<HTMLDivElement | null>(null);
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDept, setCourseDept] = useState(
    ALL_PROGRAMMES.find((p) => p.name === profile?.department)?.name || 'Bachelor of Information Technology'
  );
  const [courseSem, setCourseSem] = useState(activeSemesterInfo.activeName || institution.academicTerm || 'Fall Semester 2026');
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseDay, setCourseDay] = useState('Monday');
  const [courseTime, setCourseTime] = useState('09:00 - 10:00');
  const [courseRoom, setCourseRoom] = useState('Lecture Hall A');
  const [courseZoomUrl, setCourseZoomUrl] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);

  // Inline Edit Course Schedule & Zoom Link
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [editCourseDay, setEditCourseDay] = useState('Monday');
  const [editCourseTime, setEditCourseTime] = useState('');
  const [editCourseRoom, setEditCourseRoom] = useState('');
  const [editCourseZoomUrl, setEditCourseZoomUrl] = useState('');
  const [updatingCourseSchedule, setUpdatingCourseSchedule] = useState(false);

  // Student Roster & Enrollment Assignment State
  const [rosterReg, setRosterReg] = useState('');
  const [rosterName, setRosterName] = useState('');
  const [rosterDept, setRosterDept] = useState('Bachelor of Information Technology');
  const [rosterYear, setRosterYear] = useState('Year 1');
  const [rosterSem, setRosterSem] = useState(institution.academicTerm || 'Fall Semester 2026');
  const [rosterPassword, setRosterPassword] = useState(DEFAULT_STUDENT_PASSWORD);
  const [rosterCourseIds, setRosterCourseIds] = useState<string[]>([]);
  const [savingRoster, setSavingRoster] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [rosterStatusFilter, setRosterStatusFilter] = useState<'all' | StudentAccountStatus>('all');
  const [editingStudentCourseKey, setEditingStudentCourseKey] = useState<string | null>(null);
  const [draftStudentCourse, setDraftStudentCourse] = useState('');
  const [savingStudentCourse, setSavingStudentCourse] = useState(false);
  const [statusUpdatingKey, setStatusUpdatingKey] = useState<string | null>(null);
  const [highAbsenteeismOnly, setHighAbsenteeismOnly] = useState(false);
  const [absenteeismChannel, setAbsenteeismChannel] = useState<AlertDeliveryChannel>('both');
  const [sendingBulkAbsenteeism, setSendingBulkAbsenteeism] = useState(false);
  const [sentAbsenteeismMap, setSentAbsenteeismMap] = useState<Record<string, string>>({});

  // Active Student Direct Enrollment State
  const [selectedActiveStudentUid, setSelectedActiveStudentUid] = useState('');
  const [directCourseIds, setDirectCourseIds] = useState<string[]>([]);

  // Assessment Form State
  const [assCourseId, setAssCourseId] = useState('');
  const [assTitle, setAssTitle] = useState('');
  const [assType, setAssType] = useState<AssessmentType>('coursework');
  const [assMaxScore, setAssMaxScore] = useState(100);
  const [assWeight, setAssWeight] = useState(20);
  const [assDueDate, setAssDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [assDesc, setAssDesc] = useState('');
  const [assMinTuition, setAssMinTuition] = useState<number>(institution.courseworkMinTuitionPercent ?? 50);
  const [assAllowDownload, setAssAllowDownload] = useState(true);
  const [assAllowCopyPaste, setAssAllowCopyPaste] = useState(false);
  const [savingAss, setSavingAss] = useState(false);
  const [expandedAssessmentId, setExpandedAssessmentId] = useState<string | null>(null);

  // Admin Tuition Management Drafts & Search
  const [tuitionSearch, setTuitionSearch] = useState('');
  const [tuitionStatusFilter, setTuitionStatusFilter] = useState<'all' | 'cleared' | 'balance_due'>('all');
  const [tuitionDrafts, setTuitionDrafts] = useState<
    Record<string, { totalTuitionFee: string; amountPaid: string; manualApprovalOverride: boolean }>
  >({});

  // Grading State
  const [gradeCourseId, setGradeCourseId] = useState('');
  const [gradeAssessmentId, setGradeAssessmentId] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: number; participation: number; remarks: string }>>({});

  // Attendance Session State
  const [attCourseId, setAttCourseId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attWeek, setAttWeek] = useState(1);
  const [attDrafts, setAttDrafts] = useState<Record<string, { status: AttendanceStatus; participation: number; notes: string }>>({});
  const [savingAttendance, setSavingAttendance] = useState(false);

  // Material Form State
  const [matCourseId, setMatCourseId] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] = useState<MaterialCategory>('lecture_notes');
  const [matDesc, setMatDesc] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matFileName, setMatFileName] = useState('');

  const studentPhotoLookup = useMemo(() => {
    const byUid = new Map<string, string>();
    const byReg = new Map<string, string>();
    for (const u of directoryUsers) {
      if (u.photoUrl) {
        byUid.set(u.uid, u.photoUrl);
        if (u.regNumber) {
          byReg.set(normalizeRegKey(u.regNumber), u.photoUrl);
        }
      }
    }
    return {
      get: (uid?: string, regNumber?: string) =>
        (uid ? byUid.get(uid) : undefined) ||
        (regNumber ? byReg.get(normalizeRegKey(regNumber)) : undefined) ||
        undefined,
    };
  }, [directoryUsers]);

  // Admin & Faculty Authorization State
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffDept, setNewStaffDept] = useState('University Administration');
  const [newStaffRole, setNewStaffRole] = useState<'admin' | 'faculty'>('admin');
  const [newStaffPassword, setNewStaffPassword] = useState(DEFAULT_STUDENT_PASSWORD);
  const [savingAuthEmail, setSavingAuthEmail] = useState(false);
  const [copiedStaffLink, setCopiedStaffLink] = useState(false);
  const [providerStatus, setProviderStatus] = useState<'unknown' | 'checking' | 'enabled' | 'disabled'>('unknown');
  const [provisioningRoster, setProvisioningRoster] = useState(false);

  const pendingRosterCount = useMemo(
    () => studentRoster.filter((r) => !r.claimedUid).length,
    [studentRoster]
  );

  const handleCheckProviderReadiness = async () => {
    setProviderStatus('checking');
    try {
      const res = await checkEmailPasswordProviderStatus();
      setProviderStatus(res);
    } catch {
      setProviderStatus('unknown');
    }
  };

  const handleProvisionPendingLogins = async () => {
    setProvisioningRoster(true);
    try {
      const res = await provisionPendingRosterLogins();
      if (res.providerDisabled) {
        setProviderStatus('disabled');
      } else if (res.provisioned > 0) {
        setProviderStatus('enabled');
      }
    } finally {
      setProvisioningRoster(false);
    }
  };

  const activeStudents = useMemo(
    () => directoryUsers.filter((u) => u.role === 'student'),
    [directoryUsers]
  );

  const filteredTuitionStudents = useMemo(() => {
    const q = tuitionSearch.trim().toLowerCase();
    return activeStudents.filter((stu) => {
      const acct = tuitionAccounts.find((t) => t.studentUid === stu.uid);
      const isCleared = Boolean(acct?.manualApprovalOverride || (acct?.paidPercent ?? 0) >= 100);
      if (tuitionStatusFilter === 'cleared' && !isCleared) return false;
      if (tuitionStatusFilter === 'balance_due' && isCleared) return false;
      if (!q) return true;
      const haystack = `${stu.displayName} ${stu.regNumber || ''} ${stu.department || ''} ${stu.yearOfStudy || ''} ${stu.semester || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [activeStudents, tuitionAccounts, tuitionSearch, tuitionStatusFilter]);

  const filteredTuitionPayments = useMemo(() => {
    const q = tuitionSearch.trim().toLowerCase();
    if (!q) return tuitionPayments;
    return tuitionPayments.filter((p) =>
      `${p.studentName} ${p.studentRegNumber} ${p.referenceCode} ${p.paymentMethod}`.toLowerCase().includes(q)
    );
  }, [tuitionPayments, tuitionSearch]);

  const unreadMessagesCount = useMemo(
    () => messages.filter((m) => m.recipientUid === currentUser?.uid && !m.read).length,
    [messages, currentUser?.uid]
  );

  const uniqueEnrolledStudentsCount = useMemo(() => {
    const ids = new Set<string>();
    enrollments.filter((e) => e.status === 'enrolled').forEach((e) => ids.add(e.studentUid));
    studentRoster.forEach((r) => ids.add(r.regNumber));
    return ids.size;
  }, [enrollments, studentRoster]);

  const overallAttendanceRate = useMemo(() => {
    if (attendance.length === 0) return null;
    const ok = attendance.filter((a) => a.status !== 'absent').length;
    return Math.round((ok / attendance.length) * 100);
  }, [attendance]);

  const courseAnalytics = useMemo(() => {
    return courses.map((course) => {
      const courseEnr = enrollments.filter((e) => e.courseId === course.id && e.status === 'enrolled');
      const courseGrades = grades.filter((g) => g.courseId === course.id);
      const courseAtt = attendance.filter((a) => a.courseId === course.id);

      const avgScore =
        courseGrades.length > 0
          ? Math.round(
              courseGrades.reduce((s, g) => s + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) /
                courseGrades.length
            )
          : 0;
      const avgPart =
        courseGrades.length > 0
          ? Math.round(courseGrades.reduce((s, g) => s + g.participationScore, 0) / courseGrades.length)
          : courseAtt.length > 0
            ? Math.round(courseAtt.reduce((s, a) => s + a.participationPoints, 0) / courseAtt.length)
            : 0;
      const attPct =
        courseAtt.length > 0
          ? Math.round((courseAtt.filter((a) => a.status !== 'absent').length / courseAtt.length) * 100)
          : 0;

      return {
        course,
        enrolledCount: courseEnr.length,
        avgScore,
        avgPart,
        attPct,
        gradedCount: courseGrades.length,
        sessionCount: courseAtt.length,
      };
    });
  }, [courses, enrollments, grades, attendance]);

  const scopedProgramme = useMemo(
    () => (selectedCourseScope === 'all' ? null : findProgrammeByNameOrCode(selectedCourseScope)),
    [selectedCourseScope]
  );

  const filteredCatalogCourses = useMemo(() => {
    if (selectedCourseScope === 'all') return courses;
    return courses.filter((c) =>
      doesModuleMatchProgramme(c.department, scopedProgramme, selectedCourseScope)
    );
  }, [courses, scopedProgramme, selectedCourseScope]);

  const handleSelectCourseScope = (courseName: string, shouldScroll = false) => {
    setSelectedCourseScope(courseName);
    if (courseName !== 'all') {
      setCourseDept(courseName);
    }
    if (shouldScroll) {
      courseWorkspaceRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Individual Student Semester Course Overview (combining active enrollments & pre-enrolled roster)
  const studentSemesterSummaries = useMemo(() => {
    const dirByUid = new Map(directoryUsers.filter((u) => u.role === 'student').map((u) => [u.uid, u]));
    const dirByReg = new Map(
      directoryUsers
        .filter((u) => u.role === 'student' && u.regNumber)
        .map((u) => [u.regNumber!.trim().toUpperCase(), u])
    );

    const map = new Map<
      string,
      {
        key: string;
        uid?: string;
        regNumber: string;
        fullName: string;
        department: string;
        semester: string;
        accountStatus: StudentAccountStatus;
        courseIds: string[];
        enrollmentRecords: typeof enrollments;
        rosterId?: string;
      }
    >();

    for (const r of studentRoster) {
      const regUpper = r.regNumber.toUpperCase();
      const matchedDir = (r.claimedUid ? dirByUid.get(r.claimedUid) : undefined) || dirByReg.get(regUpper);
      const effectiveStatus = resolveStudentAccountStatus({
        accountStatus:
          r.accountStatus === 'deactivated' || matchedDir?.accountStatus === 'deactivated'
            ? 'deactivated'
            : r.accountStatus || matchedDir?.accountStatus,
        claimedUid: r.claimedUid || matchedDir?.uid,
      });
      map.set(regUpper, {
        key: `roster_${r.id}`,
        uid: r.claimedUid || matchedDir?.uid || undefined,
        regNumber: r.regNumber,
        fullName: r.fullName,
        department: matchedDir?.department || r.department,
        semester: r.semester,
        accountStatus: effectiveStatus,
        courseIds: r.assignedCourseIds || [],
        enrollmentRecords: [],
        rosterId: r.id,
      });
    }

    for (const enr of enrollments.filter((e) => e.status === 'enrolled')) {
      const regKey = (enr.studentRegNumber || enr.studentUid).toUpperCase();
      const matchedDir = dirByUid.get(enr.studentUid) || dirByReg.get(regKey);
      const existing = map.get(regKey);
      if (existing) {
        if (existing.accountStatus !== 'deactivated') {
          existing.accountStatus = matchedDir?.accountStatus === 'deactivated' ? 'deactivated' : 'active';
        }
        existing.uid = enr.studentUid;
        if (!existing.courseIds.includes(enr.courseId)) {
          existing.courseIds.push(enr.courseId);
        }
        existing.enrollmentRecords.push(enr);
      } else {
        map.set(regKey, {
          key: `enr_${enr.studentUid}`,
          uid: enr.studentUid,
          regNumber: enr.studentRegNumber,
          fullName: enr.studentName,
          department:
            matchedDir?.department ||
            findProgrammeForReg(enr.studentRegNumber)?.name ||
            'Undergraduate Studies',
          semester: enr.semester,
          accountStatus: resolveStudentAccountStatus({
            accountStatus: matchedDir?.accountStatus,
            claimedUid: enr.studentUid,
          }),
          courseIds: [enr.courseId],
          enrollmentRecords: [enr],
        });
      }
    }

    const enrichedAll = Array.from(map.values()).map((s) => ({
      ...s,
      absenteeism: computeStudentAbsenteeism(attendance, s.uid, s.regNumber),
    }));

    const q = studentSearch.trim().toLowerCase();
    return enrichedAll.filter((s) => {
      const matchesStatus = rosterStatusFilter === 'all' || s.accountStatus === rosterStatusFilter;
      const matchesAbs = !highAbsenteeismOnly || s.absenteeism.isHighAbsenteeism;
      const matchesSearch = !q || `${s.fullName} ${s.regNumber} ${s.department} ${s.semester}`.toLowerCase().includes(q);
      return matchesStatus && matchesAbs && matchesSearch;
    });
  }, [studentRoster, enrollments, directoryUsers, attendance, studentSearch, rosterStatusFilter, highAbsenteeismOnly]);

  const highAbsenteeismCount = useMemo(() => {
    const dirByUid = new Map(directoryUsers.filter((u) => u.role === 'student').map((u) => [u.uid, u]));
    const checkedKeys = new Set<string>();
    let flagged = 0;
    for (const r of studentRoster) {
      const key = r.regNumber.toUpperCase();
      checkedKeys.add(key);
      const uid = r.claimedUid || dirByUid.get(r.claimedUid || '')?.uid;
      if (computeStudentAbsenteeism(attendance, uid, r.regNumber).isHighAbsenteeism) {
        flagged += 1;
      }
    }
    for (const enr of enrollments.filter((e) => e.status === 'enrolled')) {
      const key = (enr.studentRegNumber || enr.studentUid).toUpperCase();
      if (checkedKeys.has(key)) continue;
      checkedKeys.add(key);
      if (computeStudentAbsenteeism(attendance, enr.studentUid, enr.studentRegNumber).isHighAbsenteeism) {
        flagged += 1;
      }
    }
    return flagged;
  }, [studentRoster, enrollments, directoryUsers, attendance]);

  const handleBulkAbsenteeismNotify = async () => {
    const flagged = studentSemesterSummaries.filter((s) => s.absenteeism.isHighAbsenteeism);
    if (flagged.length === 0) return;
    setSendingBulkAbsenteeism(true);
    let sent = 0;
    try {
      for (const stu of flagged) {
        const res = await sendAbsenteeismAlert({
          studentUid: stu.uid,
          studentName: stu.fullName,
          regNumber: stu.regNumber,
          channel: absenteeismChannel,
          absentCount: stu.absenteeism.absentCount,
          attendanceRate: stu.absenteeism.attendanceRate,
        });
        if (res.inPortalSent || res.emailDispatchStatus === 'sent_smtp') {
          sent += 1;
          setSentAbsenteeismMap((prev) => ({
            ...prev,
            [stu.regNumber]:
              res.emailDispatchStatus === 'sent_smtp' && res.inPortalSent
                ? 'Sent (Email + In-Portal)'
                : res.emailDispatchStatus === 'sent_smtp'
                  ? 'Sent (Urgent Email)'
                  : 'Sent (In-Portal Alert)',
          }));
        }
      }
      pushToast({
        title: 'Urgent Absenteeism Alerts Dispatched',
        message: `Sent alerts for ${sent} of ${flagged.length} high-absenteeism student(s).`,
        tone: sent > 0 ? 'success' : 'warning',
      });
    } finally {
      setSendingBulkAbsenteeism(false);
    }
  };

  const handleSaveSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    setSemError('');
    setSavingSem(true);
    try {
      await saveAcademicSemester({
        id: editingSemId || undefined,
        name: semName,
        startDate: semStartDate,
        endDate: semEndDate,
      });
      setCourseSem(semName.trim());
      setEditingSemId(null);
      setSemName('');
      setSemStartDate('');
      setSemEndDate('');
    } catch (err) {
      setSemError(err instanceof Error ? err.message : 'Unable to save semester.');
    } finally {
      setSavingSem(false);
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseCode.trim() || !courseTitle.trim()) return;
    setSavingCourse(true);
    try {
      await addCourseUnit({
        code: courseCode,
        title: courseTitle,
        department: courseDept,
        semester: courseSem,
        credits: Number(courseCredits),
        scheduleDay: courseDay,
        scheduleTime: courseTime,
        room: courseRoom,
        zoomUrl: courseZoomUrl.trim(),
      });
      setCourseCode('');
      setCourseTitle('');
      setCourseZoomUrl('');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleSaveCourseSchedule = async (courseId: string) => {
    setUpdatingCourseSchedule(true);
    try {
      await updateCourseUnit(courseId, {
        scheduleDay: editCourseDay,
        scheduleTime: editCourseTime,
        room: editCourseRoom,
        zoomUrl: editCourseZoomUrl.trim(),
      });
      setEditingCourseId(null);
    } finally {
      setUpdatingCourseSchedule(false);
    }
  };

  const handleAddRosterStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedReg = normalizeStudentRegNumber(rosterReg);
    if (!normalizedReg || !rosterName.trim()) return;
    if (!isValidStudentRegNumber(normalizedReg)) {
      pushToast({
        title: 'Invalid Registration Number',
        message:
          'Registration number must start with a valid programme code followed by "/" (e.g. BAIT/..., BBA/..., BAED/...).',
        tone: 'warning',
      });
      return;
    }
    setSavingRoster(true);
    try {
      await addRosterStudent({
        regNumber: normalizedReg,
        fullName: rosterName,
        department: rosterDept,
        yearOfStudy: rosterYear,
        semester: rosterSem,
        assignedCourseIds: rosterCourseIds,
        initialPassword: rosterPassword || DEFAULT_STUDENT_PASSWORD,
      });
      setRosterReg('');
      setRosterName('');
      setRosterPassword(DEFAULT_STUDENT_PASSWORD);
      setRosterCourseIds([]);
    } finally {
      setSavingRoster(false);
    }
  };

  const handleDirectEnroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = activeStudents.find((s) => s.uid === selectedActiveStudentUid);
    if (!stu || directCourseIds.length === 0) return;
    await enrollStudentInCourses(
      { uid: stu.uid, regNumber: stu.regNumber || stu.uid.slice(0, 8), fullName: stu.displayName },
      directCourseIds
    );
    setDirectCourseIds([]);
  };

  const handleAddAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === assCourseId);
    if (!course || !assTitle.trim()) return;
    setSavingAss(true);
    try {
      await addAssessment({
        course,
        title: assTitle,
        type: assType,
        maxScore: Number(assMaxScore),
        weightPercent: Number(assWeight),
        dueDate: assDueDate,
        description: assDesc,
        minTuitionPercent: Number(assMinTuition),
        allowAnswerSheetDownload: assAllowDownload,
        allowCopyPaste: assAllowCopyPaste,
      });
      setAssTitle('');
      setAssDesc('');
    } finally {
      setSavingAss(false);
    }
  };

  const selectedGradeCourse = courses.find((c) => c.id === gradeCourseId) || null;
  const selectedGradeAssessment = assessments.find((a) => a.id === gradeAssessmentId) || null;
  const gradeEnrolledStudents = useMemo(
    () => enrollments.filter((e) => e.courseId === gradeCourseId && e.status === 'enrolled'),
    [enrollments, gradeCourseId]
  );

  const selectedAttCourse = courses.find((c) => c.id === attCourseId) || null;
  const attEnrolledStudents = useMemo(
    () => enrollments.filter((e) => e.courseId === attCourseId && e.status === 'enrolled'),
    [enrollments, attCourseId]
  );

  const currentWeekDays = useMemo(() => getWeekDates(new Date()), []);

  const currentWeekSessionAudit = useMemo(() => {
    const dayByName = new Map(currentWeekDays.map((d) => [d.dayName, d]));
    const now = new Date();
    return courses
      .map((course) => {
        const dayKey = normalizeScheduleDayName(course.scheduleDay);
        const dayInfo = dayKey ? dayByName.get(dayKey) : undefined;
        if (!dayInfo) return null;
        const win = getLectureSessionWindowStatus(
          course.scheduleDay,
          course.scheduleTime,
          dayInfo.isoDate,
          now
        );
        const enrolled = enrollments.filter(
          (e) => e.courseId === course.id && e.status === 'enrolled'
        );
        const sessionRecords = attendance.filter(
          (a) => a.courseId === course.id && a.sessionDate === dayInfo.isoDate
        );
        const byStudentUid = new Map(sessionRecords.map((r) => [r.studentUid, r]));
        const attendedList = enrolled.filter((e) => {
          const rec = byStudentUid.get(e.studentUid);
          return rec && rec.status !== 'absent';
        });
        return {
          course,
          dayInfo,
          win,
          weekNumber: resolveAcademicWeekNumber(dayInfo.dateObj, activeSemesterInfo.activeSemester),
          enrolled,
          byStudentUid,
          attendedCount: attendedList.length,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.dayInfo.isoDate.localeCompare(b.dayInfo.isoDate));
  }, [courses, currentWeekDays, enrollments, attendance, activeSemesterInfo.activeSemester]);

  const handleSaveAttendance = async () => {
    if (!selectedAttCourse || attEnrolledStudents.length === 0) return;
    setSavingAttendance(true);
    try {
      const entries = attEnrolledStudents.map((enr) => {
        const saved = attendance.find(
          (a) =>
            a.courseId === selectedAttCourse.id &&
            a.sessionDate === attDate &&
            a.studentUid === enr.studentUid
        );
        const draft = attDrafts[enr.studentUid] || {
          status: (saved?.status ?? 'present') as AttendanceStatus,
          participation: saved?.participationPoints ?? 100,
          notes: saved?.notes ?? '',
        };
        return {
          studentUid: enr.studentUid,
          studentRegNumber: enr.studentRegNumber,
          studentName: enr.studentName,
          status: draft.status,
          participationPoints: draft.participation,
          notes: draft.notes,
        };
      });
      await recordSessionAttendance({
        course: selectedAttCourse,
        sessionDate: attDate,
        weekNumber: Number(attWeek),
        entries,
      });
    } finally {
      setSavingAttendance(false);
    }
  };

  const handleAuthorizeStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffEmail.trim()) return;
    setSavingAuthEmail(true);
    try {
      await authorizeStaffMember({
        email: newStaffEmail,
        fullName: newStaffName,
        department: newStaffDept,
        assignedRole: newStaffRole,
        initialPassword: newStaffPassword,
      });
      setNewStaffEmail('');
      setNewStaffName('');
      setNewStaffPassword(DEFAULT_STUDENT_PASSWORD);
    } finally {
      setSavingAuthEmail(false);
    }
  };

  const privateStaffPortalUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/#admin` : '/#admin';

  const handleCopyStaffUrl = async () => {
    try {
      await navigator.clipboard.writeText(privateStaffPortalUrl);
      setCopiedStaffLink(true);
      setTimeout(() => setCopiedStaffLink(false), 2500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Analytics Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'student_records', label: 'Student Registration & Records', icon: <Users className="w-4 h-4" />, badge: pendingRosterCount > 0 ? pendingRosterCount : undefined },
    { id: 'courses', label: 'Course Units & Roster', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'assessments', label: 'Coursework & Grades', icon: <Award className="w-4 h-4" /> },
    { id: 'attendance', label: 'Session Attendance', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'materials', label: 'Course Materials', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendar & Events', icon: <Calendar className="w-4 h-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4" />, badge: unreadMessagesCount },
    ...(isSuperAdmin
      ? [
          { id: 'tuition', label: 'Tuition & Clearance', icon: <CreditCard className="w-4 h-4" /> },
          { id: 'admin_access', label: 'Administrators & Faculty', icon: <ShieldCheck className="w-4 h-4" /> },
        ]
      : []),
    { id: 'institution', label: isSuperAdmin ? 'University Branding & Auth' : 'University Branding', icon: <Building2 className="w-4 h-4" /> },
  ];

  return (
    <PortalShell navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {isSuperAdmin ? 'University Administration & Faculty Control' : 'Lecturer Academic Workspace'} · {institution.academicTerm}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                Performance Analytics &amp; Academic Operations
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('student_records')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Add / Link Students</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('courses')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Manage Course Units</span>
              </button>
            </div>
          </div>

          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Course Units</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{courses.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Enrolled Students</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{uniqueEnrolledStudentsCount}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Courseworks &amp; Exams</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{assessments.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Mean Attendance</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">
                {overallAttendanceRate !== null ? `${overallAttendanceRate}%` : '—'}
              </div>
            </div>
          </div>

          {/* Student Performance Analytics by Course Unit */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <BarChart3 className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Student Performance &amp; Participation Analytics
              </h2>
            </div>

            {courseAnalytics.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add course units, record session attendance, and post grades to view live performance analytics per course.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Course Unit</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Enrolled</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Avg Grade</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Participation</th>
                      <th className="py-2.5 font-medium text-right">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {courseAnalytics.map((row) => (
                      <tr key={row.course.id}>
                        <td className="py-3 pr-4">
                          <div className="font-inter text-xs font-semibold text-slate-900 dark:text-white">{row.course.code}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">{row.course.title}</div>
                        </td>
                        <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">{row.enrolledCount}</td>
                        <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                          {row.gradedCount > 0 ? `${row.avgScore}%` : '—'}
                        </td>
                        <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                          {row.gradedCount > 0 || row.sessionCount > 0 ? `${row.avgPart}%` : '—'}
                        </td>
                        <td className="py-3 text-right font-inter tabular-nums text-xs">
                          {row.sessionCount > 0 ? `${row.attPct}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Class Attendance Heat Map Across Semester */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <AttendanceHeatMap
              records={attendance}
              activeSemester={activeSemesterInfo.activeSemester}
              courses={courses}
              mode="faculty"
              title="Semester Class Attendance Heat Map"
            />
          </div>

          {/* Automated Missed-Class Email Summary Log */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-3">
              <Mail className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Automated Missed-Class Email Summaries
              </h2>
            </div>
            {missedClassSummaries.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                Automated summaries are generated and dispatched whenever a student is marked Absent during session attendance.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {missedClassSummaries.slice(0, 10).map((s) => (
                  <div key={s.id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {s.studentName} ({s.studentRegNumber}) · {s.courseCode}
                      </span>
                      <span className="font-inter text-slate-500 dark:text-slate-400">
                        {s.sessionDate} · {s.dispatchStatus === 'sent_smtp' ? 'Sent via Email' : 'Delivered to Student Portal'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">{s.subject}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'students' && <StudentDirectoryAndLinkPanel />}

      {activeTab === 'courses' && (
        <div className="space-y-6">
          {/* Academic Semesters & Beginning/Ending Dates */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Academic Semesters &amp; Registration Date Windows
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Set beginning and ending dates for each semester. When a semester ends, it automatically closes while keeping its modules visible, and opens the next semester on its start date.
                </p>
              </div>
              <div className="text-xs font-inter text-slate-600 dark:text-slate-300 shrink-0">
                Current: <span className="font-semibold text-[#9E0B1E] dark:text-rose-400">{activeSemesterInfo.activeName}</span>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {isSuperAdmin && (
                <form onSubmit={handleSaveSemester} className="lg:col-span-5 space-y-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {editingSemId ? 'Edit Semester Dates' : 'Add Semester Window'}
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Semester Name</label>
                    <input
                      type="text"
                      required
                      value={semName}
                      onChange={(e) => setSemName(e.target.value)}
                      placeholder="e.g., Semester 1 2026"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Beginning Date</label>
                      <input
                        type="date"
                        required
                        value={semStartDate}
                        onChange={(e) => setSemStartDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Ending Date</label>
                      <input
                        type="date"
                        required
                        value={semEndDate}
                        onChange={(e) => setSemEndDate(e.target.value)}
                        className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                  </div>
                  {semError && (
                    <div className="text-xs text-red-600 dark:text-red-400">{semError}</div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={savingSem}
                      className="flex-1 py-2 px-3 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                    >
                      {savingSem ? 'Saving...' : editingSemId ? 'Update Semester Dates' : 'Save Semester'}
                    </button>
                    {editingSemId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingSemId(null);
                          setSemName('');
                          setSemStartDate('');
                          setSemEndDate('');
                          setSemError('');
                        }}
                        className="py-2 px-3 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}

              <div className={isSuperAdmin ? 'lg:col-span-7' : 'lg:col-span-12'}>
                {academicSemesters.length === 0 ? (
                  <div className="py-8 px-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      No semester date windows configured yet. Add Semester 1 and Semester 2 beginning/ending dates so student module selection opens and closes automatically by date.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    {academicSemesters.map((sem) => {
                      const lifecycle = getSemesterLifecycle(sem);
                      const modCount = courses.filter(
                        (c) => c.semester.trim().toLowerCase() === sem.name.trim().toLowerCase()
                      ).length;
                      return (
                        <div key={sem.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-950/30">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900 dark:text-white">{sem.name}</span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  lifecycle.status === 'open'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : lifecycle.status === 'closed'
                                      ? 'text-slate-500 dark:text-slate-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {lifecycle.label}
                              </span>
                            </div>
                            <div className="text-xs font-inter text-slate-500 dark:text-slate-400 mt-0.5">
                              {sem.startDate} → {sem.endDate} · {modCount} module(s)
                            </div>
                          </div>

                          {isSuperAdmin && (
                            <div className="flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSemId(sem.id);
                                  setSemName(sem.name);
                                  setSemStartDate(sem.startDate);
                                  setSemEndDate(sem.endDate);
                                  setSemError('');
                                }}
                                className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                              >
                                Edit Dates
                              </button>
                              <button
                                type="button"
                                onClick={() => void deleteAcademicSemester(sem.id)}
                                aria-label={`Remove ${sem.name}`}
                                className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Course-First Selection Bar + Module Authoring & Catalog */}
          <div ref={courseWorkspaceRef} className="space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#9E0B1E]/10 text-[#9E0B1E] dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Select Course to View &amp; Add Modules
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Pick a university course (programme) to filter its modules and automatically link new modules under it.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter catalog by course"
                  value={selectedCourseScope}
                  onChange={(e) => handleSelectCourseScope(e.target.value)}
                  className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 min-w-[260px]"
                >
                  <option value="all">All Courses ({courses.length} modules)</option>
                  {UNIVERSITY_FACULTIES.map((fac) => (
                    <optgroup key={fac.id} label={fac.name}>
                      {fac.programmes.map((p) => {
                        const modCount = courses.filter((c) =>
                          doesModuleMatchProgramme(c.department, { ...p, faculty: fac.name }, p.name)
                        ).length;
                        return (
                          <option key={p.code} value={p.name}>
                            {p.code} — {p.name} ({modCount})
                          </option>
                        );
                      })}
                    </optgroup>
                  ))}
                </select>
                {selectedCourseScope !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCourseScope('all')}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    Show All Courses
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleAddCourse}
                className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    Add Module Under Course &amp; Semester
                  </h2>
                  {selectedCourseScope !== 'all' ? (
                    <p className="text-xs text-[#9E0B1E] dark:text-rose-400 font-medium mt-0.5">
                      Adding under: {scopedProgramme ? `${scopedProgramme.code} — ${scopedProgramme.name}` : selectedCourseScope}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Assign each module to a university course and semester so students enrolled in that course can select it.
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Module Code</label>
                    <input
                      type="text"
                      required
                      value={courseCode}
                      onChange={(e) => setCourseCode(e.target.value)}
                      placeholder="e.g., BAIT1101"
                      className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Credit Units</label>
                    <input
                      type="number"
                      min={0.5}
                      max={15}
                      step={0.5}
                      required
                      value={courseCredits}
                      onChange={(e) => setCourseCredits(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Module Title</label>
                  <input
                    type="text"
                    required
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder="e.g., Data Structures & Algorithms"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Course / Programme</label>
                    <select
                      required
                      value={courseDept}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setCourseDept(nextVal);
                        if (ALL_PROGRAMMES.some((p) => p.name === nextVal)) {
                          setSelectedCourseScope(nextVal);
                        }
                      }}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      <option value="All Programmes">All Programmes (Shared Module)</option>
                      {UNIVERSITY_FACULTIES.map((fac) => (
                        <optgroup key={fac.id} label={fac.name}>
                          <option value={fac.name}>{fac.name} (All Faculty Programmes)</option>
                          {fac.programmes.map((p) => (
                            <option key={p.code} value={p.name}>
                              {p.code} — {p.name}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Semester</label>
                    {academicSemesters.length > 0 ? (
                      <select
                        required
                        value={courseSem}
                        onChange={(e) => setCourseSem(e.target.value)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        {!academicSemesters.some((s) => s.name === courseSem) && courseSem && (
                          <option value={courseSem}>{courseSem}</option>
                        )}
                        {academicSemesters.map((sem) => {
                          const lifecycle = getSemesterLifecycle(sem);
                          return (
                            <option key={sem.id} value={sem.name}>
                              {sem.name} ({lifecycle.status})
                            </option>
                          );
                        })}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={courseSem}
                        onChange={(e) => setCourseSem(e.target.value)}
                        placeholder="e.g., Semester 1 2026"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Day</label>
                    <select
                      value={courseDay}
                      onChange={(e) => setCourseDay(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    >
                      {ALL_WEEK_DAYS.map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Time (24h)</label>
                    <input
                      type="text"
                      required
                      value={courseTime}
                      onChange={(e) => setCourseTime(e.target.value)}
                      placeholder="09:00 - 10:00"
                      className="w-full px-2.5 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Room / Mode</label>
                    <input
                      type="text"
                      required
                      value={courseRoom}
                      onChange={(e) => setCourseRoom(e.target.value)}
                      className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Online Zoom Lecture Link <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <input
                    type="url"
                    value={courseZoomUrl}
                    onChange={(e) => setCourseZoomUrl(e.target.value)}
                    placeholder="https://zoom.us/j/..."
                    className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                >
                  {savingCourse
                    ? 'Adding...'
                    : scopedProgramme
                      ? `Add Module to ${scopedProgramme.code}`
                      : 'Add Module to Course'}
                </button>
              </form>

              <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                      {scopedProgramme
                        ? `${scopedProgramme.code} Modules (${filteredCatalogCourses.length})`
                        : selectedCourseScope === 'all'
                          ? `Course Modules Catalog (${courses.length})`
                          : `${selectedCourseScope} Modules (${filteredCatalogCourses.length})`}
                    </h2>
                    {selectedCourseScope !== 'all' && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Showing modules matching {scopedProgramme?.name || selectedCourseScope}
                      </p>
                    )}
                  </div>
                </div>
                {filteredCatalogCourses.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4">
                    <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {selectedCourseScope === 'all'
                        ? 'No Course Modules Added Yet'
                        : `No Modules Found for ${scopedProgramme?.code || selectedCourseScope}`}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                      Use the form on the left to add modules directly under {scopedProgramme?.name || 'your selected course'} and semester.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-3 font-medium">Code</th>
                          <th className="py-2 pr-3 font-medium">Module &amp; Course</th>
                          <th className="py-2 pr-3 font-medium">Schedule &amp; Zoom</th>
                          <th className="py-2 pr-3 font-medium">Cr</th>
                          <th className="py-2 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredCatalogCourses.map((c) => {
                          const isEditingThis = editingCourseId === c.id;
                          return (
                            <React.Fragment key={c.id}>
                              <tr>
                                <td className="py-2.5 pr-3 font-inter text-xs font-semibold">{c.code}</td>
                                <td className="py-2.5 pr-3">
                                  <div className="text-xs font-medium text-slate-900 dark:text-white">{c.title}</div>
                                  <div className="text-[11px] text-slate-500">
                                    {c.department} · {c.semester} · {c.room}
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                  <div className="font-inter tabular-nums">
                                    {c.scheduleDay.slice(0, 3)} {c.scheduleTime}
                                  </div>
                                  {c.zoomUrl && isSafeHttpUrl(c.zoomUrl) ? (
                                    <a
                                      href={c.zoomUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-blue-700 dark:text-blue-400 hover:underline mt-0.5"
                                    >
                                      <Video className="w-3 h-3" />
                                      <span>Zoom Ready</span>
                                    </a>
                                  ) : (
                                    <div className="text-[11px] text-slate-400">No Zoom URL</div>
                                  )}
                                </td>
                                <td className="py-2.5 pr-3 font-inter tabular-nums text-xs">{c.credits}</td>
                                <td className="py-2.5 text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEditingThis) {
                                        setEditingCourseId(null);
                                      } else {
                                        setEditingCourseId(c.id);
                                        setEditCourseDay(normalizeScheduleDayName(c.scheduleDay) || c.scheduleDay || 'Monday');
                                        setEditCourseTime(c.scheduleTime || '09:00 - 10:00');
                                        setEditCourseRoom(c.room || 'Online');
                                        setEditCourseZoomUrl(c.zoomUrl || '');
                                      }
                                    }}
                                    aria-label={`Edit schedule and Zoom for ${c.code}`}
                                    className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg mr-1"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void deleteCourseUnit(c.id)}
                                    aria-label={`Delete ${c.code}`}
                                    className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                              {isEditingThis && (
                                <tr className="bg-slate-50 dark:bg-slate-950/60">
                                  <td colSpan={5} className="p-3">
                                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                                      <div className="sm:col-span-2">
                                        <label className="block text-[10px] text-slate-500 mb-0.5">Day</label>
                                        <select
                                          value={editCourseDay}
                                          onChange={(e) => setEditCourseDay(e.target.value)}
                                          className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        >
                                          {ALL_WEEK_DAYS.map((d) => (
                                            <option key={d} value={d}>{d}</option>
                                          ))}
                                        </select>
                                      </div>
                                      <div className="sm:col-span-3">
                                        <label className="block text-[10px] text-slate-500 mb-0.5">Time (e.g. 09:00 - 10:00)</label>
                                        <input
                                          type="text"
                                          value={editCourseTime}
                                          onChange={(e) => setEditCourseTime(e.target.value)}
                                          className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div className="sm:col-span-2">
                                        <label className="block text-[10px] text-slate-500 mb-0.5">Room</label>
                                        <input
                                          type="text"
                                          value={editCourseRoom}
                                          onChange={(e) => setEditCourseRoom(e.target.value)}
                                          className="w-full px-2 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div className="sm:col-span-3">
                                        <label className="block text-[10px] text-slate-500 mb-0.5">Online Zoom Link</label>
                                        <input
                                          type="url"
                                          value={editCourseZoomUrl}
                                          onChange={(e) => setEditCourseZoomUrl(e.target.value)}
                                          placeholder="https://zoom.us/j/..."
                                          className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                                        />
                                      </div>
                                      <div className="sm:col-span-2 flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          disabled={updatingCourseSchedule}
                                          onClick={() => void handleSaveCourseSchedule(c.id)}
                                          className="flex-1 py-1.5 px-2 text-xs font-semibold rounded bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50"
                                        >
                                          Save
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setEditingCourseId(null)}
                                          className="py-1.5 px-2 text-xs rounded border border-slate-300 dark:border-slate-700"
                                        >
                                          Close
                                        </button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Enroll Student & Assign Semester Course Units */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleAddRosterStudent}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Enroll Student &amp; Semester Units
                </h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add a student by registration number and assign their semester units.
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Registration Number</label>
                  <input
                    type="text"
                    required
                    value={rosterReg}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRosterReg(val);
                      const matched = findProgrammeForReg(val);
                      if (matched) setRosterDept(matched.name);
                    }}
                    placeholder="e.g. BAIT/..., BBA/..."
                    className="w-full px-3 py-2 text-sm font-inter uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 placeholder:normal-case"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Student Full Names</label>
                  <input
                    type="text"
                    required
                    value={rosterName}
                    onChange={(e) => setRosterName(e.target.value)}
                    placeholder="Full legal names"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Programme</label>
                  <select
                    required
                    value={rosterDept}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setRosterDept(nextName);
                      const prog = ALL_PROGRAMMES.find((p) => p.name === nextName);
                      if (prog) {
                        const trimmed = rosterReg.trim();
                        if (!trimmed || /^[A-Z0-9]+[\/-]?$/i.test(trimmed)) {
                          setRosterReg(`${prog.code}/`);
                        }
                      }
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {UNIVERSITY_FACULTIES.map((fac) => (
                      <optgroup key={fac.id} label={fac.name}>
                        {fac.programmes.map((p) => (
                          <option key={p.code} value={p.name}>
                            {p.code} — {p.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Initial Student Password</label>
                  <input
                    type="text"
                    required
                    minLength={6}
                    value={rosterPassword}
                    onChange={(e) => setRosterPassword(e.target.value)}
                    placeholder={DEFAULT_STUDENT_PASSWORD}
                    className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Year of Study</label>
                  <select
                    value={rosterYear}
                    onChange={(e) => setRosterYear(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((yr) => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Semester</label>
                  <input
                    type="text"
                    required
                    value={rosterSem}
                    onChange={(e) => setRosterSem(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <div className="text-xs font-medium mb-1.5">Semester Course Units for This Student</div>
                {courses.length === 0 ? (
                  <div className="text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-3">
                    Add course units above first to assign them to this student.
                  </div>
                ) : (
                  <div className="max-h-40 overflow-y-auto space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
                    {courses.map((c) => (
                      <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rosterCourseIds.includes(c.id)}
                          onChange={(e) =>
                            setRosterCourseIds((prev) =>
                              e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                            )
                          }
                          className="accent-slate-900 dark:accent-slate-100"
                        />
                        <span className="font-inter font-semibold">{c.code}</span>
                        <span className="truncate text-slate-600 dark:text-slate-400">{c.title}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={savingRoster}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-50"
              >
                {savingRoster ? 'Saving...' : 'Save Student & Semester Units'}
              </button>

              {activeStudents.length > 0 && courses.length > 0 && (
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Or Assign Units to Active Student Account
                  </div>
                  <select
                    value={selectedActiveStudentUid}
                    onChange={(e) => setSelectedActiveStudentUid(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Select signed-up student...</option>
                    {activeStudents.map((s) => (
                      <option key={s.uid} value={s.uid}>
                        {s.displayName} ({s.regNumber || 'No Reg'})
                      </option>
                    ))}
                  </select>
                  {selectedActiveStudentUid && (
                    <>
                      <div className="max-h-32 overflow-y-auto space-y-1 border border-slate-200 dark:border-slate-800 rounded-lg p-2">
                        {courses.map((c) => (
                          <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={directCourseIds.includes(c.id)}
                              onChange={(e) =>
                                setDirectCourseIds((prev) =>
                                  e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                                )
                              }
                            />
                            <span className="font-inter font-semibold">{c.code}</span>
                            <span className="truncate">{c.title}</span>
                          </label>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={handleDirectEnroll}
                        className="w-full py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        Assign Selected Units
                      </button>
                    </>
                  )}
                </div>
              )}
            </form>

            {/* Individual Enrolled Students & Their Semester Course Units */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Enrolled Students &amp; Assigned Units
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage semester units per student.{' '}
                    <button
                      type="button"
                      onClick={() => setActiveTab('students')}
                      className="font-semibold text-[#9E0B1E] dark:text-rose-400 hover:underline"
                    >
                      Bulk Import &amp; Data Link →
                    </button>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {pendingRosterCount > 0 && (
                    <button
                      type="button"
                      disabled={provisioningRoster}
                      onClick={() => void handleProvisionPendingLogins()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {provisioningRoster
                          ? 'Provisioning...'
                          : `Provision Pending Logins (${pendingRosterCount})`}
                      </span>
                    </button>
                  )}
                  <select
                    value={rosterStatusFilter}
                    onChange={(e) => setRosterStatusFilter(e.target.value as 'all' | StudentAccountStatus)}
                    aria-label="Filter roster by account status"
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="pending">Pending</option>
                    <option value="deactivated">Deactivated</option>
                  </select>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Filter by reg no or name..."
                      className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>
                </div>
              </div>

              <AbsenteeismToolbarControls
                highAbsenteeismOnly={highAbsenteeismOnly}
                onToggleHighAbsenteeismOnly={() => setHighAbsenteeismOnly((v) => !v)}
                flaggedCount={highAbsenteeismCount}
                defaultChannel={absenteeismChannel}
                onChangeDefaultChannel={setAbsenteeismChannel}
                onBulkSendFlagged={isSuperAdmin ? handleBulkAbsenteeismNotify : undefined}
                sendingBulk={sendingBulkAbsenteeism}
              />

              {studentSemesterSummaries.length === 0 ? (
                <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No matching students yet. Enroll students on the left or adjust the status/search filters.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentSemesterSummaries.map((stu) => {
                    const unitList = stu.courseIds
                      .map((id) => courses.find((c) => c.id === id))
                      .filter(Boolean);
                    const isDeactivated = stu.accountStatus === 'deactivated';
                    const isEditingCourse = editingStudentCourseKey === stu.key;
                    const stuProg = findProgrammeByNameOrCode(stu.department) || findProgrammeForReg(stu.regNumber);
                    const assignableCourses = courses.filter(
                      (c) =>
                        stu.courseIds.includes(c.id) ||
                        doesModuleMatchProgramme(c.department, stuProg, stu.department)
                    );
                    return (
                      <div key={stu.key} className="py-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <StudentAvatar
                              name={stu.fullName}
                              photoUrl={studentPhotoLookup.get(stu.uid, stu.regNumber)}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                  {stu.fullName}
                                </span>
                                <span className="text-xs font-inter text-slate-500 dark:text-slate-400">
                                  {stu.regNumber}
                                </span>
                                <StudentStatusBadge status={stu.accountStatus} />
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {stu.department} · {stu.semester}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {isSuperAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEditingCourse) {
                                      setEditingStudentCourseKey(null);
                                    } else {
                                      setEditingStudentCourseKey(stu.key);
                                      setDraftStudentCourse(stu.department);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
                                >
                                  <BookOpen className="w-3 h-3" />
                                  <span>{isEditingCourse ? 'Cancel' : 'Change Course'}</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={statusUpdatingKey === stu.key}
                                  onClick={async () => {
                                    setStatusUpdatingKey(stu.key);
                                    try {
                                      await setStudentAccountStatus({
                                        rosterId: stu.rosterId,
                                        studentUid: stu.uid,
                                        regNumber: stu.regNumber,
                                        nextStatus: isDeactivated ? 'active' : 'deactivated',
                                      });
                                    } finally {
                                      setStatusUpdatingKey(null);
                                    }
                                  }}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border font-medium transition-colors disabled:opacity-50 ${
                                    isDeactivated
                                      ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                      : 'border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                  }`}
                                >
                                  {isDeactivated ? (
                                    <>
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Reactivate</span>
                                    </>
                                  ) : (
                                    <>
                                      <ShieldBan className="w-3 h-3" />
                                      <span>Deactivate</span>
                                    </>
                                  )}
                                </button>
                              </>
                            )}
                            {stu.rosterId && (
                              <button
                                type="button"
                                onClick={() => void deleteRosterStudent(stu.rosterId!)}
                                className="text-red-600 dark:text-red-400 hover:underline px-1.5"
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditingCourse && isSuperAdmin && (
                          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                            <select
                              value={draftStudentCourse}
                              onChange={(e) => setDraftStudentCourse(e.target.value)}
                              className="flex-1 min-w-[220px] px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                            >
                              {draftStudentCourse &&
                                !ALL_PROGRAMMES.some((p) => p.name === draftStudentCourse) && (
                                  <option value={draftStudentCourse}>{draftStudentCourse}</option>
                                )}
                              {UNIVERSITY_FACULTIES.map((fac) => (
                                <optgroup key={fac.id} label={fac.name}>
                                  {fac.programmes.map((p) => (
                                    <option key={p.code} value={p.name}>
                                      {p.code} — {p.name}
                                    </option>
                                  ))}
                                </optgroup>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={savingStudentCourse || !draftStudentCourse}
                              onClick={async () => {
                                setSavingStudentCourse(true);
                                try {
                                  await adminUpdateStudentProgramme({
                                    rosterId: stu.rosterId,
                                    studentUid: stu.uid,
                                    regNumber: stu.regNumber,
                                    nextDepartment: draftStudentCourse,
                                  });
                                  setEditingStudentCourseKey(null);
                                } finally {
                                  setSavingStudentCourse(false);
                                }
                              }}
                              className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50"
                            >
                              {savingStudentCourse ? 'Saving...' : 'Save Course'}
                            </button>
                          </div>
                        )}

                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          Semester Units:{' '}
                          {unitList.length === 0 ? (
                            <span className="italic text-slate-400">No course units assigned yet</span>
                          ) : (
                            <span className="font-inter text-slate-800 dark:text-slate-200">
                              {unitList.map((u) => `${u!.code} (${u!.title})`).join(' · ')}
                            </span>
                          )}
                        </div>

                        {isSuperAdmin && (
                          <StudentAbsenteeismRowControl
                            studentUid={stu.uid}
                            studentName={stu.fullName}
                            regNumber={stu.regNumber}
                            summary={stu.absenteeism}
                            defaultChannel={absenteeismChannel}
                            lastSentChannel={sentAbsenteeismMap[stu.regNumber] || null}
                            onAlertDispatched={(reg, label) =>
                              setSentAbsenteeismMap((prev) => ({ ...prev, [reg]: label }))
                            }
                          />
                        )}

                        {stu.rosterId && assignableCourses.length > 0 && (
                          <div className="flex flex-wrap gap-3 pt-1">
                            {assignableCourses.map((c) => {
                              const checked = stu.courseIds.includes(c.id);
                              return (
                                <label key={c.id} className="inline-flex items-center gap-1 text-[11px] cursor-pointer text-slate-600 dark:text-slate-400">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => {
                                      const next = checked
                                        ? stu.courseIds.filter((id) => id !== c.id)
                                        : [...stu.courseIds, c.id];
                                      void updateRosterStudentCourses(stu.rosterId!, next);
                                    }}
                                  />
                                  <span className="font-inter">{c.code}</span>
                                </label>
                              );
                            })}
                          </div>
                        )}

                        {!stu.rosterId && stu.enrollmentRecords.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {stu.enrollmentRecords.map((er) => (
                              <button
                                key={er.id}
                                type="button"
                                onClick={() => void dropEnrollment(er.id)}
                                className="text-[11px] text-red-600 dark:text-red-400 hover:underline"
                              >
                                Drop {er.courseCode}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Faculties & Programmes Registration Code Reference (Click any course to manage modules) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  University Faculties &amp; Programme Registration Codes ({ALL_PROGRAMMES.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any programme below to filter and add modules under that course, or use its code prefix for student registration numbers (e.g., <span className="font-inter font-semibold">BAIT/...</span>, <span className="font-inter font-semibold">BBA/...</span>).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {UNIVERSITY_FACULTIES.map((fac) => (
                <div
                  key={fac.id}
                  className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="bg-[#0B1E3D] text-white px-4 py-3">
                    <div className="text-sm font-semibold leading-snug">{fac.name}</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {fac.programmes.length} programmes
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950/40 flex-1 max-h-80 overflow-y-auto">
                    {fac.programmes.map((prog) => {
                      const isScoped = selectedCourseScope.toLowerCase() === prog.name.toLowerCase();
                      const count = courses.filter((c) =>
                        doesModuleMatchProgramme(c.department, { ...prog, faculty: fac.name }, prog.name)
                      ).length;
                      return (
                        <button
                          key={prog.code}
                          type="button"
                          onClick={() => handleSelectCourseScope(prog.name, true)}
                          className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                            isScoped
                              ? 'bg-rose-50/70 dark:bg-rose-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-snug">
                            {prog.name}
                          </span>
                          <span className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] font-inter text-slate-400">
                              {count} mod
                            </span>
                            <span className="font-inter text-[11px] font-semibold text-[#9E0B1E] dark:text-rose-400">
                              {prog.code}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'assessments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Add Coursework or Exam */}
            <form
              onSubmit={handleAddAssessment}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
            >
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Add Coursework or Exam
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Deadlines sync automatically to the Built-in Calendar and notify enrolled students.
              </p>

              <div>
                <label className="block text-xs font-medium mb-1">Course Unit</label>
                <select
                  required
                  value={assCourseId}
                  onChange={(e) => setAssCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">Select course unit...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Assessment Title</label>
                <input
                  type="text"
                  required
                  value={assTitle}
                  onChange={(e) => setAssTitle(e.target.value)}
                  placeholder="e.g., Midterm Examination / Lab 1"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Type</label>
                  <select
                    value={assType}
                    onChange={(e) => {
                      const nextType = e.target.value as AssessmentType;
                      setAssType(nextType);
                      setAssMinTuition(
                        nextType === 'exam'
                          ? institution.examMinTuitionPercent ?? 80
                          : institution.courseworkMinTuitionPercent ?? 50
                      );
                    }}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="coursework">Coursework</option>
                    <option value="exam">Exam</option>
                    <option value="quiz">Quiz</option>
                    <option value="project">Project</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Due / Exam Date</label>
                  <input
                    type="date"
                    required
                    value={assDueDate}
                    onChange={(e) => setAssDueDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium mb-1">Max Score</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    required
                    value={assMaxScore}
                    onChange={(e) => setAssMaxScore(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Weight (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={assWeight}
                    onChange={(e) => setAssWeight(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Min Tuition (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={assMinTuition}
                    onChange={(e) => setAssMinTuition(Number(e.target.value))}
                    className="w-full px-2.5 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              {/* Lecturer Answer Sheet Controls */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Answer Sheet Permissions
                </div>
                <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      Allow Answer Sheet Download
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Students can download the branded PDF answer sheet.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={assAllowDownload}
                    onChange={(e) => setAssAllowDownload(e.target.checked)}
                    className="w-4 h-4 accent-slate-900 dark:accent-slate-100"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                      Allow Copy &amp; Paste
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Enable or block clipboard copy, cut, and paste inside the answer sheet.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={assAllowCopyPaste}
                    onChange={(e) => setAssAllowCopyPaste(e.target.checked)}
                    className="w-4 h-4 accent-slate-900 dark:accent-slate-100"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Questions / Answer Sheet Instructions</label>
                <textarea
                  rows={3}
                  value={assDesc}
                  onChange={(e) => setAssDesc(e.target.value)}
                  placeholder="Enter assessment questions, rubric notes, or instructions..."
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                disabled={savingAss || courses.length === 0}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
              >
                {savingAss ? 'Publishing...' : 'Publish Assessment'}
              </button>
            </form>

            {/* Grade & Real-Time Participation Entry */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Grade Assessments &amp; Track Student Participation
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={gradeCourseId}
                  onChange={(e) => {
                    setGradeCourseId(e.target.value);
                    setGradeAssessmentId('');
                  }}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">1. Choose Course Unit...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                  ))}
                </select>
                <select
                  value={gradeAssessmentId}
                  onChange={(e) => setGradeAssessmentId(e.target.value)}
                  disabled={!gradeCourseId}
                  className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50"
                >
                  <option value="">2. Choose Coursework / Exam...</option>
                  {assessments
                    .filter((a) => a.courseId === gradeCourseId)
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title} ({a.type}, Max {a.maxScore})
                      </option>
                    ))}
                </select>
              </div>

              {!selectedGradeCourse || !selectedGradeAssessment ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Select a course unit and assessment above to enter grades and participation scores.
                  </p>
                </div>
              ) : gradeEnrolledStudents.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No active students are enrolled in {selectedGradeCourse.code} yet.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {gradeEnrolledStudents.map((enr) => {
                    const existing = grades.find(
                      (g) => g.assessmentId === selectedGradeAssessment.id && g.studentUid === enr.studentUid
                    );
                    const draft = gradeDrafts[enr.studentUid] || {
                      score: existing?.score ?? 0,
                      participation: existing?.participationScore ?? 100,
                      remarks: existing?.remarks ?? '',
                    };
                    return (
                      <div key={enr.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <StudentAvatar
                            name={enr.studentName}
                            photoUrl={studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber)}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {enr.studentName}
                            </div>
                            <div className="text-xs font-inter text-slate-500">{enr.studentRegNumber}</div>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-500">Score /{selectedGradeAssessment.maxScore}</label>
                            <input
                              type="number"
                              min={0}
                              max={selectedGradeAssessment.maxScore}
                              value={draft.score}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [enr.studentUid]: { ...draft, score: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500">Partic. %</label>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={draft.participation}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [enr.studentUid]: { ...draft, participation: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-500">Remarks</label>
                            <input
                              type="text"
                              value={draft.remarks}
                              onChange={(e) =>
                                setGradeDrafts((prev) => ({
                                  ...prev,
                                  [enr.studentUid]: { ...draft, remarks: e.target.value },
                                }))
                              }
                              placeholder="Note..."
                              className="w-28 px-2 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void upsertGradeRecord({
                                studentUid: enr.studentUid,
                                studentRegNumber: enr.studentRegNumber,
                                studentName: enr.studentName,
                                course: selectedGradeCourse,
                                assessment: selectedGradeAssessment,
                                score: draft.score,
                                participationScore: draft.participation,
                                remarks: draft.remarks,
                              })
                            }
                            className="mt-3.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Published Assessments Policies & Submitted Answer Sheets */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Published Coursework, Exams, Answer Sheet Policies &amp; Submissions
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust tuition approval thresholds, toggle answer sheet downloads or copy-paste access, and inspect student submissions.
              </p>
            </div>

            {assessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No coursework or examinations published yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {assessments.map((a) => {
                  const defaultMin =
                    a.type === 'exam'
                      ? institution.examMinTuitionPercent ?? 80
                      : institution.courseworkMinTuitionPercent ?? 50;
                  const minTuition = a.minTuitionPercent ?? defaultMin;
                  const allowDownload = a.allowAnswerSheetDownload !== false;
                  const allowCopy = a.allowCopyPaste === true;
                  const subs = assessmentSubmissions.filter((s) => s.assessmentId === a.id);
                  const isExpanded = expandedAssessmentId === a.id;

                  return (
                    <div key={a.id} className="py-4 space-y-3">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                            {a.courseCode} · {a.type.toUpperCase()} · Due {a.dueDate} · {subs.length} Submission(s)
                          </div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">{a.title}</div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <label className="inline-flex items-center gap-1.5">
                            <span className="text-slate-500 dark:text-slate-400">Min Tuition %:</span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={minTuition}
                              onChange={(e) =>
                                void updateAssessmentControls(a.id, {
                                  minTuitionPercent: Number(e.target.value),
                                  allowAnswerSheetDownload: allowDownload,
                                  allowCopyPaste: allowCopy,
                                })
                              }
                              className="w-16 px-2 py-1 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                            />
                          </label>

                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allowDownload}
                              onChange={(e) =>
                                void updateAssessmentControls(a.id, {
                                  minTuitionPercent: minTuition,
                                  allowAnswerSheetDownload: e.target.checked,
                                  allowCopyPaste: allowCopy,
                                })
                              }
                            />
                            <span>Downloadable</span>
                          </label>

                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={allowCopy}
                              onChange={(e) =>
                                void updateAssessmentControls(a.id, {
                                  minTuitionPercent: minTuition,
                                  allowAnswerSheetDownload: allowDownload,
                                  allowCopyPaste: e.target.checked,
                                })
                              }
                            />
                            <span>Copy/Paste Allowed</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => setExpandedAssessmentId(isExpanded ? null : a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{isExpanded ? 'Hide Submissions' : `Submissions (${subs.length})`}</span>
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                          {subs.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              No student answer sheets submitted for this assessment yet.
                            </p>
                          ) : (
                            subs.map((sub) => (
                              <div
                                key={sub.id}
                                className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {sub.studentName} ({sub.studentRegNumber})
                                  </span>
                                  <span className="font-inter text-slate-500 dark:text-slate-400">
                                    {sub.yearOfStudy} · {sub.semester} · {formatSafeDate(sub.updatedAt) || 'Submitted'}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                                  {sub.answerText}
                                </p>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="space-y-6">
          {/* Weekly Lecture Attendance Tracker (Zoom & Classroom Check-Ins) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  This Week&apos;s Lecture Attendance Tracker
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live Zoom check-ins from enrolled students appear here automatically alongside lecturer rolls for the week ({currentWeekDays[0]?.isoDate} to {currentWeekDays[6]?.isoDate}).
                </p>
              </div>
              <span className="text-xs font-inter tabular-nums text-slate-500 dark:text-slate-400">
                {currentWeekSessionAudit.length} Scheduled Module(s)
              </span>
            </div>

            {currentWeekSessionAudit.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                Add course modules with a scheduled weekday to inspect weekly student lecture attendance.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {currentWeekSessionAudit.map(({ course, dayInfo, win, weekNumber, enrolled, byStudentUid, attendedCount }) => {
                  const statusLabel =
                    win.state === 'live'
                      ? 'Open Now'
                      : win.state === 'expired'
                        ? 'Completed'
                        : 'Scheduled';
                  return (
                    <div key={course.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                            {dayInfo.dayName} {dayInfo.isoDate} · {course.scheduleTime} · Week {weekNumber} ·{' '}
                            <span
                              className={
                                win.state === 'live'
                                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                  : win.state === 'expired'
                                    ? 'text-slate-600 dark:text-slate-300 font-semibold'
                                    : 'text-blue-700 dark:text-blue-400 font-semibold'
                              }
                            >
                              {statusLabel}
                            </span>
                          </div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                            {course.code} — {course.title}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-inter tabular-nums text-slate-700 dark:text-slate-300">
                            {attendedCount}/{enrolled.length} Attended
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setAttCourseId(course.id);
                              setAttDate(dayInfo.isoDate);
                              setAttWeek(weekNumber);
                            }}
                            className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            Manage Session Roll
                          </button>
                        </div>
                      </div>

                      {enrolled.length === 0 ? (
                        <div className="text-xs text-slate-400">No enrolled students yet.</div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                          {enrolled.map((enr) => {
                            const rec = byStudentUid.get(enr.studentUid);
                            const isAttended = rec && rec.status !== 'absent';
                            return (
                              <div
                                key={enr.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <StudentAvatar
                                    name={enr.studentName}
                                    photoUrl={studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber)}
                                    size="xs"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-medium text-slate-900 dark:text-white truncate">
                                      {enr.studentName}
                                    </div>
                                    <div className="font-inter text-[11px] text-slate-500">
                                      {enr.studentRegNumber}
                                    </div>
                                  </div>
                                </div>
                                <span
                                  className={`font-semibold shrink-0 ${
                                    isAttended
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : rec?.status === 'absent'
                                        ? 'text-red-600 dark:text-red-400'
                                        : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {rec
                                    ? rec.checkInMethod === 'zoom_live' && rec.status === 'present'
                                      ? 'Attended (Zoom)'
                                      : rec.status.charAt(0).toUpperCase() + rec.status.slice(1)
                                    : win.state === 'expired'
                                      ? 'Did Not Attend'
                                      : 'Pending'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <AttendanceHeatMap
              records={attendance}
              activeSemester={activeSemesterInfo.activeSemester}
              courses={courses}
              mode="faculty"
              title="Semester Attendance Heat Map"
            />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Session Attendance &amp; Absence Automation
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Live Zoom check-ins populate automatically. Marking a student Absent triggers a real-time push notification and generates an automated missed-class email summary.
                </p>
              </div>
              <button
                type="button"
                disabled={savingAttendance || !selectedAttCourse || attEnrolledStudents.length === 0}
                onClick={handleSaveAttendance}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 disabled:opacity-50 self-start sm:self-auto"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{savingAttendance ? 'Recording...' : 'Save Session Attendance'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Course Unit</label>
                <select
                  value={attCourseId}
                  onChange={(e) => setAttCourseId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">Select course unit...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.code} — {c.title}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Session Date</label>
                <input
                  type="date"
                  value={attDate}
                  onChange={(e) => setAttDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Semester Week #</label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={attWeek}
                  onChange={(e) => setAttWeek(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>

            {!selectedAttCourse ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Select a course unit above to take session attendance and participation points.
                </p>
              </div>
            ) : attEnrolledStudents.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No active students enrolled in {selectedAttCourse.code} yet.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {attEnrolledStudents.map((enr) => {
                  const savedRecord = attendance.find(
                    (a) =>
                      a.courseId === selectedAttCourse.id &&
                      a.sessionDate === attDate &&
                      a.studentUid === enr.studentUid
                  );
                  const draft = attDrafts[enr.studentUid] || {
                    status: (savedRecord?.status ?? 'present') as AttendanceStatus,
                    participation: savedRecord?.participationPoints ?? 100,
                    notes: savedRecord?.notes ?? '',
                  };
                  return (
                    <div key={enr.id} className="py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudentAvatar
                          name={enr.studentName}
                          photoUrl={studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber)}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">{enr.studentName}</span>
                            {savedRecord?.checkInMethod === 'zoom_live' && (
                              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                                · Checked in via Zoom
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-inter text-slate-500">{enr.studentRegNumber}</div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                          {(['present', 'late', 'absent', 'excused'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                setAttDrafts((prev) => ({
                                  ...prev,
                                  [enr.studentUid]: {
                                    ...draft,
                                    status: st,
                                    participation: st === 'absent' ? 0 : draft.participation || 100,
                                  },
                                }))
                              }
                              className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                                draft.status === st
                                  ? st === 'absent'
                                    ? 'bg-red-600 text-white'
                                    : st === 'late'
                                      ? 'bg-amber-500 text-white'
                                      : 'bg-emerald-600 text-white'
                                  : 'text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-slate-500">Partic.</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draft.participation}
                            onChange={(e) =>
                              setAttDrafts((prev) => ({
                                ...prev,
                                [enr.studentUid]: { ...draft, participation: Number(e.target.value) },
                              }))
                            }
                            className="w-16 px-2 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        </div>

                        <input
                          type="text"
                          value={draft.notes}
                          onChange={(e) =>
                            setAttDrafts((prev) => ({
                              ...prev,
                              [enr.studentUid]: { ...draft, notes: e.target.value },
                            }))
                          }
                          placeholder="Session note..."
                          className="w-40 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'materials' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <LecturerResourceDropzone
            courses={courses}
            courseId={matCourseId}
            onChangeCourseId={setMatCourseId}
            title={matTitle}
            onChangeTitle={setMatTitle}
            category={matCategory}
            onChangeCategory={setMatCategory}
            fileName={matFileName}
            onChangeFileName={setMatFileName}
            resourceUrl={matUrl}
            onChangeResourceUrl={setMatUrl}
            description={matDesc}
            onChangeDescription={setMatDesc}
            onPublishMaterial={publishCourseMaterial}
            onResetForm={() => {
              setMatTitle('');
              setMatDesc('');
              setMatUrl('');
              setMatFileName('');
            }}
          />

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Published Course Materials ({materials.length})
            </h2>
            {materials.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No materials published yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {materials.map((m) => {
                  const hasDataFile = isSafeDownloadUrl(m.fileDataUrl);
                  const hasHttpUrl = Boolean(m.resourceUrl && isSafeHttpUrl(m.resourceUrl));
                  const sizeLabel = formatFileSizeBytes(m.fileSizeBytes);
                  const downloadName =
                    m.fileName?.trim() || `${m.courseCode}_${m.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}`;
                  return (
                    <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                          {m.courseCode} · {m.category.replace('_', ' ')}
                          {m.fileName ? ` · ${m.fileName}` : ''}
                          {sizeLabel ? ` · ${sizeLabel}` : ''}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</div>
                        {m.description && <div className="text-xs text-slate-500 mt-0.5">{m.description}</div>}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        {hasDataFile && (
                          <a
                            href={m.fileDataUrl}
                            download={downloadName}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-[#9E0B1E] dark:hover:text-rose-300"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download</span>
                          </a>
                        )}
                        {hasHttpUrl && (
                          <a
                            href={m.resourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'calendar' && <AcademicCalendar canCreateEvent={true} />}

      {activeTab === 'messages' && <MessagingPortal />}

      {activeTab === 'tuition' && isSuperAdmin && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Student Tuition Accounts &amp; Assessment Clearance Overrides
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage semester tuition fees, review student payment percentages, or grant administrative approval overrides for coursework and examinations.
                </p>
              </div>
              <div className="text-xs font-inter tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                Showing {filteredTuitionStudents.length} of {activeStudents.length} students
              </div>
            </div>

            {activeStudents.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={tuitionSearch}
                    onChange={(e) => setTuitionSearch(e.target.value)}
                    placeholder="Search student by name, reg no, programme, or semester..."
                    aria-label="Search student tuition accounts"
                    className="w-full pl-9 pr-16 py-2 text-xs sm:text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  />
                  {tuitionSearch && (
                    <button
                      type="button"
                      onClick={() => setTuitionSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs self-start sm:self-auto">
                  {(
                    [
                      { id: 'all', label: 'All Students' },
                      { id: 'cleared', label: 'Cleared / Override' },
                      { id: 'balance_due', label: 'Balance Due' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTuitionStatusFilter(tab.id)}
                      className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                        tuitionStatusFilter === tab.id
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {activeStudents.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No active student accounts have signed in yet.
              </p>
            ) : filteredTuitionStudents.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No student tuition accounts match &ldquo;{tuitionSearch || tuitionStatusFilter}&rdquo;.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTuitionSearch('');
                    setTuitionStatusFilter('all');
                  }}
                  className="text-xs font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline"
                >
                  Reset search &amp; filters
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredTuitionStudents.map((stu) => {
                  const acct = tuitionAccounts.find((t) => t.studentUid === stu.uid);
                  const baseTotal = acct?.totalTuitionFee ?? institution.defaultSemesterTuition ?? 0;
                  const basePaid = acct?.amountPaid ?? 0;
                  const draft = tuitionDrafts[stu.uid] || {
                    totalTuitionFee: baseTotal > 0 ? String(baseTotal) : '',
                    amountPaid: basePaid > 0 ? String(basePaid) : '',
                    manualApprovalOverride: acct?.manualApprovalOverride ?? false,
                  };
                  const totalNum = Number(draft.totalTuitionFee || 0);
                  const paidNum = Number(draft.amountPaid || 0);
                  const pct =
                    totalNum > 0
                      ? Math.min(100, Math.round((paidNum / totalNum) * 100))
                      : paidNum > 0
                        ? 100
                        : 0;

                  return (
                    <div key={stu.uid} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <StudentAvatar name={stu.displayName} photoUrl={stu.photoUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {stu.displayName}
                          </div>
                          <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                            {stu.regNumber || stu.uid.slice(0, 10)} · {stu.yearOfStudy || 'Year 1'} · {stu.semester || institution.academicTerm}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <div>
                          <label className="block text-[10px] text-slate-500">Total Tuition</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0"
                            value={draft.totalTuitionFee}
                            onChange={(e) =>
                              setTuitionDrafts((prev) => ({
                                ...prev,
                                [stu.uid]: { ...draft, totalTuitionFee: sanitizeMoneyInput(e.target.value) },
                              }))
                            }
                            className="w-28 px-2.5 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500">Amount Paid</label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0"
                            value={draft.amountPaid}
                            onChange={(e) =>
                              setTuitionDrafts((prev) => ({
                                ...prev,
                                [stu.uid]: { ...draft, amountPaid: sanitizeMoneyInput(e.target.value) },
                              }))
                            }
                            className="w-28 px-2.5 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        </div>
                        <div className="text-xs font-inter tabular-nums pt-3 w-14 text-right">
                          {pct}%
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-xs pt-3 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.manualApprovalOverride}
                            onChange={(e) =>
                              setTuitionDrafts((prev) => ({
                                ...prev,
                                [stu.uid]: { ...draft, manualApprovalOverride: e.target.checked },
                              }))
                            }
                          />
                          <span>Override Approval</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            void adminUpdateTuitionAccount({
                              studentUid: stu.uid,
                              studentRegNumber: stu.regNumber || stu.uid.slice(0, 10),
                              studentName: stu.displayName,
                              semester: stu.semester || institution.academicTerm,
                              totalTuitionFee: Number(draft.totalTuitionFee || 0),
                              amountPaid: Number(draft.amountPaid || 0),
                              manualApprovalOverride: draft.manualApprovalOverride,
                            })
                          }
                          className="mt-3 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Recent University Tuition Payments ({filteredTuitionPayments.length})
            </h3>
            {filteredTuitionPayments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                {tuitionSearch
                  ? `No tuition payments matching "${tuitionSearch}".`
                  : 'No student tuition payments recorded yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2 pr-4 font-medium">Student</th>
                      <th className="py-2 pr-4 font-medium">Reg No</th>
                      <th className="py-2 pr-4 font-medium">Method</th>
                      <th className="py-2 pr-4 font-medium">Reference</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTuitionPayments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-4 text-xs font-medium text-slate-900 dark:text-white">{p.studentName}</td>
                        <td className="py-2.5 pr-4 text-xs font-inter text-slate-500">{p.studentRegNumber}</td>
                        <td className="py-2.5 pr-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                          {p.paymentMethod.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 pr-4 text-xs font-inter">{p.referenceCode}</td>
                        <td className="py-2.5 text-right text-xs font-inter tabular-nums font-semibold">
                          {p.amountPaid.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'institution' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
              University Identity &amp; Home Screen Header
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
              Customize your university logo, institution name, and active academic term. Changes sync immediately across all connected devices.
            </p>
            <InstitutionBrandEditor />
          </div>

          {isSuperAdmin && (
            <div className="space-y-6">
              {/* Firebase Email/Password Authentication Readiness Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400" />
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                        Email/Password Authentication Readiness
                      </h3>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Required for Student Registration Number (<span className="font-inter">{DEFAULT_STUDENT_PASSWORD}</span>) and Staff email+password sign-ins on project{' '}
                      <span className="font-inter font-semibold text-slate-700 dark:text-slate-200">{FIREBASE_PROJECT_ID}</span>.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {providerStatus === 'enabled' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Active · Password Login Ready</span>
                      </span>
                    )}
                    {providerStatus === 'disabled' && (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-4 h-4" />
                        <span>Disabled in Firebase Console</span>
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={providerStatus === 'checking'}
                      onClick={() => void handleCheckProviderReadiness()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${providerStatus === 'checking' ? 'animate-spin' : ''}`} />
                      <span>{providerStatus === 'checking' ? 'Checking...' : 'Test Email/Password Status'}</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs text-slate-600 dark:text-slate-300">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">1. Open Sign-in Providers</div>
                    <p>Launch Firebase Console for this project and open Authentication → Sign-in method.</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">2. Enable Email/Password</div>
                    <p>Click Add new provider (or Email/Password), toggle Enable ON, and click Save.</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">3. Verify &amp; Sync Pending</div>
                    <p>Test status above, then provision any pending student accounts in Course Units &amp; Roster.</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <a
                    href={FIREBASE_CONSOLE_AUTH_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors"
                  >
                    <span>Open Firebase Console Providers</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  {pendingRosterCount > 0 && (
                    <button
                      type="button"
                      disabled={provisioningRoster}
                      onClick={() => void handleProvisionPendingLogins()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 disabled:opacity-50 transition-colors"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>
                        {provisioningRoster
                          ? 'Provisioning...'
                          : `Provision ${pendingRosterCount} Pending Student Login(s)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Private Admin & Faculty Login Link Card */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400" />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Private Admin &amp; Faculty Sign-In Link
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  The Admin &amp; Faculty login portal is hidden from the public Student screen. Bookmark or share this private link with authorized administrators and lecturers (or press <span className="font-inter font-semibold">Ctrl+Shift+A</span> on the sign-in screen). Administrators may also sign in directly using Google SSO.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
                  <input
                    type="text"
                    readOnly
                    value={privateStaffPortalUrl}
                    className="flex-1 px-3.5 py-2 text-xs font-inter rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleCopyStaffUrl}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white whitespace-nowrap transition-colors"
                  >
                    {copiedStaffLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedStaffLink ? 'Copied!' : 'Copy Admin Link'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('admin_access')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 whitespace-nowrap transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Open Administrators &amp; Faculty Page</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'admin_access' && isSuperAdmin && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                University Administration &amp; Access Control · {institution.academicTerm}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                Administrators &amp; Faculty Directory
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Provision administrator and lecturer portal credentials, manage roles, and review authorized university staff.
              </p>
            </div>
            <div className="text-xs font-inter tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
              {staffRegistry.filter((s) => s.assignedRole === 'admin').length} Admin(s) ·{' '}
              {staffRegistry.filter((s) => s.assignedRole === 'faculty').length} Lecturer(s)
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleAuthorizeStaff}
              className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Add Administrator or Lecturer
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Grant admin or faculty portal privileges and create their initial sign-in credentials.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Portal Role</label>
                <select
                  value={newStaffRole}
                  onChange={(e) => setNewStaffRole(e.target.value as 'admin' | 'faculty')}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="admin">University Administrator (Full Admin Access)</option>
                  <option value="faculty">Lecturer / Teaching Staff (Courses &amp; Grades)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="e.g., Sarah Namukasa"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Department / Office</label>
                <input
                  type="text"
                  required
                  value={newStaffDept}
                  onChange={(e) => setNewStaffDept(e.target.value)}
                  placeholder="University Administration"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={newStaffEmail}
                  onChange={(e) => setNewStaffEmail(e.target.value)}
                  placeholder="admin@slau.ac.ug"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Initial Password (Optional for Google SSO)</label>
                <input
                  type="text"
                  value={newStaffPassword}
                  onChange={(e) => setNewStaffPassword(e.target.value)}
                  placeholder={DEFAULT_STUDENT_PASSWORD}
                  className="w-full px-3.5 py-2.5 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                disabled={savingAuthEmail}
                className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
              >
                {savingAuthEmail
                  ? 'Saving...'
                  : newStaffRole === 'admin'
                    ? 'Add Administrator'
                    : 'Add Faculty Lecturer'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Authorized Administrators &amp; Faculty ({staffRegistry.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Added staff sign in privately via <span className="font-inter">/#admin</span> or via Google SSO.
                </p>
              </div>

              {staffRegistry.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No additional administrators or lecturers added yet. Use the form on the left to add them.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {staffRegistry.map((staff) => (
                    <div key={staff.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {staff.fullName || staff.email}
                          </span>
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              staff.assignedRole === 'admin'
                                ? 'bg-rose-100 text-[#9E0B1E] dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {staff.assignedRole === 'admin' ? 'Admin' : 'Faculty'}
                          </span>
                        </div>
                        <div className="text-xs font-inter text-slate-500 dark:text-slate-400 truncate">
                          {staff.email}{staff.department ? ` · ${staff.department}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeStaffAuthorization(staff.id)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-600 dark:text-red-400 hover:underline"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PortalShell>
  );
}
