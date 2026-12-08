import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  LayoutDashboard,
  Lock,
  MailWarning,
  MessageSquare,
  Plus,
  Search,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  ALL_WEEK_DAYS,
  doesModuleMatchProgramme,
  findProgrammeByNameOrCode,
  findProgrammeForReg,
  formatDateToIsoLocal,
  formatFileSizeBytes,
  getAssessmentApprovalStatus,
  getLectureSessionWindowStatus,
  getSemesterLifecycle,
  getWeekDates,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  normalizeScheduleDayName,
  resolveAcademicWeekNumber,
  type AcademicSemester,
  type Assessment,
  type AttendanceRecord,
  type CourseUnit,
  type Enrollment,
  type LectureRealTimeStatus,
  type LectureWindowStatus,
  type SemesterLifecycleStatus,
  type WeekDayInfo,
} from '../types/academic';
import { exportStudentAcademicPdf } from '../utils/pdfExport';
import { AcademicCalendar } from './AcademicCalendar';
import { AnswerSheetModal } from './AnswerSheetModal';
import { AttendanceHeatMap } from './AttendanceHeatMap';
import { AttendanceSummary } from './AttendanceSummary';
import { CourseResourceLibrary } from './CourseResourceLibrary';
import { GradeAnalytics } from './GradeAnalytics';
import { type CourseInquiryPrefill, MessagingPortal } from './MessagingPortal';
import { PortalShell, type NavItem } from './PortalShell';
import { StudentPhotoControl } from './StudentAvatar';
import { StudentModuleCard } from './StudentModuleCard';
import { StudentPaymentPortal } from './StudentPaymentPortal';
import { StudyGroups } from './StudyGroups';
import { UniversityAcademicCalendar } from './UniversityAcademicCalendar';
import { UpcomingDeadlines } from './UpcomingDeadlines';
import { type CurrentWeekAttendanceSummary, WeeklyAttendanceChart } from './WeeklyAttendanceChart';

const DAYS_ORDER = [...ALL_WEEK_DAYS];

interface WeeklyLectureItem {
  enrollment: Enrollment;
  course: CourseUnit | null;
  dayInfo: WeekDayInfo;
  scheduleDay: string;
  scheduleTime: string;
  room: string;
  zoomUrl: string;
  lecturerUid: string;
  lecturerName: string;
  weekNumber: number;
  windowStatus: LectureWindowStatus;
  attendanceRecord: AttendanceRecord | null;
  attended: boolean;
}

