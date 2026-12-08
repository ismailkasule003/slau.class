import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import type { CurrentWeekAttendanceSummary } from './WeeklyAttendanceChart';

export interface AttendanceSummaryProps {
  summary: CurrentWeekAttendanceSummary | null;
  overallRate: number | null;
  totalRecordsCount: number;
  onSelectCourses?: () => void;
}

interface AttendanceStatusMeta {
  label: string;
  detail: string;
  textClass: string;
  barClass: string;
  trackClass: string;
  icon: React.ReactNode;
}

export function AttendanceSummary({
  summary,
  overallRate,
  totalRecordsCount,
  onSelectCourses,
}: AttendanceSummaryProps) {
  const scheduledCount = summary?.scheduledCount ?? 0;
  const completedCount = summary?.completedCount ?? 0;
  const attendedCount = summary?.attendedCount ?? 0;
  const missedCount = summary?.missedCount ?? 0;
  const upcomingCount = Math.max(0, scheduledCount - completedCount);

  const weeklyRate =
    summary && completedCount > 0
      ? summary.rate
      : completedCount === 0 && totalRecordsCount > 0 && overallRate !== null
        ? overallRate
        : 0;

  const statusMeta: AttendanceStatusMeta = (() => {
    if (scheduledCount === 0 && totalRecordsCount === 0) {
      return {
        label: 'No Modules Scheduled',
        detail: 'Select your semester modules to begin tracking weekly lecture attendance.',
        textClass: 'text-slate-600 dark:text-slate-400',
        barClass: 'bg-slate-400 dark:bg-slate-600',
        trackClass: 'bg-slate-100 dark:bg-slate-800',
        icon: <BookOpen className="w-4 h-4 shrink-0" />,
      };
    }

    if (completedCount === 0) {
      return {
        label: 'Pending First Session',
        detail: `${scheduledCount} lecture${scheduledCount === 1 ? '' : 's'} scheduled this week. Attendance updates automatically once classes run.`,
        textClass: 'text-slate-700 dark:text-slate-300',
        barClass: 'bg-slate-400 dark:bg-slate-600',
        trackClass: 'bg-slate-100 dark:bg-slate-800',
        icon: <Clock className="w-4 h-4 shrink-0" />,
      };
    }

    if (weeklyRate === 0) {
      return {
        label: 'No Classes Attended (0%)',
        detail: `${missedCount} completed lecture${missedCount === 1 ? '' : 's'} this week without an attendance record.`,
        textClass: 'text-red-600 dark:text-red-400',
        barClass: 'bg-red-600 dark:bg-red-500',
        trackClass: 'bg-red-100 dark:bg-red-950/50',
        icon: <AlertCircle className="w-4 h-4 shrink-0" />,
      };
    }

    if (weeklyRate < 50) {
      return {
        label: 'Critical — Below 50%',
        detail: `${attendedCount} of ${completedCount} completed lecture${completedCount === 1 ? '' : 's'} attended this week.`,
        textClass: 'text-red-600 dark:text-red-400',
        barClass: 'bg-red-600 dark:bg-red-500',
        trackClass: 'bg-red-100 dark:bg-red-950/50',
        icon: <AlertCircle className="w-4 h-4 shrink-0" />,
      };
    }

    if (weeklyRate < 75) {
      return {
        label: 'Needs Attention',
        detail: `${attendedCount} of ${completedCount} completed lecture${completedCount === 1 ? '' : 's'} attended this week (target 75%).`,
        textClass: 'text-amber-700 dark:text-amber-400',
        barClass: 'bg-amber-500 dark:bg-amber-400',
        trackClass: 'bg-amber-100 dark:bg-amber-950/40',
        icon: <AlertTriangle className="w-4 h-4 shrink-0" />,
      };
    }

    return {
      label: 'On Track',
      detail: `${attendedCount} of ${completedCount} completed lecture${completedCount === 1 ? '' : 's'} attended this week.`,
      textClass: 'text-emerald-700 dark:text-emerald-400',
      barClass: 'bg-emerald-600 dark:bg-emerald-500',
      trackClass: 'bg-emerald-100 dark:bg-emerald-950/40',
      icon: <CheckCircle2 className="w-4 h-4 shrink-0" />,
    };
  })();

  return (
    <section
      aria-label="Attendance Summary"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Attendance Summary
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {summary ? `Week ${summary.week} Weekly Lecture Attendance` : 'Weekly Lecture Attendance'}
          </p>
        </div>

        <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.textClass}`}>
          {statusMeta.icon}
          <span>{statusMeta.label}</span>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <span className="text-3xl font-bold font-inter tabular-nums text-slate-900 dark:text-white">
              {weeklyRate}%
            </span>
            <span className="text-xs text-slate-600 dark:text-slate-400">
              {statusMeta.detail}
            </span>
          </div>

          {scheduledCount === 0 && onSelectCourses && (
            <button
              type="button"
              onClick={onSelectCourses}
              className="text-xs font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline whitespace-nowrap"
            >
              Select Modules
            </button>
          )}
        </div>

        <div
          role="progressbar"
          aria-label="Weekly lecture attendance percentage"
          aria-valuenow={weeklyRate}
          aria-valuemin={0}
          aria-valuemax={100}
          className={`w-full h-3 rounded-full overflow-hidden ${statusMeta.trackClass}`}
        >
          <div
            className={`h-full rounded-full transition-[width] duration-500 ${statusMeta.barClass}`}
            style={{ width: `${Math.min(100, Math.max(0, weeklyRate))}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] font-inter tabular-nums text-slate-400 dark:text-slate-500">
          <span>0%</span>
          <span>50%</span>
          <span>75% Target</span>
          <span>100%</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Attended This Week</div>
          <div className="text-sm font-semibold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
            {attendedCount}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Missed This Week</div>
          <div className="text-sm font-semibold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
            {missedCount}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Remaining Lectures</div>
          <div className="text-sm font-semibold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
            {upcomingCount}
          </div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">Term Average</div>
          <div className="text-sm font-semibold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
            {overallRate !== null ? `${overallRate}%` : '—'}
          </div>
        </div>
      </div>

      {completedCount > 0 && weeklyRate < 50 && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Automatic in-portal attendance alert triggered: your Week {summary?.week ?? 1} attendance dropped to{' '}
            <span className="font-inter font-semibold tabular-nums">{weeklyRate}%</span> (below the 50% threshold). Check the Notifications bell in the top bar for details.
          </span>
        </div>
      )}
    </section>
  );
}
