import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  KeyRound,
  Link2,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldBan,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { DEFAULT_STUDENT_PASSWORD } from '../firebase';
import { useAcademic } from '../context/AcademicContext';
import {
  ALL_PROGRAMMES,
  findProgrammeForReg,
  formatSafeDate,
  isValidStudentRegNumber,
  normalizeRegKey,
  normalizeStudentRegNumber,
  resolveStudentAccountStatus,
  UNIVERSITY_FACULTIES,
  type ParsedStudentImportRow,
  type StudentAccountStatus,
  type StudentFeedType,
} from '../types/academic';
import {
  computeStudentAbsenteeism,
  type AlertDeliveryChannel,
  type StudentAbsenteeismSummary,
} from '../utils/absenteeism';
import {
  AbsenteeismToolbarControls,
  StudentAbsenteeismRowControl,
} from './AbsenteeismAlertToggle';
import { StudentAvatar } from './StudentAvatar';
import { StudentStatusBadge } from './StudentStatusBadge';

function parseDelimitedText(
  rawText: string,
  defaultDepartment: string,
  defaultSemester: string
): ParsedStudentImportRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const splitRow = (line: string): string[] => {
    const out: string[] = [];
    let current = '';
    let inQuotes = false;
    const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  };

  const matrix = lines.map(splitRow);
  const firstRow = matrix[0].map((c) => c.toLowerCase());
  const hasHeader = firstRow.some((cell) =>
    /reg|student.*id|full.*name|student.*name|programme|department|semester|year/i.test(cell)
  );

  let regIdx = 0;
  let nameIdx = 1;
  let deptIdx = 2;
  let yearIdx = 3;
  let semIdx = 4;

  const dataRows = hasHeader ? matrix.slice(1) : matrix;
  if (hasHeader) {
    const findCol = (pattern: RegExp, fallback: number) => {
      const idx = firstRow.findIndex((c) => pattern.test(c));
      return idx >= 0 ? idx : fallback;
    };
    regIdx = findCol(/reg|student.*no|student.*id|number/i, 0);
    nameIdx = findCol(/name/i, 1);
    deptIdx = findCol(/program|dept|department|course|faculty/i, 2);
    yearIdx = findCol(/year|level/i, 3);
    semIdx = findCol(/sem|term/i, 4);
  }

  const parsed: ParsedStudentImportRow[] = [];
  for (const cols of dataRows) {
    const regNumber = normalizeStudentRegNumber(cols[regIdx] || '');
    const fullName = (cols[nameIdx] || '').trim();
    if (!regNumber || !fullName || /^[A-Z0-9]+[-\/]\.\.\.$/i.test(regNumber)) continue;
    const matchedProg = findProgrammeForReg(regNumber);
    parsed.push({
      regNumber: regNumber.slice(0, 48),
      fullName: fullName.slice(0, 120),
      department: (cols[deptIdx] || matchedProg?.name || defaultDepartment).trim().slice(0, 100),
      yearOfStudy: (cols[yearIdx] || 'Year 1').trim().slice(0, 32),
      semester: (cols[semIdx] || defaultSemester).trim().slice(0, 64),
    });
  }
  return parsed;
}

