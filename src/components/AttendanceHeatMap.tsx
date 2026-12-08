import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  TrendingDown,
} from 'lucide-react';
import {
  formatDateToIsoLocal,
  type AcademicSemester,
  type AttendanceRecord,
} from '../types/academic';

interface CourseOption {
  id: string;
  code: string;
  title: string;
}

interface AttendanceHeatMapProps {
  records: AttendanceRecord[];
  activeSemester?: AcademicSemester | null;
  courses?: CourseOption[];
  mode?: 'student' | 'faculty';
  title?: string;
  subtitle?: string;
}

interface HeatCellData {
  weekNumber: number;
  dayIndex: number; // 0 = Mon .. 6 = Sun
  dayShort: string;
  isoDate: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
  attended: number;
  rate: number | null;
  courseCodes: string[];
}

interface WeekColumnSummary {
  weekNumber: number;
  total: number;
  attended: number;
  rate: number | null;
}

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

function parseIsoToLocalDate(iso: string): Date | null {
  const m = (iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function jsDayToMonZeroIndex(jsDay: number): number {
  return jsDay === 0 ? 6 : jsDay - 1;
}

function addDaysIso(startDate: Date, offsetDays: number): string {
  const dt = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate() + offsetDays
  );
  return formatDateToIsoLocal(dt);
}

function getHeatTileClass(rate: number | null, total: number, isSelected: boolean): string {
  const ring = isSelected
    ? 'ring-2 ring-slate-900 dark:ring-white ring-offset-1 ring-offset-white dark:ring-offset-slate-950'
    : '';

  if (total === 0 || rate === null) {
    return `bg-slate-100 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/60 hover:border-slate-400 dark:hover:border-slate-500 ${ring}`;
  }
  if (rate >= 80) {
    return `bg-emerald-600 dark:bg-emerald-500 border border-emerald-700/30 dark:border-emerald-400/30 hover:brightness-110 ${ring}`;
  }
  if (rate >= 65) {
    return `bg-emerald-400 dark:bg-emerald-600/80 border border-emerald-500/30 dark:border-emerald-400/20 hover:brightness-105 ${ring}`;
  }
  if (rate >= 50) {
    return `bg-amber-400 dark:bg-amber-500 border border-amber-500/30 dark:border-amber-400/30 hover:brightness-105 ${ring}`;
  }
  if (rate > 0) {
    return `bg-rose-400 dark:bg-rose-500/85 border border-rose-500/30 dark:border-rose-400/30 hover:brightness-105 ${ring}`;
  }
  return `bg-red-600 dark:bg-red-500 border border-red-700/30 dark:border-red-400/30 hover:brightness-110 ${ring}`;
}

function getIntensityBandLabel(rate: number | null, total: number): {
  label: string;
  colorClass: string;
} {
  if (total === 0 || rate === null) {
    return { label: 'No Class Recorded', colorClass: 'text-slate-500 dark:text-slate-400' };
  }
  if (rate >= 80) {
    return { label: 'High Attendance', colorClass: 'text-emerald-700 dark:text-emerald-400' };
  }
  if (rate >= 65) {
    return { label: 'Good Attendance', colorClass: 'text-emerald-700 dark:text-emerald-400' };
  }
  if (rate >= 50) {
    return { label: 'Moderate Attendance', colorClass: 'text-amber-700 dark:text-amber-400' };
  }
  if (rate > 0) {
    return { label: 'Low Attendance (<50%)', colorClass: 'text-rose-700 dark:text-rose-400' };
  }
  return { label: 'Missed (0%)', colorClass: 'text-red-700 dark:text-red-400' };
}

export function AttendanceHeatMap({
  records,
  activeSemester = null,
  courses = [],
  mode = 'student',
  title = 'Semester Attendance Heat Map',
  subtitle,
}: AttendanceHeatMapProps) {
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all');
  const [pinnedCellKey, setPinnedCellKey] = useState<string | null>(null);
  const [hoveredCellKey, setHoveredCellKey] = useState<string | null>(null);

  const availableCourses = useMemo(() => {
    if (courses.length > 0) return courses;
    const map = new Map<string, CourseOption>();
    for (const r of records) {
      if (!map.has(r.courseId)) {
        map.set(r.courseId, {
          id: r.courseId,
          code: r.courseCode,
          title: r.courseCode,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.code.localeCompare(b.code));
  }, [courses, records]);

  const filteredRecords = useMemo(() => {
    if (selectedCourseId === 'all') return records;
    return records.filter((r) => r.courseId === selectedCourseId);
  }, [records, selectedCourseId]);

  const { weekCount, cellsByKey, weekSummaries, peakWeek, lowWeek, overallStats } = useMemo(() => {
    const semStart = activeSemester?.startDate ? parseIsoToLocalDate(activeSemester.startDate) : null;
    const semEnd = activeSemester?.endDate ? parseIsoToLocalDate(activeSemester.endDate) : null;

    let derivedWeeksFromSemester = 12;
    if (semStart && semEnd && semEnd.getTime() >= semStart.getTime()) {
      const diffDays = Math.floor((semEnd.getTime() - semStart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      derivedWeeksFromSemester = Math.min(20, Math.max(8, Math.ceil(diffDays / 7)));
    }

    let maxRecordWeek = 0;
    for (const r of filteredRecords) {
      if (r.weekNumber > maxRecordWeek && r.weekNumber <= 24) {
        maxRecordWeek = r.weekNumber;
      }
    }

    const totalWeeks = Math.min(24, Math.max(derivedWeeksFromSemester, maxRecordWeek));

    // Align base Monday of Week 1 when semester start is defined
    const week1Monday = semStart
      ? new Date(
          semStart.getFullYear(),
          semStart.getMonth(),
          semStart.getDate() - jsDayToMonZeroIndex(semStart.getDay())
        )
      : null;

    const bucketMap = new Map<string, AttendanceRecord[]>();
    for (const rec of filteredRecords) {
      const wk = Math.max(1, Math.min(totalWeeks, rec.weekNumber || 1));
      const dt = parseIsoToLocalDate(rec.sessionDate);
      const dayIdx = dt ? jsDayToMonZeroIndex(dt.getDay()) : 0;
      const key = `${wk}_${dayIdx}`;
      const list = bucketMap.get(key) || [];
      list.push(rec);
      bucketMap.set(key, list);
    }

    const cellMap = new Map<string, HeatCellData>();
    const wkSummaries: WeekColumnSummary[] = [];

    for (let wk = 1; wk <= totalWeeks; wk++) {
      let wkTotal = 0;
      let wkAttended = 0;

      for (let dIdx = 0; dIdx < 7; dIdx++) {
        const key = `${wk}_${dIdx}`;
        const list = bucketMap.get(key) || [];
        const present = list.filter((i) => i.status === 'present').length;
        const late = list.filter((i) => i.status === 'late').length;
        const absent = list.filter((i) => i.status === 'absent').length;
        const excused = list.filter((i) => i.status === 'excused').length;
        const total = list.length;
        const attended = present + late + excused;
        const rate = total > 0 ? Math.round((attended / total) * 100) : null;

        const isoDate =
          list[0]?.sessionDate?.slice(0, 10) ||
          (week1Monday ? addDaysIso(week1Monday, (wk - 1) * 7 + dIdx) : '');

        const courseCodes = Array.from(new Set(list.map((i) => i.courseCode))).sort();

        cellMap.set(key, {
          weekNumber: wk,
          dayIndex: dIdx,
          dayShort: WEEKDAY_SHORT[dIdx],
          isoDate,
          present,
          late,
          absent,
          excused,
          total,
          attended,
          rate,
          courseCodes,
        });

        wkTotal += total;
        wkAttended += attended;
      }

      wkSummaries.push({
        weekNumber: wk,
        total: wkTotal,
        attended: wkAttended,
        rate: wkTotal > 0 ? Math.round((wkAttended / wkTotal) * 100) : null,
      });
    }

    const activeWeeks = wkSummaries.filter((w) => w.total > 0 && w.rate !== null);
    let best: WeekColumnSummary | null = null;
    let lowest: WeekColumnSummary | null = null;
    for (const w of activeWeeks) {
      if (!best || (w.rate ?? 0) > (best.rate ?? 0)) best = w;
      if (!lowest || (w.rate ?? 100) < (lowest.rate ?? 100)) lowest = w;
    }

    const totalSessions = filteredRecords.length;
    const attendedSessions = filteredRecords.filter((r) => r.status !== 'absent').length;
    const meanRate = totalSessions > 0 ? Math.round((attendedSessions / totalSessions) * 100) : null;

    return {
      weekCount: totalWeeks,
      cellsByKey: cellMap,
      weekSummaries: wkSummaries,
      peakWeek: best,
      lowWeek: lowest,
      overallStats: {
        totalSessions,
        attendedSessions,
        meanRate,
        activeWeeksCount: activeWeeks.length,
      },
    };
  }, [filteredRecords, activeSemester]);

  const activeCellKey = pinnedCellKey || hoveredCellKey;
  const activeCell = activeCellKey ? cellsByKey.get(activeCellKey) || null : null;

  const resolvedSubtitle =
    subtitle ||
    (mode === 'faculty'
      ? 'Visual semester attendance intensity across weeks and weekdays to pinpoint high-engagement stretches and low-attendance dips.'
      : 'Highlights periods of high attendance streaks and low-attendance weeks across your active semester.');

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 p-4 sm:p-5 space-y-4">
      {/* Header + Course Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400 shrink-0" />
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{resolvedSubtitle}</p>
        </div>

        {availableCourses.length > 1 && (
          <select
            aria-label="Filter attendance heat map by course unit"
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value);
              setPinnedCellKey(null);
            }}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 shrink-0"
          >
            <option value="all">All Modules ({records.length} records)</option>
            {availableCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Zero-Pill Semester Insights Bar */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-inter tabular-nums text-slate-600 dark:text-slate-400">
        <span>
          Semester Mean:{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">
            {overallStats.meanRate !== null ? `${overallStats.meanRate}%` : '—'}
          </strong>{' '}
          ({overallStats.attendedSessions}/{overallStats.totalSessions} records)
        </span>
        {peakWeek && (
          <>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                Peak Period: Wk {peakWeek.weekNumber} ({peakWeek.rate}%)
              </span>
            </span>
          </>
        )}
        {lowWeek && (
          <>
            <span aria-hidden="true">·</span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                (lowWeek.rate ?? 100) < 50
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {(lowWeek.rate ?? 100) < 50 ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                Lowest Period: Wk {lowWeek.weekNumber} ({lowWeek.rate}%)
              </span>
            </span>
          </>
        )}
      </div>

      {/* Heat Map Matrix (Rows: Mon-Sun, Columns: Semester Weeks 1..N) */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* Week Column Headers */}
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-9 shrink-0 text-[10px] font-medium text-slate-400 dark:text-slate-500">
              Day
            </div>
            <div
              className="grid gap-1.5 flex-1"
              style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(26px, 1fr))` }}
            >
              {weekSummaries.map((w) => {
                const isLow = w.rate !== null && w.rate < 50;
                const isHigh = w.rate !== null && w.rate >= 80;
                return (
                  <div
                    key={`wk_hdr_${w.weekNumber}`}
                    className={`text-center text-[10px] font-inter tabular-nums font-medium ${
                      isLow
                        ? 'text-red-600 dark:text-red-400 font-bold'
                        : isHigh
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    W{w.weekNumber}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Weekday Rows */}
          <div className="space-y-1.5">
            {WEEKDAY_SHORT.map((dayLabel, dayIndex) => (
              <div key={dayLabel} className="flex items-center gap-1.5">
                <div className="w-9 shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {dayLabel}
                </div>
                <div
                  className="grid gap-1.5 flex-1"
                  style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(26px, 1fr))` }}
                >
                  {weekSummaries.map((wk) => {
                    const key = `${wk.weekNumber}_${dayIndex}`;
                    const cell = cellsByKey.get(key);
                    const isSelected = activeCellKey === key;
                    const rate = cell?.rate ?? null;
                    const total = cell?.total ?? 0;
                    const ariaText = cell
                      ? `${cell.isoDate || dayLabel} (Week ${wk.weekNumber}): ${
                          total > 0
                            ? `${rate}% attendance (${cell.attended}/${total} attended)`
                            : 'No attendance recorded'
                        }`
                      : `Week ${wk.weekNumber} ${dayLabel}: No attendance recorded`;

                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={ariaText}
                        onMouseEnter={() => setHoveredCellKey(key)}
                        onMouseLeave={() => setHoveredCellKey(null)}
                        onClick={() =>
                          setPinnedCellKey((prev) => (prev === key ? null : key))
                        }
                        className={`h-6 sm:h-7 w-full rounded-sm transition-all flex items-center justify-center text-[10px] font-inter tabular-nums font-semibold cursor-pointer ${getHeatTileClass(
                          rate,
                          total,
                          isSelected
                        )} ${
                          total > 0 && rate !== null
                            ? rate >= 50 && rate < 65
                              ? 'text-slate-950'
                              : 'text-white'
                            : 'text-transparent'
                        }`}
                      >
                        {total > 0 && rate !== null ? `${rate}` : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Weekly Period Summary Strip */}
          <div className="flex items-center gap-1.5 mt-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <div className="w-9 shrink-0 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              Wk %
            </div>
            <div
              className="grid gap-1.5 flex-1"
              style={{ gridTemplateColumns: `repeat(${weekCount}, minmax(26px, 1fr))` }}
            >
              {weekSummaries.map((w) => (
                <div
                  key={`wk_pct_${w.weekNumber}`}
                  className={`text-center text-[10px] font-inter tabular-nums font-semibold ${
                    w.rate === null
                      ? 'text-slate-400 dark:text-slate-600'
                      : w.rate >= 80
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : w.rate >= 50
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {w.rate !== null ? `${w.rate}%` : '—'}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Legend & Selected Cell Inspector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[11px] text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-slate-100 dark:bg-slate-800/70 border border-slate-300 dark:border-slate-700 inline-block" />
            <span>No Class</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-red-600 dark:bg-red-500 inline-block" />
            <span>Missed (0%)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-rose-400 dark:bg-rose-500/85 inline-block" />
            <span>Low (&lt;50%)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-amber-400 dark:bg-amber-500 inline-block" />
            <span>Moderate (50–64%)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-emerald-400 dark:bg-emerald-600/80 inline-block" />
            <span>Good (65–79%)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-emerald-600 dark:bg-emerald-500 inline-block" />
            <span>High (≥80%)</span>
          </span>
        </div>

        <div className="text-xs font-inter tabular-nums text-slate-700 dark:text-slate-300">
          {activeCell ? (
            (() => {
              const band = getIntensityBandLabel(activeCell.rate, activeCell.total);
              return (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    Week {activeCell.weekNumber} · {activeCell.dayShort}
                    {activeCell.isoDate ? ` (${activeCell.isoDate})` : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className={`font-semibold ${band.colorClass}`}>
                    {activeCell.total > 0 && activeCell.rate !== null
                      ? `${activeCell.rate}% (${band.label})`
                      : band.label}
                  </span>
                  {activeCell.total > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {activeCell.present}P / {activeCell.late}L / {activeCell.absent}A
                        {activeCell.excused > 0 ? ` / ${activeCell.excused}E` : ''}
                      </span>
                      {activeCell.courseCodes.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {activeCell.courseCodes.join(', ')}
                          </span>
                        </>
                      )}
                    </>
                  )}
                </div>
              );
            })()
          ) : (
            <span className="text-slate-500 dark:text-slate-400 font-sans">
              {overallStats.totalSessions === 0
                ? 'Hover or click any day tile once attendance records are logged.'
                : 'Hover or click any day tile to inspect exact attendance details.'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
