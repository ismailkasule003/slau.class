import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  LayoutDashboard,
  MessageSquare,
  Plus,
  Trash2,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  ALL_PROGRAMMES,
  formatFileSizeBytes,
  formatSafeDate,
  isSafeDownloadUrl,
  isSafeHttpUrl,
  normalizeRegKey,
  sanitizeMoneyInput,
  UNIVERSITY_FACULTIES,
  type AssessmentType,
  type AttendanceStatus,
  type MaterialCategory,
} from '../types/academic';
import { AcademicCalendar } from './AcademicCalendar';
import { LecturerResourceDropzone } from './LecturerResourceDropzone';
import { MessagingPortal } from './MessagingPortal';
import { PortalShell, type NavItem } from './PortalShell';
import { StudentAvatar } from './StudentAvatar';
import {
  StudentAttendanceHistoryModal,
  type StudentAttendanceHistoryTarget,
} from './StudentAttendanceHistoryModal';

export function LecturerDashboard() {
  const {
    currentUser,
    profile,
    institution,
    activeSemesterInfo,
    courses,
    enrollments,
    assessments,
    grades,
    attendance,
    materials,
    messages,
    directoryUsers,
    assessmentSubmissions,
    addCourseUnit,
    deleteCourseUnit,
    addAssessment,
    updateAssessmentControls,
    deleteAssessment,
    upsertGradeRecord,
    recordSessionAttendance,
    publishCourseMaterial,
    deleteCourseMaterial,
  } = useAcademic();

  const [activeTab, setActiveTab] = useState('overview');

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

  // Notes & Course Materials Form State
  const [matCourseId, setMatCourseId] = useState('');
  const [matTitle, setMatTitle] = useState('');
  const [matCategory, setMatCategory] = useState<MaterialCategory>('lecture_notes');
  const [matDesc, setMatDesc] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matFileName, setMatFileName] = useState('');
  const [matFilterCourse, setMatFilterCourse] = useState('all');

  // Exams, Coursework, Quizzes & Projects Form State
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
  const [assFilterType, setAssFilterType] = useState<'all' | AssessmentType>('all');
  const [expandedAssessmentId, setExpandedAssessmentId] = useState<string | null>(null);

  // Grading State
  const [gradeCourseId, setGradeCourseId] = useState('');
  const [gradeAssessmentId, setGradeAssessmentId] = useState('');
  const [gradeDrafts, setGradeDrafts] = useState<
    Record<string, { score: string; participation: string; remarks: string }>
  >({});

  // Attendance Session State
  const [attCourseId, setAttCourseId] = useState('');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attWeek, setAttWeek] = useState(1);
  const [attDrafts, setAttDrafts] = useState<
    Record<
      string,
      {
        status: AttendanceStatus;
        participation: number;
        arrivalTime: string;
        departureTime: string;
        notes: string;
      }
    >
  >({});
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [historyModalTarget, setHistoryModalTarget] = useState<StudentAttendanceHistoryTarget | null>(null);
  const [expandedOverviewCourseId, setExpandedOverviewCourseId] = useState<string | null>(null);

  // Lecturer Course Unit Form State
  const [courseCode, setCourseCode] = useState('');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseDept, setCourseDept] = useState(
    ALL_PROGRAMMES.find((p) => p.name === profile?.department)?.name ||
      'Bachelor of Science in Computer Science'
  );
  const [courseSem, setCourseSem] = useState(
    activeSemesterInfo.activeName || institution.academicTerm || 'Fall Semester 2026'
  );
  const [courseCredits, setCourseCredits] = useState(3);
  const [courseDay, setCourseDay] = useState('Monday');
  const [courseTime, setCourseTime] = useState('09:00 - 11:00');
  const [courseRoom, setCourseRoom] = useState('Lecture Hall A');
  const [savingCourse, setSavingCourse] = useState(false);

  const unreadMessagesCount = useMemo(
    () => messages.filter((m) => m.recipientUid === currentUser?.uid && !m.read).length,
    [messages, currentUser?.uid]
  );

  const myCourseSummaries = useMemo(() => {
    return courses.map((course) => {
      const enrolled = enrollments.filter((e) => e.courseId === course.id && e.status === 'enrolled');
      const mats = materials.filter((m) => m.courseId === course.id);
      const courseAssessments = assessments.filter((a) => a.courseId === course.id);
      const courseGrades = grades.filter((g) => g.courseId === course.id);
      const avgGrade =
        courseGrades.length > 0
          ? Math.round(
              courseGrades.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) /
                courseGrades.length
            )
          : null;
      return {
        course,
        enrolledCount: enrolled.length,
        materialsCount: mats.length,
        assessmentsCount: courseAssessments.length,
        avgGrade,
      };
    });
  }, [courses, enrollments, materials, assessments, grades]);

  const filteredMaterials = useMemo(() => {
    if (matFilterCourse === 'all') return materials;
    return materials.filter((m) => m.courseId === matFilterCourse);
  }, [materials, matFilterCourse]);

  const filteredAssessments = useMemo(() => {
    if (assFilterType === 'all') return assessments;
    return assessments.filter((a) => a.type === assFilterType);
  }, [assessments, assFilterType]);

  const selectedGradeCourse = courses.find((c) => c.id === gradeCourseId) || null;
  const selectedGradeAssessment = assessments.find((a) => a.id === gradeAssessmentId) || null;
  const gradeStudentsList = useMemo(() => {
    const enrolled = enrollments.filter((e) => e.courseId === gradeCourseId && e.status === 'enrolled');
    const byUid = new Map<string, { uid: string; regNumber: string; name: string }>();
    for (const enr of enrolled) {
      byUid.set(enr.studentUid, {
        uid: enr.studentUid,
        regNumber: enr.studentRegNumber,
        name: enr.studentName,
      });
    }
    if (selectedGradeAssessment) {
      for (const sub of assessmentSubmissions.filter((s) => s.assessmentId === selectedGradeAssessment.id)) {
        if (!byUid.has(sub.studentUid)) {
          byUid.set(sub.studentUid, {
            uid: sub.studentUid,
            regNumber: sub.studentRegNumber,
            name: sub.studentName,
          });
        }
      }
    }
    return Array.from(byUid.values());
  }, [enrollments, gradeCourseId, selectedGradeAssessment, assessmentSubmissions]);

  const selectedAttCourse = courses.find((c) => c.id === attCourseId) || null;
  const attEnrolledStudents = useMemo(
    () => enrollments.filter((e) => e.courseId === attCourseId && e.status === 'enrolled'),
    [enrollments, attCourseId]
  );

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

  const handleSaveAttendance = async () => {
    if (!selectedAttCourse || attEnrolledStudents.length === 0) return;
    setSavingAttendance(true);
    try {
      const entries = attEnrolledStudents.map((enr) => {
        const existingRec = attendance.find(
          (a) =>
            a.courseId === selectedAttCourse.id &&
            a.sessionDate === attDate &&
            a.studentUid === enr.studentUid
        );
        const draft = attDrafts[enr.studentUid] || {
          status: (existingRec?.status || 'present') as AttendanceStatus,
          participation: existingRec?.participationPoints ?? 100,
          arrivalTime: existingRec?.arrivalTime || '',
          departureTime: existingRec?.departureTime || '',
          notes: existingRec?.notes || '',
        };
        return {
          studentUid: enr.studentUid,
          studentRegNumber: enr.studentRegNumber,
          studentName: enr.studentName,
          status: draft.status,
          participationPoints: draft.participation,
          arrivalTime: draft.arrivalTime,
          departureTime: draft.departureTime,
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
      });
      setCourseCode('');
      setCourseTitle('');
    } finally {
      setSavingCourse(false);
    }
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Teaching Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'materials', label: 'Notes & Materials', icon: <FolderOpen className="w-4 h-4" /> },
    {
      id: 'assessments',
      label: 'Exams & Coursework',
      icon: <FileText className="w-4 h-4" />,
      badge: assessmentSubmissions.length > 0 ? assessmentSubmissions.length : undefined,
    },
    { id: 'grading', label: 'Grading & Marks', icon: <Award className="w-4 h-4" /> },
    { id: 'attendance', label: 'Attendance', icon: <ClipboardCheck className="w-4 h-4" /> },
    { id: 'courses', label: 'Course Units', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendar & Events', icon: <Calendar className="w-4 h-4" /> },
    { id: 'messages', label: 'Messages', icon: <MessageSquare className="w-4 h-4" />, badge: unreadMessagesCount },
  ];

  return (
    <PortalShell navItems={navItems} activeTab={activeTab} onTabChange={setActiveTab}>
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Lecturer Portal · {profile?.department || 'Academic Faculty'} · {institution.academicTerm}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                Welcome, {profile?.displayName || 'Lecturer'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setActiveTab('materials')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                <span>Upload Notes</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('assessments')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Exam / Coursework</span>
              </button>
            </div>
          </div>

          {/* 4 Teaching KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Course Units</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{courses.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Notes &amp; Materials</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{materials.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Exams &amp; Coursework</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{assessments.length}</div>
            </div>
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">Student Submissions</div>
              <div className="text-2xl font-bold font-inter tabular-nums mt-1">{assessmentSubmissions.length}</div>
            </div>
          </div>

          {/* Quick Teaching Workbench Shortcuts */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('materials')}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#9E0B1E]/50 rounded-xl p-5 transition-colors"
            >
              <FolderOpen className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400 mb-2.5" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Lecture Notes &amp; Slides
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Publish lecture notes, slides, lab guides, and reading links for your modules.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setAssType('coursework');
                setAssMinTuition(institution.courseworkMinTuitionPercent ?? 50);
                setActiveTab('assessments');
              }}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#9E0B1E]/50 rounded-xl p-5 transition-colors"
            >
              <FileText className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400 mb-2.5" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Coursework, Quizzes &amp; Projects
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Assign coursework, set deadlines, and review submitted student answer sheets.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                setAssType('exam');
                setAssMinTuition(institution.examMinTuitionPercent ?? 80);
                setActiveTab('assessments');
              }}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#9E0B1E]/50 rounded-xl p-5 transition-colors"
            >
              <Award className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400 mb-2.5" />
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Examinations &amp; Grading
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Publish exams with answer sheet controls and enter student scores.
              </p>
            </button>
          </div>

          {/* Course Units Summary Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Active Course Units Overview
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Expand any course unit to click a student&apos;s name and inspect their course attendance history and timestamps.
                </p>
              </div>
            </div>
            {myCourseSummaries.length === 0 ? (
              <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No course units available yet. Add your course unit under the Course Units tab.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4 font-medium">Course Unit</th>
                      <th className="py-2.5 pr-4 font-medium">Programme</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Students</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Notes</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Assessments</th>
                      <th className="py-2.5 text-right font-medium">Mean Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {myCourseSummaries.map((row) => {
                      const isExpanded = expandedOverviewCourseId === row.course.id;
                      const courseStudents = enrollments.filter(
                        (e) => e.courseId === row.course.id && e.status === 'enrolled'
                      );
                      return (
                        <React.Fragment key={row.course.id}>
                          <tr className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="py-3 pr-4">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOverviewCourseId(isExpanded ? null : row.course.id)
                                }
                                className="inline-flex items-center gap-1.5 text-left group"
                              >
                                {isExpanded ? (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                ) : (
                                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                )}
                                <span className="font-inter text-xs font-semibold text-slate-900 dark:text-white group-hover:text-[#9E0B1E] dark:group-hover:text-rose-300">
                                  {row.course.code}
                                </span>
                                <span className="ml-1 text-xs text-slate-600 dark:text-slate-300">
                                  {row.course.title}
                                </span>
                              </button>
                            </td>
                            <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400">
                              {row.course.department}
                            </td>
                            <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedOverviewCourseId(isExpanded ? null : row.course.id)
                                }
                                className="font-semibold text-[#9E0B1E] dark:text-rose-300 hover:underline"
                              >
                                {row.enrolledCount}
                              </button>
                            </td>
                            <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                              {row.materialsCount}
                            </td>
                            <td className="py-3 pr-4 text-right font-inter tabular-nums text-xs">
                              {row.assessmentsCount}
                            </td>
                            <td className="py-3 text-right font-inter tabular-nums text-xs font-semibold">
                              {row.avgGrade !== null ? `${row.avgGrade}%` : '—'}
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/70 dark:bg-slate-950/50">
                              <td colSpan={6} className="px-4 py-3">
                                {courseStudents.length === 0 ? (
                                  <div className="text-xs text-slate-500 dark:text-slate-400">
                                    No students enrolled in {row.course.code} yet.
                                  </div>
                                ) : (
                                  <div className="space-y-2">
                                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                      Enrolled Students — Click any student name to view {row.course.code} attendance history:
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {courseStudents.map((stu) => {
                                        const photoUrl = studentPhotoLookup.get(stu.studentUid, stu.studentRegNumber);
                                        return (
                                          <button
                                            key={stu.id}
                                            type="button"
                                            onClick={() =>
                                              setHistoryModalTarget({
                                                studentUid: stu.studentUid,
                                                studentName: stu.studentName,
                                                studentRegNumber: stu.studentRegNumber,
                                                studentPhotoUrl: photoUrl,
                                                course: row.course,
                                              })
                                            }
                                            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-[#9E0B1E] hover:text-[#9E0B1E] dark:hover:text-rose-300 transition-colors"
                                          >
                                            <StudentAvatar name={stu.studentName} photoUrl={photoUrl} size="xs" />
                                            <span className="font-medium">{stu.studentName}</span>
                                            <span className="font-inter text-[11px] text-slate-500 dark:text-slate-400">
                                              ({stu.studentRegNumber})
                                            </span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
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

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Published Course Resource Library ({filteredMaterials.length})
              </h2>
              <select
                value={matFilterCourse}
                onChange={(e) => setMatFilterCourse(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="all">All Course Units</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>

            {filteredMaterials.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No notes or materials published yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMaterials.map((m) => {
                  const hasDataFile = isSafeDownloadUrl(m.fileDataUrl);
                  const hasHttpUrl = Boolean(m.resourceUrl && isSafeHttpUrl(m.resourceUrl));
                  const sizeLabel = formatFileSizeBytes(m.fileSizeBytes);
                  const downloadName =
                    m.fileName?.trim() || `${m.courseCode}_${m.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}`;
                  return (
                    <div key={m.id} className="py-3.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                          {m.courseCode} · {m.category.replace('_', ' ').toUpperCase()}
                          {m.fileName ? ` · ${m.fileName}` : ''}
                          {sizeLabel ? ` · ${sizeLabel}` : ''}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">{m.title}</div>
                        {m.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 whitespace-pre-wrap">
                            {m.description}
                          </p>
                        )}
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
                            className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void deleteCourseMaterial(m.id)}
                          className="text-xs text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'assessments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddAssessment}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Create Exam, Coursework or Quiz
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Deadlines sync to student calendars and notify enrolled students.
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
              <label className="block text-xs font-medium mb-1">Title</label>
              <input
                type="text"
                required
                value={assTitle}
                onChange={(e) => setAssTitle(e.target.value)}
                placeholder="e.g., Coursework 1 / Midterm Exam"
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

            <div className="space-y-2 pt-1">
              <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    Allow Answer Sheet Download
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Students can download PDF answer sheets.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={assAllowDownload}
                  onChange={(e) => setAssAllowDownload(e.target.checked)}
                  className="w-4 h-4 accent-[#9E0B1E]"
                />
              </label>
              <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                    Allow Copy &amp; Paste
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Permit clipboard actions inside the answer sheet.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={assAllowCopyPaste}
                  onChange={(e) => setAssAllowCopyPaste(e.target.checked)}
                  className="w-4 h-4 accent-[#9E0B1E]"
                />
              </label>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Questions &amp; Instructions</label>
              <textarea
                rows={4}
                value={assDesc}
                onChange={(e) => setAssDesc(e.target.value)}
                placeholder="Enter exam questions, coursework prompt, or rubric notes..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <button
              type="submit"
              disabled={savingAss || courses.length === 0}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
            >
              {savingAss ? 'Publishing...' : 'Publish Exam / Coursework'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Published Exams &amp; Coursework ({filteredAssessments.length})
              </h2>
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
                {(['all', 'coursework', 'exam', 'quiz', 'project'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setAssFilterType(t)}
                    className={`px-2.5 py-1 rounded-md capitalize font-medium transition-colors ${
                      assFilterType === t
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {filteredAssessments.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No published exams or coursework in this filter yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredAssessments.map((a) => {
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
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                            {a.courseCode} · {a.type.toUpperCase()} · Due {a.dueDate} · Max {a.maxScore}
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
                              className="w-14 px-2 py-1 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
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
                            <span>Copy/Paste</span>
                          </label>

                          <button
                            type="button"
                            onClick={() => setExpandedAssessmentId(isExpanded ? null : a.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{isExpanded ? 'Hide' : `Submissions (${subs.length})`}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void deleteAssessment(a.id)}
                            className="text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                          {subs.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              No student answer sheets submitted yet.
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

      {activeTab === 'grading' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Grade Exams, Coursework &amp; Participation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a course unit and published assessment to record student marks.
            </p>
          </div>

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
                <option key={c.id} value={c.id}>
                  {c.code} — {c.title}
                </option>
              ))}
            </select>
            <select
              value={gradeAssessmentId}
              onChange={(e) => setGradeAssessmentId(e.target.value)}
              disabled={!gradeCourseId}
              className="px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50"
            >
              <option value="">2. Choose Exam / Coursework...</option>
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
                Select a course unit and assessment above to enter grades.
              </p>
            </div>
          ) : gradeStudentsList.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No students enrolled in {selectedGradeCourse.code} yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {gradeStudentsList.map((stu) => {
                const existing = grades.find(
                  (g) => g.assessmentId === selectedGradeAssessment.id && g.studentUid === stu.uid
                );
                const sub = assessmentSubmissions.find(
                  (s) => s.assessmentId === selectedGradeAssessment.id && s.studentUid === stu.uid
                );
                const draft = gradeDrafts[stu.uid] || {
                  score: existing !== undefined ? String(existing.score) : '',
                  participation: existing !== undefined ? String(existing.participationScore) : '100',
                  remarks: existing?.remarks ?? '',
                };

                return (
                  <div key={stu.uid} className="py-3.5 space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <StudentAvatar
                          name={stu.name}
                          photoUrl={studentPhotoLookup.get(stu.uid, stu.regNumber)}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryModalTarget({
                                studentUid: stu.uid,
                                studentName: stu.name,
                                studentRegNumber: stu.regNumber,
                                studentPhotoUrl: studentPhotoLookup.get(stu.uid, stu.regNumber),
                                course: selectedGradeCourse,
                              })
                            }
                            className="text-sm font-semibold text-slate-900 dark:text-white hover:text-[#9E0B1E] dark:hover:text-rose-300 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 truncate text-left transition-colors"
                          >
                            {stu.name}
                          </button>
                          <div className="text-xs font-inter text-slate-500">{stu.regNumber}</div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500">
                            Score /{selectedGradeAssessment.maxScore}
                          </label>
                          <input
                            type="text"
                            inputMode="decimal"
                            placeholder="0"
                            value={draft.score}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [stu.uid]: { ...draft, score: sanitizeMoneyInput(e.target.value) },
                              }))
                            }
                            className="w-20 px-2 py-1.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500">Partic. %</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            placeholder="100"
                            value={draft.participation}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [stu.uid]: { ...draft, participation: sanitizeMoneyInput(e.target.value) },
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
                                [stu.uid]: { ...draft, remarks: e.target.value },
                              }))
                            }
                            placeholder="Note..."
                            className="w-32 px-2 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void upsertGradeRecord({
                              studentUid: stu.uid,
                              studentRegNumber: stu.regNumber,
                              studentName: stu.name,
                              course: selectedGradeCourse,
                              assessment: selectedGradeAssessment,
                              score: Math.min(selectedGradeAssessment.maxScore, Math.max(0, Number(draft.score || 0))),
                              participationScore: Math.min(100, Math.max(0, Number(draft.participation || 0))),
                              remarks: draft.remarks,
                            })
                          }
                          className="mt-3.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                    {sub && (
                      <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">Submitted Answer: </span>
                        {sub.answerText}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'attendance' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Session Attendance
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Marking Absent sends an automated catch-up alert to the student.
              </p>
            </div>
            <button
              type="button"
              disabled={savingAttendance || !selectedAttCourse || attEnrolledStudents.length === 0}
              onClick={handleSaveAttendance}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 self-start sm:self-auto"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{savingAttendance ? 'Saving...' : 'Save Session Attendance'}</span>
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
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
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
                Select a course unit above to record attendance.
              </p>
            </div>
          ) : attEnrolledStudents.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No students enrolled in {selectedAttCourse.code} yet.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {attEnrolledStudents.map((enr) => {
                const existingRec = attendance.find(
                  (a) =>
                    a.courseId === selectedAttCourse.id &&
                    a.sessionDate === attDate &&
                    a.studentUid === enr.studentUid
                );
                const draft = attDrafts[enr.studentUid] || {
                  status: (existingRec?.status || 'present') as AttendanceStatus,
                  participation: existingRec?.participationPoints ?? 100,
                  arrivalTime: existingRec?.arrivalTime || '',
                  departureTime: existingRec?.departureTime || '',
                  notes: existingRec?.notes || '',
                };
                return (
                  <div key={enr.id} className="py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudentAvatar
                        name={enr.studentName}
                        photoUrl={studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber)}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setHistoryModalTarget({
                              studentUid: enr.studentUid,
                              studentName: enr.studentName,
                              studentRegNumber: enr.studentRegNumber,
                              studentPhotoUrl: studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber),
                              course: selectedAttCourse,
                            })
                          }
                          className="text-sm font-semibold text-slate-900 dark:text-white hover:text-[#9E0B1E] dark:hover:text-rose-300 underline decoration-slate-300 dark:decoration-slate-700 underline-offset-4 text-left transition-colors"
                        >
                          {enr.studentName}
                        </button>
                        <div className="flex flex-wrap items-center gap-2 text-xs font-inter text-slate-500 mt-0.5">
                          <span>{enr.studentRegNumber}</span>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              setHistoryModalTarget({
                                studentUid: enr.studentUid,
                                studentName: enr.studentName,
                                studentRegNumber: enr.studentRegNumber,
                                studentPhotoUrl: studentPhotoLookup.get(enr.studentUid, enr.studentRegNumber),
                                course: selectedAttCourse,
                              })
                            }
                            className="inline-flex items-center gap-1 font-sans text-[#9E0B1E] dark:text-rose-300 hover:underline"
                          >
                            <Clock className="w-3 h-3" />
                            <span>View attendance history</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-end gap-2.5">
                      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                        {(['present', 'late', 'absent', 'excused'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => {
                              const nowDt = new Date();
                              const nowClock = `${String(nowDt.getHours()).padStart(2, '0')}:${String(nowDt.getMinutes()).padStart(2, '0')}`;
                              setAttDrafts((prev) => ({
                                ...prev,
                                [enr.studentUid]: {
                                  ...draft,
                                  status: st,
                                  participation: st === 'absent' ? 0 : draft.participation || 100,
                                  arrivalTime:
                                    st === 'late' && !draft.arrivalTime ? nowClock : draft.arrivalTime,
                                },
                              }));
                            }}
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

                      <div>
                        <label className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Arrival Time
                        </label>
                        <input
                          type="time"
                          value={draft.arrivalTime}
                          onChange={(e) =>
                            setAttDrafts((prev) => ({
                              ...prev,
                              [enr.studentUid]: { ...draft, arrivalTime: e.target.value },
                            }))
                          }
                          className="px-2 py-1 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Early Departure
                        </label>
                        <input
                          type="time"
                          value={draft.departureTime}
                          onChange={(e) =>
                            setAttDrafts((prev) => ({
                              ...prev,
                              [enr.studentUid]: { ...draft, departureTime: e.target.value },
                            }))
                          }
                          className="px-2 py-1 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Partic. %
                        </label>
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
                          className="w-16 px-2 py-1 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-500 dark:text-slate-400">
                          Note
                        </label>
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
                          className="w-36 px-2.5 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'courses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddCourse}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3.5"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Add Taught Course Unit</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Course Code</label>
                <input
                  type="text"
                  required
                  value={courseCode}
                  onChange={(e) => setCourseCode(e.target.value)}
                  placeholder="BIT 2101"
                  className="w-full px-3 py-2 text-sm font-inter uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Credits</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  required
                  value={courseCredits}
                  onChange={(e) => setCourseCredits(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Course Title</label>
              <input
                type="text"
                required
                value={courseTitle}
                onChange={(e) => setCourseTitle(e.target.value)}
                placeholder="Database Systems"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Programme</label>
                <select
                  value={courseDept}
                  onChange={(e) => setCourseDept(e.target.value)}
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
                <label className="block text-xs font-medium mb-1">Semester</label>
                <input
                  type="text"
                  required
                  value={courseSem}
                  onChange={(e) => setCourseSem(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-medium mb-1">Day</label>
                <select
                  value={courseDay}
                  onChange={(e) => setCourseDay(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Time</label>
                <input
                  type="text"
                  value={courseTime}
                  onChange={(e) => setCourseTime(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Room</label>
                <input
                  type="text"
                  value={courseRoom}
                  onChange={(e) => setCourseRoom(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCourse}
              className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
            >
              {savingCourse ? 'Saving...' : 'Add Course Unit'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Course Units ({courses.length})
            </h2>
            {courses.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                No course units added yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {courses.map((c) => (
                  <div key={c.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
                        {c.code} · {c.department} · {c.semester}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{c.title}</div>
                      <div className="text-xs text-slate-500">
                        {c.scheduleDay} · {c.scheduleTime} · {c.room}
                      </div>
                    </div>
                    {c.lecturerUid === currentUser?.uid && (
                      <button
                        type="button"
                        onClick={() => void deleteCourseUnit(c.id)}
                        className="text-xs text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'calendar' && <AcademicCalendar canCreateEvent={true} />}

      {activeTab === 'messages' && <MessagingPortal />}

      {historyModalTarget && (
        <StudentAttendanceHistoryModal
          target={historyModalTarget}
          records={attendance}
          onClose={() => setHistoryModalTarget(null)}
        />
      )}
    </PortalShell>
  );
}