export function StudentDirectoryAndLinkPanel() {
  const {
    institution,
    courses,
    enrollments,
    attendance,
    directoryUsers,
    studentRoster,
    studentLinkConfig,
    isSuperAdmin,
    addRosterStudent,
    importStudentsBatch,
    saveUniversityStudentLinkConfig,
    fetchUniversityStudentFeed,
    updateRosterStudentCourses,
    setStudentAccountStatus,
    adminUpdateStudentProgramme,
    deleteRosterStudent,
    provisionPendingRosterLogins,
    dropEnrollment,
    sendAbsenteeismAlert,
    pushToast,
  } = useAcademic();

  // 1. Manual Single Student Form ("Just for now")
  const [manualReg, setManualReg] = useState('');
  const [manualName, setManualName] = useState('');
  const [manualDept, setManualDept] = useState('Bachelor of Information Technology');
  const [manualYear, setManualYear] = useState('Year 1');
  const [manualSem, setManualSem] = useState(institution.academicTerm || 'Fall Semester 2026');
  const [manualPassword, setManualPassword] = useState(DEFAULT_STUDENT_PASSWORD);
  const [manualCourseIds, setManualCourseIds] = useState<string[]>([]);
  const [savingManual, setSavingManual] = useState(false);
  const [manualError, setManualError] = useState('');

  // 2. Link & Bulk Import Mode ('csv' | 'sis')
  const [linkMode, setLinkMode] = useState<'csv' | 'sis'>('csv');

  // Bulk CSV / Paste state
  const [rawBulkText, setRawBulkText] = useState('');
  const [bulkPassword, setBulkPassword] = useState(DEFAULT_STUDENT_PASSWORD);
  const [bulkCourseIds, setBulkCourseIds] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // University SIS / Feed Link state
  const [providerLabel, setProviderLabel] = useState('University Student Registry');
  const [feedType, setFeedType] = useState<StudentFeedType>('json_api');
  const [endpointUrl, setEndpointUrl] = useState('');
  const [bearerToken, setBearerToken] = useState('');
  const [regField, setRegField] = useState('regNumber');
  const [nameField, setNameField] = useState('fullName');
  const [departmentField, setDepartmentField] = useState('department');
  const [yearField, setYearField] = useState('yearOfStudy');
  const [semesterField, setSemesterField] = useState('semester');
  const [showFieldMapping, setShowFieldMapping] = useState(false);
  const [savingLinkConfig, setSavingLinkConfig] = useState(false);
  const [fetchingFeed, setFetchingFeed] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [feedPreviewRows, setFeedPreviewRows] = useState<ParsedStudentImportRow[] | null>(null);

  // Batch Import Progress State
  const [importingBatch, setImportingBatch] = useState(false);
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [lastBatchResult, setLastBatchResult] = useState<{
    imported: number;
    provisioned: number;
    pending: number;
    failed: number;
  } | null>(null);

  // Directory Search, Filter & Inline Admin Controls
  const [studentSearch, setStudentSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'deactivated'>('all');
  const [provisioningPending, setProvisioningPending] = useState(false);
  const [statusUpdatingKey, setStatusUpdatingKey] = useState<string | null>(null);
  const [editingCourseKey, setEditingCourseKey] = useState<string | null>(null);
  const [draftCourseName, setDraftCourseName] = useState('');
  const [savingCourseChange, setSavingCourseChange] = useState(false);
  const [highAbsenteeismOnly, setHighAbsenteeismOnly] = useState(false);
  const [defaultAlertChannel, setDefaultAlertChannel] = useState<AlertDeliveryChannel>('both');
  const [sendingBulkAlerts, setSendingBulkAlerts] = useState(false);
  const [dispatchedAlertsByReg, setDispatchedAlertsByReg] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!studentLinkConfig) return;
    setProviderLabel(studentLinkConfig.providerLabel || 'University Student Registry');
    setFeedType(studentLinkConfig.feedType || 'json_api');
    setEndpointUrl(studentLinkConfig.endpointUrl || '');
    setRegField(studentLinkConfig.regField || 'regNumber');
    setNameField(studentLinkConfig.nameField || 'fullName');
    setDepartmentField(studentLinkConfig.departmentField || 'department');
    setYearField(studentLinkConfig.yearField || 'yearOfStudy');
    setSemesterField(studentLinkConfig.semesterField || 'semester');
    if (Array.isArray(studentLinkConfig.defaultCourseIds)) {
      setBulkCourseIds(studentLinkConfig.defaultCourseIds);
    }
  }, [studentLinkConfig]);

  const parsedCsvRows = useMemo(
    () =>
      parseDelimitedText(
        rawBulkText,
        'Bachelor of Information Technology',
        institution.academicTerm || 'Fall Semester 2026'
      ),
    [rawBulkText, institution.academicTerm]
  );

  const previewRows = linkMode === 'sis' ? feedPreviewRows || [] : parsedCsvRows;

  const studentDirectorySummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        uid?: string;
        regNumber: string;
        fullName: string;
        photoUrl?: string;
        department: string;
        yearOfStudy: string;
        semester: string;
        accountStatus: StudentAccountStatus;
        courseIds: string[];
        enrollmentRecords: typeof enrollments;
        rosterId?: string;
      }
    >();

    const userStatusByUid = new Map<string, { accountStatus?: StudentAccountStatus; department?: string; photoUrl?: string }>();
    const userPhotoByReg = new Map<string, string>();
    for (const u of directoryUsers) {
      if (u.role === 'student') {
        userStatusByUid.set(u.uid, { accountStatus: u.accountStatus, department: u.department, photoUrl: u.photoUrl });
        if (u.regNumber && u.photoUrl) {
          userPhotoByReg.set(normalizeRegKey(u.regNumber), u.photoUrl);
        }
      }
    }

    for (const r of studentRoster) {
      const uInfo = r.claimedUid ? userStatusByUid.get(r.claimedUid) : undefined;
      const regKey = normalizeRegKey(r.regNumber);
      const status =
        r.accountStatus === 'deactivated' || uInfo?.accountStatus === 'deactivated'
          ? 'deactivated'
          : resolveStudentAccountStatus(r);
      map.set(regKey, {
        key: `roster_${r.id}`,
        uid: r.claimedUid || undefined,
        regNumber: r.regNumber,
        fullName: r.fullName,
        photoUrl: uInfo?.photoUrl || userPhotoByReg.get(regKey),
        department: uInfo?.department || r.department,
        yearOfStudy: r.yearOfStudy || 'Year 1',
        semester: r.semester,
        accountStatus: status,
        courseIds: r.assignedCourseIds || [],
        enrollmentRecords: [],
        rosterId: r.id,
      });
    }

    for (const enr of enrollments.filter((e) => e.status === 'enrolled')) {
      const regKey = normalizeRegKey(enr.studentRegNumber || enr.studentUid);
      const uInfo = userStatusByUid.get(enr.studentUid);
      const existing = map.get(regKey);
      if (existing) {
        if (existing.accountStatus !== 'deactivated') {
          existing.accountStatus = uInfo?.accountStatus === 'deactivated' ? 'deactivated' : 'active';
        }
        existing.uid = enr.studentUid;
        if (!existing.photoUrl) {
          existing.photoUrl = uInfo?.photoUrl || userPhotoByReg.get(regKey);
        }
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
          photoUrl: uInfo?.photoUrl || userPhotoByReg.get(regKey),
          department: uInfo?.department || findProgrammeForReg(enr.studentRegNumber)?.name || 'Enrolled Student',
          yearOfStudy: 'Year 1',
          semester: enr.semester,
          accountStatus: uInfo?.accountStatus === 'deactivated' ? 'deactivated' : 'active',
          courseIds: [enr.courseId],
          enrollmentRecords: [enr],
        });
      }
    }

    // Include claimed directory students even if they have zero enrollments/roster
    for (const u of directoryUsers) {
      if (u.role !== 'student') continue;
      const regKey = normalizeRegKey(u.regNumber || u.uid);
      if (!map.has(regKey)) {
        map.set(regKey, {
          key: `usr_${u.uid}`,
          uid: u.uid,
          regNumber: u.regNumber || u.uid.slice(0, 8),
          fullName: u.displayName,
          photoUrl: u.photoUrl,
          department: u.department || findProgrammeForReg(u.regNumber || '')?.name || 'Undergraduate Studies',
          yearOfStudy: u.yearOfStudy || 'Year 1',
          semester: u.semester || institution.academicTerm,
          accountStatus: u.accountStatus === 'deactivated' ? 'deactivated' : 'active',
          courseIds: [],
          enrollmentRecords: [],
        });
      }
    }

    const allRows = Array.from(map.values()).map((row) => ({
      ...row,
      absenteeism: computeStudentAbsenteeism(attendance, row.uid, row.regNumber) as StudentAbsenteeismSummary,
    }));

    const flaggedRows = allRows.filter((s) => s.absenteeism.isHighAbsenteeism);

    const counts = {
      total: allRows.length,
      active: allRows.filter((s) => s.accountStatus === 'active').length,
      pending: allRows.filter((s) => s.accountStatus === 'pending').length,
      deactivated: allRows.filter((s) => s.accountStatus === 'deactivated').length,
      highAbsenteeism: flaggedRows.length,
    };

    const q = studentSearch.trim().toLowerCase();
    const filtered = allRows.filter((s) => {
      if (statusFilter !== 'all' && s.accountStatus !== statusFilter) return false;
      if (highAbsenteeismOnly && !s.absenteeism.isHighAbsenteeism) return false;
      if (!q) return true;
      return `${s.fullName} ${s.regNumber} ${s.department} ${s.yearOfStudy} ${s.semester}`
        .toLowerCase()
        .includes(q);
    });

    return { filtered, counts, flaggedRows };
  }, [
    studentRoster,
    enrollments,
    directoryUsers,
    attendance,
    studentSearch,
    statusFilter,
    highAbsenteeismOnly,
    institution.academicTerm,
  ]);

  const studentDirectoryRows = studentDirectorySummary.filtered;
  const activeLoginCount = studentDirectorySummary.counts.active;
  const highAbsenteeismRows = studentDirectorySummary.flaggedRows;
  const pendingRosterCount = useMemo(
    () => studentRoster.filter((r) => !r.claimedUid && r.accountStatus !== 'deactivated').length,
    [studentRoster]
  );
  const deactivatedCount = studentDirectorySummary.counts.deactivated;

  const handleBulkAbsenteeismAlert = async () => {
    if (highAbsenteeismRows.length === 0) return;
    setSendingBulkAlerts(true);
    let dispatched = 0;
    try {
      for (const stu of highAbsenteeismRows) {
        const res = await sendAbsenteeismAlert({
          studentUid: stu.uid,
          studentName: stu.fullName,
          regNumber: stu.regNumber,
          channel: defaultAlertChannel,
          absentCount: stu.absenteeism.absentCount,
          attendanceRate: stu.absenteeism.attendanceRate,
        });
        if (res.inPortalSent || res.emailDispatchStatus === 'sent_smtp') {
          dispatched += 1;
          setDispatchedAlertsByReg((prev) => ({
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
        title: 'Bulk Absenteeism Alerts Complete',
        message: `Processed urgent notifications for ${dispatched} of ${highAbsenteeismRows.length} high-absenteeism student(s).`,
        tone: dispatched > 0 ? 'success' : 'warning',
      });
    } finally {
      setSendingBulkAlerts(false);
    }
  };

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualError('');
    const normalizedReg = normalizeStudentRegNumber(manualReg);
    if (!normalizedReg || !manualName.trim()) return;
    if (!isValidStudentRegNumber(normalizedReg)) {
      setManualError(
        'Registration number must start with a valid faculty programme code followed by "/" (for example: BAIT/..., BBA/..., BAED/...).'
      );
      return;
    }
    setSavingManual(true);
    try {
      await addRosterStudent({
        regNumber: normalizedReg,
        fullName: manualName,
        department: manualDept,
        yearOfStudy: manualYear,
        semester: manualSem,
        assignedCourseIds: manualCourseIds,
        initialPassword: manualPassword || DEFAULT_STUDENT_PASSWORD,
      });
      setManualReg('');
      setManualName('');
      setManualPassword(DEFAULT_STUDENT_PASSWORD);
      setManualCourseIds([]);
    } catch (err) {
      setManualError(err instanceof Error ? err.message : 'Unable to add student.');
    } finally {
      setSavingManual(false);
    }
  };

  const handleDownloadTemplate = () => {
    const csvLines = [
      'RegNumber,FullName,Programme,YearOfStudy,Semester',
      `BAIT/...,Student Full Names,Bachelor of Information Technology,Year 1,${institution.academicTerm || 'Fall Semester 2026'}`,
      `BBA/...,Student Full Names,Bachelor of Business Administration,Year 1,${institution.academicTerm || 'Fall Semester 2026'}`,
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'slau_students_template.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawBulkText(text);
    setLastBatchResult(null);
    e.target.value = '';
  };

  const handleSaveLinkConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLinkConfig(true);
    setFeedError('');
    try {
      await saveUniversityStudentLinkConfig({
        providerLabel,
        feedType,
        endpointUrl,
        regField,
        nameField,
        departmentField,
        yearField,
        semesterField,
        defaultCourseIds: bulkCourseIds,
      });
    } finally {
      setSavingLinkConfig(false);
    }
  };

  const handleFetchUniversityFeed = async () => {
    if (!endpointUrl.trim()) {
      setFeedError('Enter your University student feed HTTPS URL before fetching.');
      return;
    }
    setFetchingFeed(true);
    setFeedError('');
    setLastBatchResult(null);
    try {
      const rows = await fetchUniversityStudentFeed({
        endpointUrl,
        feedType,
        bearerToken,
        regField,
        nameField,
        departmentField,
        yearField,
        semesterField,
      });
      setFeedPreviewRows(rows);
      if (rows.length === 0) {
        setFeedError(
          'Connected successfully, but zero student rows matched the configured registration number and name fields. Check Field Mapping below.'
        );
      }
    } catch (err) {
      setFeedPreviewRows(null);
      setFeedError(err instanceof Error ? err.message : 'Unable to fetch university student feed.');
    } finally {
      setFetchingFeed(false);
    }
  };

  const handleRunBatchImport = async () => {
    if (previewRows.length === 0) return;
    setImportingBatch(true);
    setImportProgress({ done: 0, total: previewRows.length });
    setLastBatchResult(null);
    try {
      const result = await importStudentsBatch({
        rows: previewRows,
        assignedCourseIds: bulkCourseIds,
        initialPassword: bulkPassword || DEFAULT_STUDENT_PASSWORD,
        markFeedSynced: linkMode === 'sis',
        onProgress: (done, total) => setImportProgress({ done, total }),
      });
      setLastBatchResult(result);
      if (linkMode === 'csv' && result.imported > 0) {
        setRawBulkText('');
      }
    } finally {
      setImportingBatch(false);
    }
  };

  const handleProvisionPending = async () => {
    setProvisioningPending(true);
    try {
      await provisionPendingRosterLogins();
    } finally {
      setProvisioningPending(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Admissions &amp; Sign-In · {institution.academicTerm}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Students &amp; University Data Link
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Add students individually, upload CSV class lists, or sync from your university student feed.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Roster Students</div>
            <div className="text-lg font-bold font-inter tabular-nums text-slate-900 dark:text-white">
              {studentDirectorySummary.counts.total}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Active</div>
            <div className="text-lg font-bold font-inter tabular-nums text-emerald-700 dark:text-emerald-400">
              {activeLoginCount}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Pending</div>
            <div className="text-lg font-bold font-inter tabular-nums text-amber-700 dark:text-amber-400">
              {studentDirectorySummary.counts.pending}
            </div>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Deactivated</div>
            <div className="text-lg font-bold font-inter tabular-nums text-rose-700 dark:text-rose-400">
              {deactivatedCount}
            </div>
          </div>
        </div>
      </div>

      {/* Primary Split: Manual Add Now (Left) + Link / Bulk Import (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Card: Add Student Manually Right Now */}
        <form
          onSubmit={handleManualAdd}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <UserPlus className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Add Student
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Enroll a student and activate their login right away.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Registration Number</label>
              <input
                type="text"
                required
                value={manualReg}
                onChange={(e) => {
                  const val = e.target.value;
                  setManualReg(val);
                  const matched = findProgrammeForReg(val);
                  if (matched) setManualDept(matched.name);
                  if (manualError) setManualError('');
                }}
                placeholder="e.g. BAIT/..., BBA/..., BAED/..."
                className="w-full px-3 py-2 text-sm font-inter uppercase rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 placeholder:normal-case"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Student Full Names</label>
              <input
                type="text"
                required
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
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
                value={manualDept}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setManualDept(nextName);
                  const prog = ALL_PROGRAMMES.find((p) => p.name === nextName);
                  if (prog) {
                    const currentNorm = normalizeStudentRegNumber(manualReg);
                    const existingProg = findProgrammeForReg(currentNorm);
                    if (!currentNorm) {
                      setManualReg(`${prog.code}/`);
                    } else if (existingProg) {
                      const rest = currentNorm.slice(existingProg.code.length);
                      if (rest.startsWith('/') || rest.startsWith('-')) {
                        setManualReg(`${prog.code}${rest}`);
                      } else if (rest === '') {
                        setManualReg(`${prog.code}/`);
                      }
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
              <label className="block text-xs font-medium mb-1">Initial Password</label>
              <input
                type="text"
                required
                minLength={6}
                value={manualPassword}
                onChange={(e) => setManualPassword(e.target.value)}
                placeholder={DEFAULT_STUDENT_PASSWORD}
                className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Year of Study</label>
              <select
                value={manualYear}
                onChange={(e) => setManualYear(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((yr) => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Academic Semester</label>
              <input
                type="text"
                required
                value={manualSem}
                onChange={(e) => setManualSem(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-medium mb-1.5">
              Assign Semester Course Units <span className="text-slate-400 font-normal">(Optional)</span>
            </div>
            {courses.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg p-3">
                No course units added yet. You can still save the student now and assign course units later.
              </div>
            ) : (
              <div className="max-h-36 overflow-y-auto space-y-1.5 border border-slate-200 dark:border-slate-800 rounded-lg p-2.5">
                {courses.map((c) => (
                  <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={manualCourseIds.includes(c.id)}
                      onChange={(e) =>
                        setManualCourseIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                        )
                      }
                      className="accent-[#9E0B1E]"
                    />
                    <span className="font-inter font-semibold">{c.code}</span>
                    <span className="truncate text-slate-600 dark:text-slate-400">{c.title}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          {manualError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {manualError}
            </div>
          )}

          <button
            type="submit"
            disabled={savingManual}
            className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
          >
            {savingManual ? 'Adding Student & Creating Login...' : 'Add Student & Activate Login'}
          </button>
        </form>

        {/* Right Card: University Student Data Link & Bulk Import */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Database className="w-5 h-5 text-[#9E0B1E] dark:text-rose-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  University Data Link &amp; Batch Import
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Import a spreadsheet or connect your university student feed for instant batch logins.
                </p>
              </div>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setLinkMode('csv');
                setFeedError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                linkMode === 'csv'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileSpreadsheet className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400" />
              <span>Spreadsheet / CSV Upload</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLinkMode('sis');
                setFeedError('');
              }}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded-md transition-colors ${
                linkMode === 'sis'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Link2 className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400" />
              <span>University SIS Feed Link</span>
            </button>
          </div>

          {linkMode === 'csv' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={(e) => void handleCsvFileSelect(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload CSV / Export File</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download CSV Template</span>
                  </button>
                </div>
                <span className="text-[11px] font-inter text-slate-500 dark:text-slate-400">
                  Columns: RegNumber, FullName, Programme, Year, Semester
                </span>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Or Paste Student List Directly from Excel / Registrar Sheet
                </label>
                <textarea
                  rows={5}
                  value={rawBulkText}
                  onChange={(e) => {
                    setRawBulkText(e.target.value);
                    setLastBatchResult(null);
                  }}
                  placeholder={`RegNumber, FullName, Programme, YearOfStudy, Semester\nBAIT/..., Student Full Names, Bachelor of Information Technology, Year 1, ${institution.academicTerm || 'Fall Semester 2026'}\nBBA/..., Student Full Names, Bachelor of Business Administration, Year 1, ${institution.academicTerm || 'Fall Semester 2026'}`}
                  className="w-full px-3 py-2.5 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
            </div>
          ) : (
            <form onSubmit={handleSaveLinkConfig} className="space-y-4">
              {!isSuperAdmin ? (
                <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                  University system feed integration settings are managed by a University Administrator. You can still add students individually or import via CSV spreadsheet.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium mb-1">University Data Source Label</label>
                      <input
                        type="text"
                        required
                        value={providerLabel}
                        onChange={(e) => setProviderLabel(e.target.value)}
                        placeholder="University Student Registry"
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Feed Format</label>
                      <select
                        value={feedType}
                        onChange={(e) => setFeedType(e.target.value as StudentFeedType)}
                        className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="json_api">REST JSON API</option>
                        <option value="csv_url">CSV Export URL</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">University Student Endpoint URL (HTTPS)</label>
                    <input
                      type="url"
                      value={endpointUrl}
                      onChange={(e) => setEndpointUrl(e.target.value)}
                      placeholder="https://sis.slau.ac.ug/api/v1/students"
                      className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Sync Access Token / Bearer Key <span className="text-slate-400 font-normal">(Optional — used only during live sync, never saved)</span>
                    </label>
                    <input
                      type="password"
                      value={bearerToken}
                      onChange={(e) => setBearerToken(e.target.value)}
                      placeholder="Paste university API token when fetching live records"
                      className="w-full px-3 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowFieldMapping((s) => !s)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>{showFieldMapping ? 'Hide University Field Mapping' : 'Customize University Field Mapping'}</span>
                    </button>

                    {showFieldMapping && (
                      <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-5 gap-2 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                        <div>
                          <label className="block text-[10px] font-medium mb-1">Reg No Key</label>
                          <input
                            type="text"
                            value={regField}
                            onChange={(e) => setRegField(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium mb-1">Full Name Key</label>
                          <input
                            type="text"
                            value={nameField}
                            onChange={(e) => setNameField(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium mb-1">Programme Key</label>
                          <input
                            type="text"
                            value={departmentField}
                            onChange={(e) => setDepartmentField(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium mb-1">Year Key</label>
                          <input
                            type="text"
                            value={yearField}
                            onChange={(e) => setYearField(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-medium mb-1">Semester Key</label>
                          <input
                            type="text"
                            value={semesterField}
                            onChange={(e) => setSemesterField(e.target.value)}
                            className="w-full px-2 py-1.5 text-xs font-inter rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="submit"
                      disabled={savingLinkConfig}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 disabled:opacity-50"
                    >
                      <span>{savingLinkConfig ? 'Saving Link...' : 'Save University Link'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={fetchingFeed || !endpointUrl.trim()}
                      onClick={() => void handleFetchUniversityFeed()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${fetchingFeed ? 'animate-spin' : ''}`} />
                      <span>{fetchingFeed ? 'Fetching Students...' : 'Fetch & Preview Student Data'}</span>
                    </button>

                    {Boolean(studentLinkConfig?.lastSyncedAt) && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Last synced: {studentLinkConfig?.lastSyncCount} student(s) on{' '}
                        {formatSafeDate(studentLinkConfig?.lastSyncedAt) || 'record'}
                      </span>
                    )}
                  </div>

                  {feedError && (
                    <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{feedError}</span>
                    </div>
                  )}
                </>
              )}
            </form>
          )}

          {/* Shared Batch Password, Optional Course Units & Preview Table */}
          {previewRows.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">Default Batch Login Password</label>
                  <input
                    type="text"
                    minLength={6}
                    value={bulkPassword}
                    onChange={(e) => setBulkPassword(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Assign Course Units to Batch <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  {courses.length === 0 ? (
                    <div className="px-3 py-2 text-xs text-slate-400 border border-slate-200 dark:border-slate-800 rounded-lg">
                      No course units added yet
                    </div>
                  ) : (
                    <div className="max-h-24 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg p-2 space-y-1">
                      {courses.map((c) => (
                        <label key={c.id} className="flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={bulkCourseIds.includes(c.id)}
                            onChange={(e) =>
                              setBulkCourseIds((prev) =>
                                e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                              )
                            }
                            className="accent-[#9E0B1E]"
                          />
                          <span className="font-inter font-semibold">{c.code}</span>
                          <span className="truncate text-slate-600 dark:text-slate-400">{c.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Preview: {previewRows.length} Student Record(s) Ready
                  </span>
                  <span className="text-slate-500 font-inter">Password: {bulkPassword || DEFAULT_STUDENT_PASSWORD}</span>
                </div>
                <div className="max-h-52 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-3 font-medium">Reg Number</th>
                        <th className="py-2 px-3 font-medium">Full Names</th>
                        <th className="py-2 px-3 font-medium">Programme</th>
                        <th className="py-2 px-3 font-medium">Year</th>
                        <th className="py-2 px-3 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {previewRows.slice(0, 50).map((row, idx) => {
                        const existing = studentRoster.find(
                          (r) => normalizeRegKey(r.regNumber) === normalizeRegKey(row.regNumber)
                        );
                        const validPrefix = isValidStudentRegNumber(row.regNumber);
                        return (
                          <tr key={`${row.regNumber}_${idx}`}>
                            <td className="py-2 px-3 font-inter font-semibold text-slate-900 dark:text-white">
                              {row.regNumber}
                            </td>
                            <td className="py-2 px-3 text-slate-800 dark:text-slate-200">{row.fullName}</td>
                            <td className="py-2 px-3 text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
                              {row.department}
                            </td>
                            <td className="py-2 px-3 text-slate-500 dark:text-slate-400">{row.yearOfStudy}</td>
                            <td className="py-2 px-3 text-right font-medium">
                              {!validPrefix ? (
                                <span className="text-red-600 dark:text-red-400">Unknown Programme Code</span>
                              ) : existing?.claimedUid ? (
                                <span className="text-emerald-700 dark:text-emerald-400">Update</span>
                              ) : (
                                <span className="text-[#9E0B1E] dark:text-rose-300">Create Login</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {previewRows.length > 50 && (
                    <div className="px-3 py-2 text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800">
                      Showing first 50 of {previewRows.length} student records. All {previewRows.length} will be imported.
                    </div>
                  )}
                </div>
              </div>

              {importingBatch && importProgress && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>Creating student accounts &amp; logins...</span>
                    <span className="font-inter tabular-nums">
                      {importProgress.done} / {importProgress.total}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#9E0B1E] transition-all"
                      style={{
                        width: `${importProgress.total > 0 ? Math.round((importProgress.done / importProgress.total) * 100) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={importingBatch}
                onClick={() => void handleRunBatchImport()}
                className="w-full py-2.5 px-4 text-sm font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
              >
                {importingBatch
                  ? `Importing ${importProgress?.done || 0} of ${previewRows.length}...`
                  : `Import ${previewRows.length} Student(s) & Create Easy Logins (${bulkPassword || DEFAULT_STUDENT_PASSWORD})`}
              </button>
            </div>
          )}

          {lastBatchResult && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/80 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Import Complete:</span> {lastBatchResult.imported} student(s) saved,{' '}
                {lastBatchResult.provisioned} active login(s) ready
                {lastBatchResult.pending > 0 ? `, ${lastBatchResult.pending} pending activation` : ''}
                {lastBatchResult.failed > 0 ? `, ${lastBatchResult.failed} skipped` : ''}.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Full-Width Card: Enrolled & Linked Student Directory */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-slate-600 dark:text-slate-400" />
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Student Roster ({studentDirectoryRows.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active Login accounts sign in with registration number and password.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {pendingRosterCount > 0 && (
              <button
                type="button"
                disabled={provisioningPending}
                onClick={() => void handleProvisionPending()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>
                  {provisioningPending
                    ? 'Provisioning...'
                    : `Provision Pending Logins (${pendingRosterCount})`}
                </span>
              </button>
            )}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'pending' | 'deactivated')}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="pending">Pending Only</option>
              <option value="deactivated">Deactivated Only</option>
            </select>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search name, reg no, programme..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 w-56"
              />
            </div>
          </div>
        </div>

        <AbsenteeismToolbarControls
          highAbsenteeismOnly={highAbsenteeismOnly}
          onToggleHighAbsenteeismOnly={() => setHighAbsenteeismOnly((v) => !v)}
          flaggedCount={studentDirectorySummary.counts.highAbsenteeism}
          defaultChannel={defaultAlertChannel}
          onChangeDefaultChannel={setDefaultAlertChannel}
          onBulkSendFlagged={isSuperAdmin ? handleBulkAbsenteeismAlert : undefined}
          sendingBulk={sendingBulkAlerts}
        />

        {studentDirectoryRows.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No students match the current filter. Use &ldquo;Add Student&rdquo; or &ldquo;University Data Link&rdquo; above to add students.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {studentDirectoryRows.map((stu) => {
              const unitList = stu.courseIds
                .map((id) => courses.find((c) => c.id === id))
                .filter(Boolean);
              const isDeactivated = stu.accountStatus === 'deactivated';
              const isEditingCourse = editingCourseKey === stu.key;
              return (
                <div key={stu.key} className="py-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <StudentAvatar name={stu.fullName} photoUrl={stu.photoUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {stu.fullName}
                          </span>
                          <span className="text-xs font-inter font-semibold text-slate-600 dark:text-slate-300">
                            {stu.regNumber}
                          </span>
                          <StudentStatusBadge status={stu.accountStatus} />
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {stu.department} · {stu.yearOfStudy} · {stu.semester}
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
                                setEditingCourseKey(null);
                              } else {
                                setEditingCourseKey(stu.key);
                                setDraftCourseName(stu.department);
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
                          className="inline-flex items-center gap-1 px-2 py-1 text-red-600 dark:text-red-400 hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isEditingCourse && isSuperAdmin && (
                    <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                      <select
                        value={draftCourseName}
                        onChange={(e) => setDraftCourseName(e.target.value)}
                        className="flex-1 min-w-[220px] px-2.5 py-1.5 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      >
                        {draftCourseName &&
                          !ALL_PROGRAMMES.some((p) => p.name === draftCourseName) && (
                            <option value={draftCourseName}>{draftCourseName}</option>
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
                        disabled={savingCourseChange || !draftCourseName}
                        onClick={async () => {
                          setSavingCourseChange(true);
                          try {
                            await adminUpdateStudentProgramme({
                              rosterId: stu.rosterId,
                              studentUid: stu.uid,
                              regNumber: stu.regNumber,
                              nextDepartment: draftCourseName,
                            });
                            setEditingCourseKey(null);
                          } finally {
                            setSavingCourseChange(false);
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50"
                      >
                        {savingCourseChange ? 'Saving...' : 'Save Course'}
                      </button>
                    </div>
                  )}

                  <div className="text-xs text-slate-600 dark:text-slate-400">
                    Semester Course Units:{' '}
                    {unitList.length === 0 ? (
                      <span className="italic text-slate-400">None assigned yet</span>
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
                      defaultChannel={defaultAlertChannel}
                      lastSentChannel={dispatchedAlertsByReg[stu.regNumber] || null}
                      onAlertDispatched={(reg, label) =>
                        setDispatchedAlertsByReg((prev) => ({ ...prev, [reg]: label }))
                      }
                    />
                  )}

                  {stu.rosterId && courses.length > 0 && (
                    <div className="flex flex-wrap gap-3 pt-0.5">
                      {courses.map((c) => {
                        const checked = stu.courseIds.includes(c.id);
                        return (
                          <label
                            key={c.id}
                            className="inline-flex items-center gap-1 text-[11px] cursor-pointer text-slate-600 dark:text-slate-400"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const next = checked
                                  ? stu.courseIds.filter((id) => id !== c.id)
                                  : [...stu.courseIds, c.id];
                                void updateRosterStudentCourses(stu.rosterId!, next);
                              }}
                              className="accent-[#9E0B1E]"
                            />
                            <span className="font-inter">{c.code}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}

                  {!stu.rosterId && stu.enrollmentRecords.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-0.5">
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
  );
}
