import React, { useEffect, useMemo } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  X,
} from 'lucide-react';
import {
  formatSafeDate,
  formatTimestampClock,
  parseScheduleTimeRange,
  type AttendanceRecord,
  type CourseUnit,
} from '../types/academic';
import { StudentAvatar } from './StudentAvatar';

export interface StudentAttendanceHistoryTarget {
  studentUid: string;
  studentName: string;
  studentRegNumber: string;
  studentPhotoUrl?: string;
  course: CourseUnit;
}

interface StudentAttendanceHistoryModalProps {
  target: StudentAttendanceHistoryTarget;
  records: AttendanceRecord[];
  onClose: () => void;
}

function parseClockToMinutes(clock: string): number | null {
  const m = clock.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mins = Number(m[2]);
  if (Number.isNaN(h) || Number.isNaN(mins) || h < 0 || h > 23 || mins < 0 || mins > 59) return null;
  return h * 60 + mins;
}

export function StudentAttendanceHistoryModal({
  target,
  records,
  onClose,
}: StudentAttendanceHistoryModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const scheduleRange = useMemo(
    () => parseScheduleTimeRange(target.course.scheduleTime),
    [target.course.scheduleTime]
  );

  const courseRecords = useMemo(() => {
    return records
      .filter((r) => r.courseId === target.course.id && r.studentUid === target.studentUid)
      .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  }, [records, target.course.id, target.studentUid]);

  const stats = useMemo(() => {
    const total = courseRecords.length;
    const present = courseRecords.filter((r) => r.status === 'present').length;
    const late = courseRecords.filter((r) => r.status === 'late').length;
    const absent = courseRecords.filter((r) => r.status === 'absent').length;
    const excused = courseRecords.filter((r) => r.status === 'excused').length;
    const earlyDepartures = courseRecords.filter((r) => {
      if (!r.departureTime) return false;
      if (!scheduleRange) return true;
      const depMins = parseClockToMinutes(r.departureTime);
      return depMins !== null && depMins < scheduleRange.endMinutes;
    }).length;
    const attended = present + late + excused;
    const rate = total > 0 ? Math.round((attended / total) * 100) : null;
    return { total, present, late, absent, excused, earlyDepartures, rate };
  }, [courseRecords, scheduleRange]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="student-att-history-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <StudentAvatar
              name={target.studentName}
              photoUrl={target.studentPhotoUrl}
              size="lg"
            />
            <div className="min-w-0">
              <div className="text-xs font-inter text-slate-500 dark:text-slate-400 truncate">
                {target.studentRegNumber} · {target.course.code} — {target.course.title}
              </div>
              <h2
                id="student-att-history-title"
                className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 truncate"
              >
                {target.studentName} — Course Attendance History
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Scheduled: {target.course.scheduleDay}{' '}
                <span className="font-inter tabular-nums">{target.course.scheduleTime}</span> · {target.course.room}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close attendance history"
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 px-5 py-3.5 bg-slate-50/70 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 text-xs">
          <div>
            <div className="text-slate-500 dark:text-slate-400">Rate</div>
            <div className="text-sm font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.rate !== null ? `${stats.rate}%` : '—'}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Sessions</div>
            <div className="text-sm font-semibold font-inter tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.total}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Present</div>
            <div className="text-sm font-semibold font-inter tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
              {stats.present}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Late</div>
            <div className="text-sm font-semibold font-inter tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
              {stats.late}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Early Left</div>
            <div className="text-sm font-semibold font-inter tabular-nums text-amber-700 dark:text-amber-400 mt-0.5">
              {stats.earlyDepartures}
            </div>
          </div>
          <div>
            <div className="text-slate-500 dark:text-slate-400">Absent</div>
            <div className="text-sm font-semibold font-inter tabular-nums text-red-600 dark:text-red-400 mt-0.5">
              {stats.absent}
            </div>
          </div>
        </div>

        {/* Chronological Session History */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {courseRecords.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <Clock className="w-6 h-6 text-slate-400 mx-auto mb-2" />
              <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                No Attendance History Recorded Yet
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Session records, Zoom live check-ins, late arrival timestamps, and early departures for {target.course.code} will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {courseRecords.map((rec) => {
                const fallbackRecordedClock = formatTimestampClock(rec.createdAt) || formatTimestampClock(rec.updatedAt);
                const resolvedArrival = rec.arrivalTime || (rec.status === 'late' ? fallbackRecordedClock : '');
                const arrivalMinutes = resolvedArrival ? parseClockToMinutes(resolvedArrival) : null;
                const minutesLate =
                  arrivalMinutes !== null && scheduleRange
                    ? Math.max(0, arrivalMinutes - scheduleRange.startMinutes)
                    : null;

                const resolvedDeparture = rec.departureTime || '';
                const departureMinutes = resolvedDeparture ? parseClockToMinutes(resolvedDeparture) : null;
                const minutesEarly =
                  departureMinutes !== null && scheduleRange
                    ? Math.max(0, scheduleRange.endMinutes - departureMinutes)
                    : null;

                const isLateArrival = rec.status === 'late' || (minutesLate !== null && minutesLate > 0);
                const isEarlyDeparture = Boolean(
                  resolvedDeparture && (minutesEarly === null || minutesEarly > 0)
                );

                return (
                  <div key={rec.id} className="p-4 bg-white dark:bg-slate-900 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-inter tabular-nums text-slate-600 dark:text-slate-300">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          {rec.sessionDate}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>Week {rec.weekNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {rec.checkInMethod === 'zoom_live' ? 'Live Zoom' : 'Lecturer Roll'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {rec.status === 'absent' ? (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Absent</span>
                          </span>
                        ) : rec.status === 'late' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Late Arrival</span>
                          </span>
                        ) : rec.status === 'excused' ? (
                          <span className="text-slate-600 dark:text-slate-300">Excused</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Present</span>
                          </span>
                        )}
                        <span className="font-inter tabular-nums text-slate-400">
                          · {rec.participationPoints}% Partic.
                        </span>
                      </div>
                    </div>

                    {/* Arrival & Departure Timestamps */}
                    {(resolvedArrival || resolvedDeparture || fallbackRecordedClock) && (
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-inter tabular-nums pt-0.5">
                        {resolvedArrival && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isLateArrival
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <LogIn className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isLateArrival ? 'Late Arrival:' : 'Checked In:'} {resolvedArrival}
                              {minutesLate !== null && minutesLate > 0 && scheduleRange
                                ? ` (+${minutesLate}m after ${scheduleRange.startLabel})`
                                : ''}
                            </span>
                          </span>
                        )}

                        {resolvedDeparture && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isEarlyDeparture
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <LogOut className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {isEarlyDeparture ? 'Early Departure:' : 'Departed:'} {resolvedDeparture}
                              {minutesEarly !== null && minutesEarly > 0 && scheduleRange
                                ? ` (${minutesEarly}m before ${scheduleRange.endLabel})`
                                : ''}
                            </span>
                          </span>
                        )}

                        {!resolvedArrival && !resolvedDeparture && fallbackRecordedClock && (
                          <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              Recorded {formatSafeDate(rec.updatedAt || rec.createdAt)} at {fallbackRecordedClock}
                            </span>
                          </span>
                        )}
                      </div>
                    )}

                    {rec.notes && (
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        Note: {rec.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
