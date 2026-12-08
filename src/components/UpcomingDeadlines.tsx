import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Hourglass,
} from 'lucide-react';
import {
  formatCountdownDuration,
  type Assessment,
  type AssessmentSubmission,
  type AssessmentType,
  type Enrollment,
} from '../types/academic';

export interface UpcomingDeadlinesProps {
  enrollments: Enrollment[];
  assessments: Assessment[];
  submissions: AssessmentSubmission[];
  studentUid?: string;
  onOpenAssessment: (assessment: Assessment) => void;
  onSelectCourses: () => void;
  onViewAllAssessments: () => void;
}

type FilterMode = 'all' | 'exam' | 'coursework';

interface ModuleDeadlineEntry {
  enrollment: Enrollment;
  nearestAssessment: Assessment | null;
  targetMs: number | null;
  isUpcoming: boolean;
  isOverdue: boolean;
  hasSubmitted: boolean;
  totalModuleAssessments: number;
}

function parseAssessmentDeadlineMs(dueDate: string): number | null {
  const clean = (dueDate || '').trim();
  if (!clean) return null;

  // Date-only format YYYY-MM-DD -> end of that scheduled date (23:59:59 local)
  const dateOnlyMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const target = new Date(year, month - 1, day, 23, 59, 59, 0);
    return Number.isNaN(target.getTime()) ? null : target.getTime();
  }

  const parsed = new Date(clean);
  return Number.isNaN(parsed.getTime()) ? null : parsed.getTime();
}

function formatAssessmentTypeLabel(type: AssessmentType): string {
  switch (type) {
    case 'exam':
      return 'Exam';
    case 'coursework':
      return 'Coursework';
    case 'quiz':
      return 'Quiz';
    case 'project':
      return 'Project';
    default:
      return 'Assessment';
  }
}