export function StudentDashboard() {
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
    studyGroups,
    events,
    messages,
    missedClassSummaries,
    tuitionAccounts,
    assessmentSubmissions,
    notificationsLoaded,
    enrollSelfInCourse,
    enrollSelfInCourses,
    dropEnrollment,
    recordStudentZoomAttendance,
    updateOwnProfilePhoto,
    dispatchAutoWeeklyAttendanceAlert,
    pushToast,
  } = useAcademic();

  const [activeTab, setActiveTab] = useState(() => {
    try {
      const pending = sessionStorage.getItem('univ_post_login_tab');
      if (pending) {
        sessionStorage.removeItem('univ_post_login_tab');
        return pending;
      }
    } catch {
      // Ignore storage access restrictions
    }
    return 'overview';
  });
  const [materialSearch, setMaterialSearch] = useState('');
  const [materialCourseFilter, setMaterialCourseFilter] = useState('all');
  const [openedAssessment, setOpenedAssessment] = useState<Assessment | null>(null);
  const [pendingCourseInquiry, setPendingCourseInquiry] = useState<CourseInquiryPrefill | null>(null);

  const selectedCourseName = useMemo(() => {
    const dept = (profile?.department || '').trim();
    if (dept && dept.toLowerCase() !== 'undergraduate studies') {
      const matched = findProgrammeByNameOrCode(dept);
      return matched ? matched.name : dept;
    }
    const byReg = findProgrammeForReg(profile?.regNumber || '');
    if (byReg) return byReg.name;
    return dept || 'Assigned Course Pending';
  }, [profile?.department, profile?.regNumber]);

  const [selectedModuleIds, setSelectedModuleIds] = useState<Set<string>>(() => new Set());
  const [registeringBatch, setRegisteringBatch] = useState(false);
  const [collapsedSemesters, setCollapsedSemesters] = useState<Set<string>>(() => new Set());
  const [enrolledSemesterFilter, setEnrolledSemesterFilter] = useState<'active' | 'all'>('all');

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const currentWeekDays = useMemo(() => getWeekDates(now), [now.getFullYear(), now.getMonth(), now.getDate()]);
  const todayIso = useMemo(() => formatDateToIsoLocal(now), [now.getFullYear(), now.getMonth(), now.getDate()]);
  const todayDayName = useMemo(() => {
    const matched = currentWeekDays.find((d) => d.isoDate === todayIso);
    return matched ? matched.dayName : 'Monday';
  }, [currentWeekDays, todayIso]);

  const [selectedLectureDay, setSelectedLectureDay] = useState<string>('all');
  const [lectureGateFeedback, setLectureGateFeedback] = useState<{
    courseCode: string;
    tone: 'locked' | 'expired' | 'info' | 'success';
    message: string;
  } | null>(null);

  const selectedProgramme = useMemo(
    () => findProgrammeByNameOrCode(selectedCourseName) || findProgrammeForReg(profile?.regNumber || ''),
    [selectedCourseName, profile?.regNumber]
  );

  const handleRequestCourseChange = () => {
    const courseLabel = selectedProgramme
      ? `${selectedProgramme.code} — ${selectedProgramme.name}`
      : selectedCourseName;
    setPendingCourseInquiry({
      nonce: Date.now(),
      subject: `Course / Programme Change Inquiry (${profile?.regNumber || profile?.displayName || 'Student'})`,
      body: `Hello Administration,\n\nMy portal is currently assigned to ${courseLabel} (${profile?.regNumber || 'No Reg'}). I would like to inquire about updating my assigned course/programme to: `,
    });
    setActiveTab('messages');
  };

  const studentTuitionAccount = useMemo(
    () => tuitionAccounts.find((t) => t.studentUid === currentUser?.uid) || null,
    [tuitionAccounts, currentUser?.uid]
  );

  const activeEnrollments = useMemo(
    () => enrollments.filter((e) => e.status === 'enrolled'),
    [enrollments]
  );

  const enrolledCourseIds = useMemo(
    () => new Set(activeEnrollments.map((e) => e.courseId)),
    [activeEnrollments]
  );

  const semesterStatusMap = useMemo(() => {
    const map = new Map<string, { sem: AcademicSemester | null; status: SemesterLifecycleStatus; label: string }>();
    for (const sem of academicSemesters) {
      const lifecycle = getSemesterLifecycle(sem);
      map.set(sem.name.trim().toLowerCase(), { sem, ...lifecycle });
    }
    return map;
  }, [academicSemesters]);

  const currentSemesterEnrollments = useMemo(() => {
    const activeLower = activeSemesterInfo.activeName.trim().toLowerCase();
    const filtered = activeEnrollments.filter((e) => e.semester.trim().toLowerCase() === activeLower);
    return filtered;
  }, [activeEnrollments, activeSemesterInfo.activeName]);

  const displayedEnrollments = useMemo(() => {
    if (enrolledSemesterFilter === 'active') {
      return currentSemesterEnrollments;
    }
    return activeEnrollments;
  }, [enrolledSemesterFilter, currentSemesterEnrollments, activeEnrollments]);

  const currentSemesterCredits = useMemo(
    () => currentSemesterEnrollments.reduce((sum, e) => sum + (e.credits || 0), 0),
    [currentSemesterEnrollments]
  );

  const totalCredits = useMemo(
    () => activeEnrollments.reduce((sum, e) => sum + (e.credits || 0), 0),
    [activeEnrollments]
  );

  const courseMatchedModules = useMemo(
    () => courses.filter((c) => doesModuleMatchProgramme(c.department, selectedProgramme, selectedCourseName)),
    [courses, selectedProgramme, selectedCourseName]
  );

  const semesterGroups = useMemo(() => {
    interface GroupItem {
      key: string;
      name: string;
      semRecord: AcademicSemester | null;
      status: SemesterLifecycleStatus;
      statusLabel: string;
      modules: CourseUnit[];
    }
    const groupsMap = new Map<string, GroupItem>();

    const ensureGroup = (rawName: string, semRecord: AcademicSemester | null = null) => {
      const cleanName = rawName.trim() || activeSemesterInfo.activeName;
      const key = cleanName.toLowerCase();
      if (!groupsMap.has(key)) {
        const mapped = semRecord || semesterStatusMap.get(key)?.sem || null;
        const lifecycle = mapped
          ? getSemesterLifecycle(mapped)
          : { status: 'unscheduled' as SemesterLifecycleStatus, label: 'Open' };
        groupsMap.set(key, {
          key,
          name: mapped?.name || cleanName,
          semRecord: mapped,
          status: lifecycle.status,
          statusLabel: lifecycle.label,
          modules: [],
        });
      }
      return groupsMap.get(key)!;
    };

    for (const sem of academicSemesters) {
      ensureGroup(sem.name, sem);
    }

    for (const mod of courseMatchedModules) {
      const grp = ensureGroup(mod.semester);
      grp.modules.push(mod);
    }

    // Preserve previous closed semesters if the student has registered enrollments in them even if course filter changed
    for (const enr of activeEnrollments) {
      const matchedCourse = courses.find((c) => c.id === enr.courseId);
      const grp = ensureGroup(enr.semester);
      if (matchedCourse) {
        if (!grp.modules.some((m) => m.id === matchedCourse.id) && doesModuleMatchProgramme(matchedCourse.department, selectedProgramme, selectedCourseName)) {
          grp.modules.push(matchedCourse);
        }
      }
    }

    if (groupsMap.size === 0) {
      ensureGroup(activeSemesterInfo.activeName);
    }

    const orderPriority: Record<SemesterLifecycleStatus, number> = {
      open: 0,
      unscheduled: 1,
      upcoming: 2,
      closed: 3,
    };

    const list = Array.from(groupsMap.values());
    list.sort((a, b) => {
      const prioDiff = orderPriority[a.status] - orderPriority[b.status];
      if (prioDiff !== 0) return prioDiff;
      if (a.status === 'closed' && b.status === 'closed' && a.semRecord && b.semRecord) {
        return b.semRecord.endDate.localeCompare(a.semRecord.endDate);
      }
      if (a.semRecord && b.semRecord) {
        return a.semRecord.startDate.localeCompare(b.semRecord.startDate);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [academicSemesters, activeEnrollments, activeSemesterInfo.activeName, courseMatchedModules, courses, selectedCourseName, selectedProgramme, semesterStatusMap]);

  const toggleModuleSelection = (moduleId: string) => {
    setSelectedModuleIds((prev) => {
      const next = new Set(prev);
      if (next.has(moduleId)) next.delete(moduleId);
      else next.add(moduleId);
      return next;
    });
  };

  const toggleSemesterCollapse = (semKey: string) => {
    setCollapsedSemesters((prev) => {
      const next = new Set(prev);
      if (next.has(semKey)) next.delete(semKey);
      else next.add(semKey);
      return next;
    });
  };

  const handleRegisterSelectedForSemester = async (semModules: CourseUnit[]) => {
    const toRegister = semModules.filter(
      (m) => selectedModuleIds.has(m.id) && !enrolledCourseIds.has(m.id)
    );
    if (toRegister.length === 0) return;
    setRegisteringBatch(true);
    try {
      await enrollSelfInCourses(toRegister);
      setSelectedModuleIds((prev) => {
        const next = new Set(prev);
        for (const m of toRegister) next.delete(m.id);
        return next;
      });
    } finally {
      setRegisteringBatch(false);
    }
  };

  const attendanceRate = useMemo(() => {
    if (attendance.length === 0) return null;
    const attended = attendance.filter((a) => a.status !== 'absent').length;
    return Math.round((attended / attendance.length) * 100);
  }, [attendance]);

  const averageGrade = useMemo(() => {
    if (grades.length === 0) return null;
    const avg =
      grades.reduce((acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) /
      grades.length;
    return Math.round(avg);
  }, [grades]);

  const unreadMessagesCount = useMemo(
    () => messages.filter((m) => m.recipientUid === currentUser?.uid && !m.read).length,
    [messages, currentUser?.uid]
  );

  const relevantMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    return materials.filter((m) => {
      if (enrolledCourseIds.size > 0 && !enrolledCourseIds.has(m.courseId)) return false;
      if (materialCourseFilter !== 'all' && m.courseId !== materialCourseFilter) return false;
      if (q && !`${m.title} ${m.courseCode} ${m.description || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [materials, enrolledCourseIds, materialCourseFilter, materialSearch]);

  const scheduleSourceEnrollments = useMemo(
    () => (currentSemesterEnrollments.length > 0 ? currentSemesterEnrollments : activeEnrollments),
    [currentSemesterEnrollments, activeEnrollments]
  );

  const weeklyLectures = useMemo<WeeklyLectureItem[]>(() => {
    const dayMap = new Map(currentWeekDays.map((d) => [d.dayName, d]));
    const courseById = new Map(courses.map((c) => [c.id, c]));

    return scheduleSourceEnrollments
      .map((enr) => {
        const liveCourse = courseById.get(enr.courseId) || null;
        const scheduleDay = liveCourse?.scheduleDay || enr.scheduleDay;
        const scheduleTime = liveCourse?.scheduleTime || enr.scheduleTime;
        const room = liveCourse?.room || enr.room;
        const zoomUrl = liveCourse?.zoomUrl || enr.zoomUrl || '';
        const lecturerUid = liveCourse?.lecturerUid || enr.lecturerUid;
        const lecturerName = liveCourse?.lecturerName || enr.lecturerName;

        const normDay = normalizeScheduleDayName(scheduleDay);
        const dayInfo = normDay ? dayMap.get(normDay) : undefined;
        if (!dayInfo) return null;

        const semRecord =
          semesterStatusMap.get(enr.semester.trim().toLowerCase())?.sem ||
          activeSemesterInfo.activeSemester;
        const weekNumber = resolveAcademicWeekNumber(dayInfo.dateObj, semRecord);
        const windowStatus = getLectureSessionWindowStatus(
          scheduleDay,
          scheduleTime,
          dayInfo.isoDate,
          now
        );
        const attendanceRecord =
          attendance.find(
            (a) =>
              a.courseId === enr.courseId &&
              a.sessionDate === dayInfo.isoDate &&
              (!currentUser?.uid || a.studentUid === currentUser.uid)
          ) || null;
        const attended = Boolean(attendanceRecord && attendanceRecord.status !== 'absent');

        return {
          enrollment: enr,
          course: liveCourse,
          dayInfo,
          scheduleDay,
          scheduleTime,
          room,
          zoomUrl,
          lecturerUid,
          lecturerName,
          weekNumber,
          windowStatus,
          attendanceRecord,
          attended,
        };
      })
      .filter((item): item is WeeklyLectureItem => item !== null)
      .sort((a, b) => {
        const dateDiff = a.dayInfo.isoDate.localeCompare(b.dayInfo.isoDate);
        if (dateDiff !== 0) return dateDiff;
        return a.scheduleTime.localeCompare(b.scheduleTime);
      });
  }, [
    scheduleSourceEnrollments,
    currentWeekDays,
    courses,
    semesterStatusMap,
    activeSemesterInfo.activeSemester,
    now,
    attendance,
    currentUser?.uid,
  ]);

  const filteredWeeklyLectures = useMemo(() => {
    if (selectedLectureDay === 'all') return weeklyLectures;
    return weeklyLectures.filter((l) => l.dayInfo.dayName === selectedLectureDay);
  }, [weeklyLectures, selectedLectureDay]);

  const completedLecturesThisWeek = useMemo(
    () => weeklyLectures.filter((l) => l.windowStatus.state === 'expired' || l.attended),
    [weeklyLectures]
  );

  const currentWeekStats = useMemo<CurrentWeekAttendanceSummary | null>(() => {
    if (weeklyLectures.length === 0) return null;
    const completed = weeklyLectures.filter(
      (l) =>
        l.windowStatus.state === 'expired' ||
        l.attended ||
        l.attendanceRecord?.status === 'absent'
    );
    const weekNum =
      weeklyLectures[0]?.weekNumber ||
      resolveAcademicWeekNumber(now, activeSemesterInfo.activeSemester);
    const attendedCount = completed.filter((l) => l.attended).length;
    const completedCount = completed.length;
    const missedCount = Math.max(0, completedCount - attendedCount);
    const rate = completedCount > 0 ? Math.round((attendedCount / completedCount) * 100) : 0;
    return {
      week: weekNum,
      attendedCount,
      missedCount,
      completedCount,
      scheduledCount: weeklyLectures.length,
      rate,
    };
  }, [weeklyLectures, now, activeSemesterInfo.activeSemester]);

  const effectiveAttendanceRate = useMemo(() => {
    if (attendanceRate !== null) return attendanceRate;
    if (currentWeekStats && currentWeekStats.completedCount > 0) return currentWeekStats.rate;
    return null;
  }, [attendanceRate, currentWeekStats]);

  // Automatic below-50% weekly attendance alert dispatcher
  useEffect(() => {
    if (!notificationsLoaded || profile?.role !== 'student') return;

    if (currentWeekStats && currentWeekStats.completedCount > 0 && currentWeekStats.rate < 50) {
      void dispatchAutoWeeklyAttendanceAlert({
        weekNumber: currentWeekStats.week,
        rate: currentWeekStats.rate,
        attendedCount: currentWeekStats.attendedCount,
        completedCount: currentWeekStats.completedCount,
      });
    }

    const byWeek = new Map<number, { attended: number; total: number }>();
    for (const rec of attendance) {
      const wk = rec.weekNumber || 1;
      const entry = byWeek.get(wk) || { attended: 0, total: 0 };
      entry.total += 1;
      if (rec.status !== 'absent') entry.attended += 1;
      byWeek.set(wk, entry);
    }
    for (const [wk, counts] of byWeek.entries()) {
      if (counts.total <= 0) continue;
      const rate = Math.round((counts.attended / counts.total) * 100);
      if (rate < 50) {
        void dispatchAutoWeeklyAttendanceAlert({
          weekNumber: wk,
          rate,
          attendedCount: counts.attended,
          completedCount: counts.total,
        });
      }
    }
  }, [
    notificationsLoaded,
    profile?.role,
    currentWeekStats,
    attendance,
    dispatchAutoWeeklyAttendanceAlert,
  ]);

  const handleJoinLiveLecture = async (
    lecture: WeeklyLectureItem,
    liveStatus?: LectureRealTimeStatus
  ) => {
    const freshStatus =
      liveStatus ||
      getLectureSessionWindowStatus(
        lecture.scheduleDay,
        lecture.scheduleTime,
        lecture.dayInfo.isoDate,
        new Date()
      );
    if (freshStatus.state !== 'live') {
      setLectureGateFeedback({
        courseCode: lecture.enrollment.courseCode,
        tone: freshStatus.state === 'expired' ? 'expired' : 'locked',
        message: freshStatus.message,
      });
      return;
    }

    await recordStudentZoomAttendance({
      courseId: lecture.enrollment.courseId,
      courseCode: lecture.enrollment.courseCode,
      lecturerUid: lecture.lecturerUid,
      sessionDate: lecture.dayInfo.isoDate,
      weekNumber: lecture.weekNumber,
    });

    if (!isSafeHttpUrl(lecture.zoomUrl)) {
      setLectureGateFeedback({
        courseCode: lecture.enrollment.courseCode,
        tone: 'info',
        message: `${lecture.enrollment.courseCode} is open and your attendance was recorded. Ask your lecturer to add the online Zoom link in the Course Catalog.`,
      });
      pushToast({
        title: 'No Zoom Link Attached',
        message: `Attendance recorded for ${lecture.enrollment.courseCode}. Ask your lecturer to attach the Zoom meeting URL.`,
        tone: 'warning',
      });
      return;
    }

    setLectureGateFeedback({
      courseCode: lecture.enrollment.courseCode,
      tone: 'success',
      message: `Joined ${lecture.enrollment.courseCode} live Zoom session (${freshStatus.startLabel}–${freshStatus.endLabel}). Attendance recorded.`,
    });
  };

  const scheduleByDay = useMemo(() => {
    const grouped = new Map<string, typeof activeEnrollments>();
    for (const day of DAYS_ORDER) grouped.set(day, []);
    for (const enr of scheduleSourceEnrollments) {
      const matchedDay = DAYS_ORDER.find((d) =>
        enr.scheduleDay.toLowerCase().includes(d.toLowerCase().slice(0, 3))
      ) || enr.scheduleDay;
      const list = grouped.get(matchedDay) || [];
      list.push(enr);
      grouped.set(matchedDay, list);
    }
    return Array.from(grouped.entries()).filter(([, list]) => list.length > 0);
  }, [scheduleSourceEnrollments]);

  const handleExportPdf = () => {
    if (!profile) return;
    exportStudentAcademicPdf({
      institution,
      profile,
      enrollments: activeEnrollments,
      grades,
      attendance,
    });
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'courses', label: 'Course Units & Schedule', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'study_groups',
      label: 'Study Groups',
      icon: <Users className="w-4 h-4" />,
      badge: studyGroups.filter(
        (g) =>
          enrolledCourseIds.has(g.courseId) &&
          Boolean(currentUser?.uid && g.memberUids.includes(currentUser.uid))
      ).length || undefined,
    },
    { id: 'grades', label: 'Grades & Assessments', icon: <Award className="w-4 h-4" /> },
    { id: 'payments', label: 'Payment Portal', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'materials', label: 'Document Repository', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'calendar', label: 'Academic Calendar', icon: <Calendar className="w-4 h-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4" />, badge: unreadMessagesCount },
  ];

  const exportButton = (
    <button
      type="button"
      onClick={handleExportPdf}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white whitespace-nowrap shrink-0 transition-colors"
    >
      <Download className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">Export PDF Report</span>
      <span className="sm:hidden">PDF</span>
    </button>
  );

  return (
    <PortalShell
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Student Header Summary */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="space-y-1.5">
              <div className="text-xs font-inter font-semibold text-[#9E0B1E] dark:text-rose-300">
                {profile?.regNumber ? `REG. NO: ${profile.regNumber}` : 'STUDENT ACADEMIC PORTAL'} · {profile?.yearOfStudy || 'Year 1'} · {activeSemesterInfo.activeName}
                {activeSemesterInfo.activeSemester ? ` (${getSemesterLifecycle(activeSemesterInfo.activeSemester).label})` : ''}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                  {profile?.displayName}
                </h1>
                <StudentPhotoControl
                  name={profile?.displayName || 'Student'}
                  photoUrl={profile?.photoUrl}
                  onSavePhoto={updateOwnProfilePhoto}
                  compact={true}
                />
              </div>
              {profile?.department && (
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {profile.department}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('study_groups')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Study Groups</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('courses')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Select Course &amp; Modules</span>
              </button>
            </div>
          </div>

          {/* Automatic Low Weekly Attendance Alert Banner */}
          {currentWeekStats && currentWeekStats.completedCount > 0 && currentWeekStats.rate < 50 && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/80 dark:bg-red-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-red-900 dark:text-red-200">
                    Low Weekly Attendance Alert — Week {currentWeekStats.week} ({currentWeekStats.rate}%)
                  </div>
                  <p className="text-red-800 dark:text-red-300">
                    You have attended{' '}
                    <span className="font-inter font-semibold tabular-nums">
                      {currentWeekStats.attendedCount}/{currentWeekStats.completedCount}
                    </span>{' '}
                    completed lectures this week (below 50%). Join upcoming live Zoom sessions on time or review course catch-up materials.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('messages')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-950/50 whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Contact Lecturer</span>
              </button>
            </div>
          )}

          {/* 4 KPI Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active Semester Modules</div>
              <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
                {currentSemesterEnrollments.length}
              </div>
              {activeEnrollments.length > currentSemesterEnrollments.length && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {activeEnrollments.length - currentSemesterEnrollments.length} in previous semesters
                </div>
              )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Active Credits</div>
              <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
                {currentSemesterCredits}
              </div>
              {totalCredits > currentSemesterCredits && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {totalCredits} cumulative credits
                </div>
              )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Attendance Rate</div>
              <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
                {effectiveAttendanceRate !== null ? `${effectiveAttendanceRate}%` : '—'}
              </div>
              {currentWeekStats && currentWeekStats.completedCount > 0 && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-inter tabular-nums">
                  Week {currentWeekStats.week}: {currentWeekStats.attendedCount}/{currentWeekStats.completedCount} attended
                </div>
              )}
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Cumulative Average</div>
              <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
                {averageGrade !== null ? `${averageGrade}%` : '—'}
              </div>
            </div>
          </div>

          {/* Attendance Summary */}
          <AttendanceSummary
            summary={currentWeekStats}
            overallRate={effectiveAttendanceRate}
            totalRecordsCount={attendance.length}
            onSelectCourses={() => setActiveTab('courses')}
          />

          {/* Upcoming Deadlines Per Enrolled Module */}
          <UpcomingDeadlines
            enrollments={scheduleSourceEnrollments.length > 0 ? scheduleSourceEnrollments : activeEnrollments}
            assessments={assessments}
            submissions={assessmentSubmissions}
            studentUid={currentUser?.uid}
            onOpenAssessment={(assessment) => setOpenedAssessment(assessment)}
            onSelectCourses={() => setActiveTab('courses')}
            onViewAllAssessments={() => setActiveTab('grades')}
          />

          {/* Centralized University Academic Calendar */}
          <UniversityAcademicCalendar
            academicSemesters={academicSemesters}
            activeSemesterName={activeSemesterInfo.activeName}
            events={events}
            assessments={assessments}
            enrollments={activeEnrollments}
            onOpenFullCalendar={() => setActiveTab('calendar')}
            onOpenCourseRegistration={() => setActiveTab('courses')}
          />

          {/* Selected Modules & Time-Gated Weekly Lecture Timetable */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  My Selected Modules &amp; This Week&apos;s Lecture Timetable
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Module cards track a live timer and switch automatically between Locked, Join Zoom, and Expired based on scheduled lecture hours.
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs font-inter tabular-nums text-slate-500 dark:text-slate-400">
                <span>
                  {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {todayDayName}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('calendar')}
                  className="inline-flex items-center gap-1 font-sans font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Full Calendar</span>
                </button>
              </div>
            </div>

            {scheduleSourceEnrollments.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-2">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No Modules Selected Yet
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Register your semester modules to populate your home module cards, Academic Calendar lectures, and Zoom links.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('courses')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Select Semester Modules</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Day Selector for Weekly Module Cards */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLectureDay('all');
                      setLectureGateFeedback(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      selectedLectureDay === 'all'
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    All Week ({weeklyLectures.length})
                  </button>
                  {currentWeekDays.map((d) => {
                    const count = weeklyLectures.filter((l) => l.dayInfo.dayName === d.dayName).length;
                    const isSelected = selectedLectureDay === d.dayName;
                    const isToday = d.isoDate === todayIso;
                    return (
                      <button
                        key={d.dayName}
                        type="button"
                        onClick={() => {
                          setSelectedLectureDay(d.dayName);
                          setLectureGateFeedback(null);
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                          isSelected
                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                            : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span>{d.shortDay}</span>
                        <span className="ml-1 font-inter tabular-nums opacity-75">{d.isoDate.slice(5)}</span>
                        {isToday && <span className="ml-1 text-[10px] font-semibold">· Today</span>}
                        {count > 0 && <span className="ml-1 font-inter tabular-nums">({count})</span>}
                      </button>
                    );
                  })}
                </div>

                {lectureGateFeedback && (
                  <div
                    role="status"
                    className={`flex items-start justify-between gap-3 p-3 rounded-lg border text-xs ${
                      lectureGateFeedback.tone === 'expired'
                        ? 'border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 text-red-800 dark:text-red-300'
                        : lectureGateFeedback.tone === 'success'
                          ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                          : 'border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {lectureGateFeedback.tone === 'expired' ? (
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : lectureGateFeedback.tone === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <Lock className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>
                        <span className="font-inter font-semibold">{lectureGateFeedback.courseCode}:</span>{' '}
                        {lectureGateFeedback.message}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLectureGateFeedback(null)}
                      className="text-[11px] font-medium underline shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {filteredWeeklyLectures.length === 0 ? (
                  <div className="py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-500 dark:text-slate-400">
                    No lectures scheduled on {selectedLectureDay === 'all' ? 'this week' : selectedLectureDay}. Select another day above or view All Week.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {filteredWeeklyLectures.map((lecture) => (
                      <StudentModuleCard
                        key={`${lecture.enrollment.id}_${lecture.dayInfo.isoDate}`}
                        courseId={lecture.enrollment.courseId}
                        courseCode={lecture.enrollment.courseCode}
                        courseTitle={lecture.enrollment.courseTitle}
                        credits={lecture.enrollment.credits}
                        scheduleDay={lecture.scheduleDay}
                        scheduleTime={lecture.scheduleTime}
                        targetIsoDate={lecture.dayInfo.isoDate}
                        dayShortLabel={lecture.dayInfo.shortDay}
                        room={lecture.room}
                        lecturerName={lecture.lecturerName}
                        zoomUrl={lecture.zoomUrl}
                        attended={lecture.attended}
                        materials={materials}
                        onOpenFullRepository={() => setActiveTab('materials')}
                        onJoinZoom={(liveStatus) => handleJoinLiveLecture(lecture, liveStatus)}
                        onBlockedSelect={(liveStatus) =>
                          setLectureGateFeedback({
                            courseCode: lecture.enrollment.courseCode,
                            tone: liveStatus.state === 'expired' ? 'expired' : 'locked',
                            message: liveStatus.message,
                          })
                        }
                        onStatusTransition={() => setNow(new Date())}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Weekly Attendance Progress Graph & Completed Lectures Record */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Weekly Attendance Progress (0% – 100%)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Tracks lectures attended vs. missed across semester weeks; completed classes with no attendance record count as 0%.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Academic PDF</span>
              </button>
            </div>
            <WeeklyAttendanceChart records={attendance} currentWeekComputed={currentWeekStats} />

            <AttendanceHeatMap
              records={attendance}
              activeSemester={activeSemesterInfo.activeSemester}
              courses={activeEnrollments.map((e) => ({
                id: e.courseId,
                code: e.courseCode,
                title: e.courseTitle,
              }))}
              mode="student"
            />

            {completedLecturesThisWeek.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Completed Lectures This Week ({completedLecturesThisWeek.filter((l) => l.attended).length}/{completedLecturesThisWeek.length} Attended)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {completedLecturesThisWeek.map((lecture) => (
                    <div
                      key={`done_${lecture.enrollment.id}_${lecture.dayInfo.isoDate}`}
                      className="flex items-center justify-between gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-inter font-semibold text-slate-900 dark:text-white">
                          {lecture.enrollment.courseCode} · {lecture.dayInfo.shortDay}
                        </div>
                        <div className="text-slate-600 dark:text-slate-400 truncate">
                          {lecture.enrollment.courseTitle}
                        </div>
                      </div>
                      {lecture.attended ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Attended</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-semibold text-red-600 dark:text-red-400 shrink-0">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Missed (0%)</span>
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Multi-Semester Grade Progression Analytics */}
          <GradeAnalytics
            grades={grades}
            courses={courses}
            enrollments={activeEnrollments}
            academicSemesters={academicSemesters}
            activeSemesterName={activeSemesterInfo.activeName}
          />

          {/* Missed Class Catch-up Summaries */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <MailWarning className="w-4 h-4 text-slate-600 dark:text-slate-400" />
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Missed Class Summaries
              </h3>
            </div>
              {missedClassSummaries.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
                  No missed classes recorded. If you miss a session, an automated catch-up summary will appear here.
                </p>
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto">
                  {missedClassSummaries.map((s) => (
                    <div key={s.id} className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1">
                        <span className="font-inter font-semibold text-slate-700 dark:text-slate-300">{s.courseCode}</span>
                        <span className="font-inter tabular-nums">{s.sessionDate}</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white mb-1">{s.subject}</div>
                      <pre className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap font-sans leading-relaxed">
                        {s.summaryBody}
                      </pre>
                    </div>
                  ))}
                </div>
              )}
          </div>
        </div>
      )}

      {activeTab === 'courses' && (
        <div className="space-y-6">
          {/* Course Selection & Semester-Grouped Modules */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Assigned Course &amp; Semester Modules
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Your account is locked to your assigned course. Open semesters allow registering for modules under this course; ended semesters stay visible in read-only history.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  aria-label="Assigned Course"
                  className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>
                    {selectedProgramme ? `${selectedProgramme.code} — ${selectedProgramme.name}` : selectedCourseName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRequestCourseChange}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#9E0B1E]/30 dark:border-rose-800/60 bg-rose-50/70 dark:bg-rose-950/30 text-[#9E0B1E] dark:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-rose-950/50 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Request Course Change</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-lg px-3.5 py-2.5">
              <div>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {selectedProgramme ? `${selectedProgramme.code} · ${selectedProgramme.name}` : selectedCourseName}
                </span>
                {selectedProgramme && (
                  <span className="text-slate-500 dark:text-slate-400"> · {selectedProgramme.faculty}</span>
                )}
                <span className="text-slate-400"> · Course changes require Admin approval</span>
              </div>
              <div className="font-inter">
                Active Term: <span className="font-semibold text-slate-900 dark:text-white">{activeSemesterInfo.activeName}</span>
                {activeSemesterInfo.activeSemester && (
                  <span className="text-slate-500 dark:text-slate-400">
                    {' '}({activeSemesterInfo.activeSemester.startDate} to {activeSemesterInfo.activeSemester.endDate})
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {semesterGroups.map((group) => {
                const isCollapsed = collapsedSemesters.has(group.key);
                const isOpen = group.status === 'open' || group.status === 'unscheduled';
                const isClosed = group.status === 'closed';
                const isUpcoming = group.status === 'upcoming';

                const unregisteredInGroup = group.modules.filter((m) => !enrolledCourseIds.has(m.id));
                const checkedInGroupCount = unregisteredInGroup.filter((m) => selectedModuleIds.has(m.id)).length;
                const registeredInGroupCount =
                  group.modules.filter((m) => enrolledCourseIds.has(m.id)).length ||
                  activeEnrollments.filter((e) => e.semester.trim().toLowerCase() === group.key).length;

                return (
                  <div
                    key={group.key}
                    className={`border rounded-xl overflow-hidden ${
                      isOpen
                        ? 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSemesterCollapse(group.key)}
                      className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {group.name}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-medium ${
                                isOpen
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : isUpcoming
                                    ? 'text-blue-700 dark:text-blue-400'
                                    : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {!isOpen && <Lock className="w-3 h-3" />}
                              <span>{group.statusLabel}</span>
                            </span>
                          </div>
                          {group.semRecord && (
                            <div className="text-[11px] font-inter text-slate-500 dark:text-slate-400 mt-0.5">
                              {group.semRecord.startDate} to {group.semRecord.endDate}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="text-xs font-inter tabular-nums text-slate-500 dark:text-slate-400">
                        {group.modules.length} Modules · {registeredInGroupCount} Registered
                      </div>
                    </button>

                    {!isCollapsed && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
                        {isClosed && (
                          <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-lg px-3 py-2">
                            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              This semester ended on {group.semRecord?.endDate}. Registration is closed; modules from this previous semester remain visible for your academic record.
                            </span>
                          </div>
                        )}
                        {isUpcoming && (
                          <div className="flex items-start gap-2 text-xs text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 rounded-lg px-3 py-2">
                            <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                            <span>
                              This semester opens on {group.semRecord?.startDate}. You can preview its modules below; module selection unlocks automatically on the start date.
                            </span>
                          </div>
                        )}

                        {isOpen && unregisteredInGroup.length > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                            <div className="flex items-center gap-3 text-xs">
                              <span className="text-slate-600 dark:text-slate-300">
                                {checkedInGroupCount} selected for registration
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedModuleIds((prev) => {
                                    const next = new Set(prev);
                                    const allSelected = unregisteredInGroup.every((m) => next.has(m.id));
                                    if (allSelected) {
                                      for (const m of unregisteredInGroup) next.delete(m.id);
                                    } else {
                                      for (const m of unregisteredInGroup) next.add(m.id);
                                    }
                                    return next;
                                  });
                                }}
                                className="font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline"
                              >
                                {unregisteredInGroup.every((m) => selectedModuleIds.has(m.id))
                                  ? 'Clear Selection'
                                  : 'Select All Open Modules'}
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={checkedInGroupCount === 0 || registeringBatch}
                              onClick={() => void handleRegisterSelectedForSemester(group.modules)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>
                                {registeringBatch
                                  ? 'Registering...'
                                  : `Register Selected (${checkedInGroupCount})`}
                              </span>
                            </button>
                          </div>
                        )}

                        {group.modules.length === 0 ? (
                          <div className="py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg px-4">
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              No modules have been published under {selectedProgramme?.code || selectedCourseName} for {group.name} yet.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {group.modules.map((c) => {
                              const alreadyEnrolled = enrolledCourseIds.has(c.id);
                              const isChecked = selectedModuleIds.has(c.id);
                              const matchingEnr = activeEnrollments.find((e) => e.courseId === c.id);
                              return (
                                <div
                                  key={c.id}
                                  className={`border rounded-xl p-3.5 flex flex-col justify-between gap-3 ${
                                    alreadyEnrolled
                                      ? 'border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/10'
                                      : isChecked
                                        ? 'border-[#9E0B1E] bg-rose-50/30 dark:bg-rose-950/10'
                                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                                  }`}
                                >
                                  <div className="flex items-start gap-2.5">
                                    {isOpen && !alreadyEnrolled && (
                                      <button
                                        type="button"
                                        onClick={() => toggleModuleSelection(c.id)}
                                        aria-label={`Select ${c.code}`}
                                        className="mt-0.5 text-slate-600 dark:text-slate-300 hover:text-[#9E0B1E]"
                                      >
                                        {isChecked ? (
                                          <CheckSquare className="w-4 h-4 text-[#9E0B1E]" />
                                        ) : (
                                          <Square className="w-4 h-4" />
                                        )}
                                      </button>
                                    )}
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                        <span className="font-inter font-semibold text-slate-900 dark:text-white">
                                          {c.code}
                                        </span>
                                        <span className="font-inter tabular-nums">{c.credits} Credits</span>
                                      </div>
                                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                                        {c.title}
                                      </div>
                                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                                        {c.scheduleDay} {c.scheduleTime} · {c.room} · {c.lecturerName}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                                    {alreadyEnrolled ? (
                                      <>
                                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                                          Registered
                                        </span>
                                        {isOpen && matchingEnr ? (
                                          <button
                                            type="button"
                                            onClick={() => void dropEnrollment(matchingEnr.id)}
                                            className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                            <span>Drop</span>
                                          </button>
                                        ) : (
                                          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                                            <Lock className="w-3 h-3" />
                                            <span>Locked</span>
                                          </span>
                                        )}
                                      </>
                                    ) : isOpen ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => toggleModuleSelection(c.id)}
                                          className="text-xs text-slate-600 dark:text-slate-300 hover:underline"
                                        >
                                          {isChecked ? 'Selected' : 'Check to group-add'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void enrollSelfInCourse(c)}
                                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
                                        >
                                          <Plus className="w-3 h-3" />
                                          <span>Register</span>
                                        </button>
                                      </>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                                        <Lock className="w-3 h-3" />
                                        <span>{isClosed ? 'Semester Closed' : `Opens ${group.semRecord?.startDate}`}</span>
                                      </span>
                                    )}
                                  </div>

                                  {alreadyEnrolled && (
                                    <CourseResourceLibrary
                                      courseId={c.id}
                                      courseCode={c.code}
                                      courseTitle={c.title}
                                      materials={materials}
                                      onOpenFullRepository={() => setActiveTab('materials')}
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Enrolled Semester Modules (Active & Previous History Preserved) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  My Registered Modules
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Modules registered by {profile?.displayName} ({profile?.regNumber || 'Student'}). Past closed semesters remain visible in read-only history.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setEnrolledSemesterFilter('active')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      enrolledSemesterFilter === 'active'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Active Semester ({currentSemesterEnrollments.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEnrolledSemesterFilter('all')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      enrolledSemesterFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    All &amp; Past Semesters ({activeEnrollments.length})
                  </button>
                </div>
              </div>
            </div>

            {displayedEnrollments.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4">
                <div className="text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1">
                  No Modules Registered {enrolledSemesterFilter === 'active' ? `for ${activeSemesterInfo.activeName}` : 'Yet'}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Check the modules available under your assigned course for the open semester above to register.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Code</th>
                      <th className="py-2.5 pr-4 font-medium">Module</th>
                      <th className="py-2.5 pr-4 font-medium">Semester</th>
                      <th className="py-2.5 pr-4 font-medium">Credits</th>
                      <th className="py-2.5 pr-4 font-medium">Schedule</th>
                      <th className="py-2.5 pr-4 font-medium">Lecturer</th>
                      <th className="py-2.5 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {displayedEnrollments.map((enr) => {
                      const semInfo = semesterStatusMap.get(enr.semester.trim().toLowerCase());
                      const isLocked = semInfo?.status === 'closed' || semInfo?.status === 'upcoming';
                      return (
                        <tr key={enr.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 pr-4 font-inter text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {enr.courseCode}
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                            {enr.courseTitle}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {enr.semester}
                            {semInfo?.status === 'closed' && (
                              <span className="ml-1.5 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                                (Closed)
                              </span>
                            )}
                          </td>
                          <td className="py-3 pr-4 font-inter tabular-nums text-xs">{enr.credits}</td>
                          <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {enr.scheduleDay} · {enr.scheduleTime} · {enr.room}
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-600 dark:text-slate-300">
                            {enr.lecturerName}
                          </td>
                          <td className="py-3 text-right">
                            {isLocked ? (
                              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                <Lock className="w-3 h-3" />
                                <span>{semInfo?.status === 'closed' ? 'Archived' : 'Locked'}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void dropEnrollment(enr.id)}
                                aria-label={`Drop ${enr.courseCode}`}
                                className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 hover:underline"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Drop</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Personalized Class Schedule */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-600 dark:text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Weekly Class Schedule ({activeSemesterInfo.activeName})
                </h2>
              </div>
              <span className="text-xs font-inter text-slate-500 dark:text-slate-400">
                {currentSemesterCredits} Active Credits
              </span>
            </div>

            {scheduleByDay.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Your class timetable populates automatically from your registered semester modules.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {scheduleByDay.map(([day, list]) => (
                  <div key={day} className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/70 dark:bg-slate-950/50">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-3">{day}</div>
                    <div className="space-y-3">
                      {list.map((c) => (
                        <div key={c.id} className="pb-2.5 border-b border-slate-200 dark:border-slate-800 last:border-0 last:pb-0">
                          <div className="text-xs font-inter font-semibold text-slate-900 dark:text-white">
                            {c.scheduleTime} · {c.courseCode}
                          </div>
                          <div className="text-sm font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                            {c.courseTitle}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            {c.room} · {c.lecturerName}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'grades' && (
        <div className="space-y-6">
          <GradeAnalytics
            grades={grades}
            courses={courses}
            enrollments={activeEnrollments}
            academicSemesters={academicSemesters}
            activeSemesterName={activeSemesterInfo.activeName}
          />

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Coursework, Exams &amp; Participation Grades
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real-time assessment scores and class participation ratings synced from your lecturers.
                </p>
              </div>
              {exportButton}
            </div>

            {grades.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No graded coursework or exam scores have been posted yet.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Course</th>
                      <th className="py-2.5 pr-4 font-medium">Assessment</th>
                      <th className="py-2.5 pr-4 font-medium">Type</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Score</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Participation</th>
                      <th className="py-2.5 font-medium">Lecturer Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {grades.map((g) => {
                      const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
                      return (
                        <tr key={g.id}>
                          <td className="py-3 pr-4 font-inter text-xs font-semibold">{g.courseCode}</td>
                          <td className="py-3 pr-4 font-medium">{g.assessmentTitle}</td>
                          <td className="py-3 pr-4 text-xs capitalize text-slate-500 dark:text-slate-400">{g.assessmentType}</td>
                          <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs font-semibold">
                            {g.score}/{g.maxScore} ({pct}%)
                          </td>
                          <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                            {g.participationScore}%
                          </td>
                          <td className="py-3 text-xs text-slate-600 dark:text-slate-400">{g.remarks || '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Coursework &amp; Examinations (Approval &amp; Answer Sheets)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Approval status depends on institutional tuition payment terms. Paid tuition:{' '}
                  <span className="font-inter font-semibold text-slate-900 dark:text-white">
                    {studentTuitionAccount?.paidPercent ?? 0}%
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Tuition &amp; Payment Portal</span>
              </button>
            </div>
            {assessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No published coursework or exam deadlines yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {assessments
                  .filter((a) => enrolledCourseIds.size === 0 || enrolledCourseIds.has(a.courseId))
                  .map((a) => {
                    const approval = getAssessmentApprovalStatus(a, studentTuitionAccount, institution);
                    const hasSubmitted = assessmentSubmissions.some(
                      (s) => s.assessmentId === a.id && s.studentUid === currentUser?.uid
                    );
                    const downloadAllowed = a.allowAnswerSheetDownload !== false;
                    const copyAllowed = a.allowCopyPaste === true;
                    return (
                      <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                            {a.courseCode} · {a.type.toUpperCase()} · Weight {a.weightPercent}% · Due {a.dueDate} · Max {a.maxScore} pts
                          </div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">{a.title}</div>
                          {a.description && (
                            <div className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{a.description}</div>
                          )}
                          <div className="text-xs flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
                            <span
                              className={`font-semibold ${
                                approval.approved
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                              }`}
                            >
                              {approval.approved ? 'Approved' : 'Not Approved'}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-400">
                              Required Tuition: <span className="font-inter">{approval.requiredPercent}%</span>
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-400">
                              Answer Sheet Download: {downloadAllowed ? 'Allowed' : 'Disabled'}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600 dark:text-slate-400">
                              Copy &amp; Paste: {copyAllowed ? 'Allowed' : 'Disabled'}
                            </span>
                            {hasSubmitted && (
                              <>
                                <span className="text-slate-400">·</span>
                                <span className="text-blue-700 dark:text-blue-400 font-medium">Submitted</span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setOpenedAssessment(a)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg shrink-0 transition-colors ${
                            approval.approved
                              ? 'bg-[#9E0B1E] hover:bg-[#7F0918] text-white'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{approval.approved ? 'Open Answer Sheet' : 'View Approval Status'}</span>
                        </button>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'payments' && <StudentPaymentPortal />}

      {activeTab === 'materials' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Centralized Document Repository
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lecture notes, slides, syllabi, and lab guides uploaded by your course lecturers.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={materialSearch}
                  onChange={(e) => setMaterialSearch(e.target.value)}
                  placeholder="Search materials..."
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <select
                value={materialCourseFilter}
                onChange={(e) => setMaterialCourseFilter(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="all">All Courses</option>
                {activeEnrollments.map((e) => (
                  <option key={e.courseId} value={e.courseId}>
                    {e.courseCode}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {relevantMaterials.length === 0 ? (
            <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <FileText className="w-7 h-7 text-slate-400 mx-auto mb-2" />
              <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No Course Materials Found
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Newly uploaded lecture notes and slides trigger instant push notifications.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {relevantMaterials.map((m) => {
                const hasDataFile = isSafeDownloadUrl(m.fileDataUrl);
                const hasHttpUrl = Boolean(m.resourceUrl && isSafeHttpUrl(m.resourceUrl));
                const suggestedName =
                  m.fileName?.trim() || `${m.courseCode}_${m.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}`;
                const sizeLabel = formatFileSizeBytes(m.fileSizeBytes);
                return (
                  <div key={m.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                        {m.courseCode} · {m.category.replace('_', ' ')} · {m.lecturerName}
                        {sizeLabel ? ` · ${sizeLabel}` : ''}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                        {m.title}
                      </div>
                      {m.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{m.description}</p>
                      )}
                      {m.fileName && (
                        <div className="text-xs font-inter text-slate-500 mt-1">File: {m.fileName}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
                      {hasDataFile && (
                        <a
                          href={m.fileDataUrl}
                          download={suggestedName}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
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
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open Resource</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'study_groups' && (
        <StudyGroups onSelectModules={() => setActiveTab('courses')} />
      )}

      {activeTab === 'calendar' && (
        <div className="space-y-6">
          <UniversityAcademicCalendar
            academicSemesters={academicSemesters}
            activeSemesterName={activeSemesterInfo.activeName}
            events={events}
            assessments={assessments}
            enrollments={activeEnrollments}
            onOpenFullCalendar={() => setActiveTab('calendar')}
            onOpenCourseRegistration={() => setActiveTab('courses')}
          />
          <AcademicCalendar />
        </div>
      )}

      {activeTab === 'messages' && (
        <MessagingPortal
          initialInquiry={pendingCourseInquiry}
          onConsumeInquiry={() => setPendingCourseInquiry(null)}
        />
      )}

      {openedAssessment && (
        <AnswerSheetModal
          assessment={openedAssessment}
          onClose={() => setOpenedAssessment(null)}
          onOpenPaymentPortal={() => setActiveTab('payments')}
        />
      )}
    </PortalShell>
  );
}