export function UpcomingDeadlines({
  enrollments,
  assessments,
  submissions,
  studentUid,
  onOpenAssessment,
  onSelectCourses,
  onViewAllAssessments,
}: UpcomingDeadlinesProps) {
  const [now, setNow] = useState<Date>(() => new Date());
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const nowMs = now.getTime();

  // Deduplicate active enrollments by courseId so every enrolled module gets one clear row
  const enrolledModules = useMemo(() => {
    const seen = new Map<string, Enrollment>();
    for (const enr of enrollments) {
      if (enr.status !== 'enrolled') continue;
      if (!seen.has(enr.courseId)) {
        seen.set(enr.courseId, enr);
      }
    }
    return Array.from(seen.values());
  }, [enrollments]);

  const submittedIds = useMemo(() => {
    const set = new Set<string>();
    for (const s of submissions) {
      if (!studentUid || s.studentUid === studentUid) {
        set.add(s.assessmentId);
      }
    }
    return set;
  }, [submissions, studentUid]);

  const moduleEntries = useMemo<ModuleDeadlineEntry[]>(() => {
    const entries = enrolledModules.map((enrollment) => {
      const moduleAssessments = assessments.filter((a) => {
        if (a.courseId !== enrollment.courseId || a.published === false) return false;
        if (filterMode === 'exam') return a.type === 'exam';
        if (filterMode === 'coursework') return a.type !== 'exam';
        return true;
      });

      const withTimes = moduleAssessments
        .map((a) => ({
          assessment: a,
          targetMs: parseAssessmentDeadlineMs(a.dueDate),
          hasSubmitted: submittedIds.has(a.id),
        }))
        .filter((item) => item.targetMs !== null) as Array<{
        assessment: Assessment;
        targetMs: number;
        hasSubmitted: boolean;
      }>;

      const upcoming = withTimes
        .filter((item) => item.targetMs > nowMs)
        .sort((a, b) => {
          // Prefer nearest deadline; tie-break unsubmitted first, then exam before coursework
          const timeDiff = a.targetMs - b.targetMs;
          if (timeDiff !== 0) return timeDiff;
          if (a.hasSubmitted !== b.hasSubmitted) return a.hasSubmitted ? 1 : -1;
          if (a.assessment.type === 'exam' && b.assessment.type !== 'exam') return -1;
          if (b.assessment.type === 'exam' && a.assessment.type !== 'exam') return 1;
          return 0;
        });

      const past = withTimes
        .filter((item) => item.targetMs <= nowMs)
        .sort((a, b) => b.targetMs - a.targetMs);

      if (upcoming.length > 0) {
        const picked = upcoming[0];
        return {
          enrollment,
          nearestAssessment: picked.assessment,
          targetMs: picked.targetMs,
          isUpcoming: true,
          isOverdue: false,
          hasSubmitted: picked.hasSubmitted,
          totalModuleAssessments: moduleAssessments.length,
        };
      }

      if (past.length > 0) {
        const picked = past[0];
        return {
          enrollment,
          nearestAssessment: picked.assessment,
          targetMs: picked.targetMs,
          isUpcoming: false,
          isOverdue: true,
          hasSubmitted: picked.hasSubmitted,
          totalModuleAssessments: moduleAssessments.length,
        };
      }

      return {
        enrollment,
        nearestAssessment: null,
        targetMs: null,
        isUpcoming: false,
        isOverdue: false,
        hasSubmitted: false,
        totalModuleAssessments: 0,
      };
    });

    return entries.sort((a, b) => {
      if (a.isUpcoming && !b.isUpcoming) return -1;
      if (!a.isUpcoming && b.isUpcoming) return 1;
      if (a.targetMs !== null && b.targetMs !== null) {
        if (a.isUpcoming) return a.targetMs - b.targetMs;
        return b.targetMs - a.targetMs;
      }
      return a.enrollment.courseCode.localeCompare(b.enrollment.courseCode);
    });
  }, [enrolledModules, assessments, filterMode, nowMs, submittedIds]);

  const upcomingCount = useMemo(
    () => moduleEntries.filter((e) => e.isUpcoming).length,
    [moduleEntries]
  );

  const urgentCount = useMemo(
    () =>
      moduleEntries.filter(
        (e) =>
          e.isUpcoming &&
          !e.hasSubmitted &&
          e.targetMs !== null &&
          e.targetMs - nowMs <= 24 * 60 * 60 * 1000
      ).length,
    [moduleEntries, nowMs]
  );

  return (
    <section
      aria-label="Upcoming Deadlines"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Upcoming Deadlines
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live countdown for the nearest scheduled exam or coursework submission across each enrolled module.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'exam', label: 'Exams' },
                { id: 'coursework', label: 'Coursework' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterMode(opt.id)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filterMode === opt.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {enrolledModules.length > 0 && (
            <button
              type="button"
              onClick={onViewAllAssessments}
              className="text-xs font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline whitespace-nowrap shrink-0 px-1"
            >
              All Assessments
            </button>
          )}
        </div>
      </div>

      {enrolledModules.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-2">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No Enrolled Modules Found
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Register for your semester modules to track live exam and coursework submission countdowns here.
          </p>
          <button
            type="button"
            onClick={onSelectCourses}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Select Semester Modules</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Clean Summary Line (Zero-Pill Unboxed Metadata) */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 font-inter tabular-nums">
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white">{enrolledModules.length}</strong>{' '}
              enrolled {enrolledModules.length === 1 ? 'module' : 'modules'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-semibold text-slate-900 dark:text-white">{upcomingCount}</strong>{' '}
              upcoming {upcomingCount === 1 ? 'deadline' : 'deadlines'}
            </span>
            {urgentCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-red-600 dark:text-red-400">
                  {urgentCount} due within 24 hours
                </span>
              </>
            )}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
            {moduleEntries.map((entry) => {
              const { enrollment, nearestAssessment, targetMs, isUpcoming, isOverdue, hasSubmitted } =
                entry;

              let countdownDisplay = '—';
              let statusLabel = 'No Deadline';
              let statusColorClass = 'text-slate-500 dark:text-slate-400';

              if (nearestAssessment && targetMs !== null) {
                const diffSeconds = Math.floor((targetMs - nowMs) / 1000);
                if (isUpcoming && diffSeconds > 0) {
                  countdownDisplay = formatCountdownDuration(diffSeconds);
                  if (hasSubmitted) {
                    statusLabel = 'Submitted';
                    statusColorClass = 'text-emerald-700 dark:text-emerald-400';
                  } else if (diffSeconds <= 24 * 3600) {
                    statusLabel = 'Due Soon (<24h)';
                    statusColorClass = 'text-red-600 dark:text-red-400';
                  } else if (diffSeconds <= 72 * 3600) {
                    statusLabel = 'Approaching';
                    statusColorClass = 'text-amber-700 dark:text-amber-400';
                  } else {
                    statusLabel = 'Scheduled';
                    statusColorClass = 'text-emerald-700 dark:text-emerald-400';
                  }
                } else if (isOverdue) {
                  const elapsedSeconds = Math.max(0, Math.floor((nowMs - targetMs) / 1000));
                  countdownDisplay =
                    elapsedSeconds < 86400
                      ? `Ended ${formatCountdownDuration(elapsedSeconds)} ago`
                      : `Closed ${nearestAssessment.dueDate}`;
                  statusLabel = hasSubmitted ? 'Submitted' : 'Closed';
                  statusColorClass = hasSubmitted
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400';
                }
              }

              return (
                <div
                  key={enrollment.courseId}
                  className="py-3.5 first:pt-3 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-inter font-semibold text-slate-900 dark:text-white">
                        {enrollment.courseCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[260px] text-slate-700 dark:text-slate-300 font-medium">
                        {enrollment.courseTitle}
                      </span>
                      {nearestAssessment && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{formatAssessmentTypeLabel(nearestAssessment.type)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-inter tabular-nums">Due {nearestAssessment.dueDate}</span>
                        </>
                      )}
                    </div>

                    {nearestAssessment ? (
                      <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {nearestAssessment.title}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        No scheduled{' '}
                        {filterMode === 'exam'
                          ? 'exam'
                          : filterMode === 'coursework'
                            ? 'coursework submission'
                            : 'exam or coursework submission'}{' '}
                        for this module yet.
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    {nearestAssessment ? (
                      <>
                        <div className="text-left sm:text-right">
                          <div
                            className={`text-sm font-inter font-bold tabular-nums flex items-center sm:justify-end gap-1.5 ${
                              isUpcoming && !hasSubmitted && targetMs !== null && targetMs - nowMs <= 24 * 3600
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            <Hourglass className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            <span>{countdownDisplay}</span>
                          </div>
                          <div className={`text-[11px] font-semibold inline-flex items-center gap-1 ${statusColorClass}`}>
                            {hasSubmitted ? (
                              <CheckCircle2 className="w-3 h-3 shrink-0" />
                            ) : isUpcoming && targetMs !== null && targetMs - nowMs <= 24 * 3600 ? (
                              <AlertCircle className="w-3 h-3 shrink-0" />
                            ) : (
                              <Clock className="w-3 h-3 shrink-0" />
                            )}
                            <span>{statusLabel}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenAssessment(nearestAssessment)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{hasSubmitted ? 'View Submission' : 'Open'}</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-medium text-slate-400 dark:text-slate-500">
                        None Scheduled
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
