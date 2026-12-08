import React, { useMemo, useState } from 'react';
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import type {
  AcademicSemester,
  CourseUnit,
  Enrollment,
  GradeRecord,
} from '../types/academic';

interface GradeAnalyticsProps {
  grades: GradeRecord[];
  courses: CourseUnit[];
  enrollments: Enrollment[];
  academicSemesters: AcademicSemester[];
  activeSemesterName?: string;
}

interface SemesterGradePoint {
  key: string;
  semesterName: string;
  sortKey: string;
  averagePercent: number;
  averageParticipation: number;
  highestPercent: number;
  lowestPercent: number;
  assessmentsCount: number;
  courseCount: number;
  letterGrade: string;
  deltaFromPrev: number | null;
  records: Array<GradeRecord & { percent: number }>;
}

function getLetterGrade(pct: number): string {
  if (pct >= 80) return 'A';
  if (pct >= 75) return 'B+';
  if (pct >= 70) return 'B';
  if (pct >= 65) return 'C+';
  if (pct >= 60) return 'C';
  if (pct >= 55) return 'D+';
  if (pct >= 50) return 'D';
  return 'F';
}

function inferSemesterSortKey(
  semesterName: string,
  semRecord: AcademicSemester | undefined
): string {
  if (semRecord?.startDate) {
    return `0_${semRecord.startDate}`;
  }
  const yearMatch = semesterName.match(/\b(20\d{2}|19\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : '9999';
  const lower = semesterName.toLowerCase();
  let termWeight = '5';
  if (lower.includes('spring') || lower.includes('sem 1') || lower.includes('semester 1') || lower.includes('jan')) {
    termWeight = '1';
  } else if (lower.includes('summer') || lower.includes('may')) {
    termWeight = '2';
  } else if (lower.includes('fall') || lower.includes('autumn') || lower.includes('sem 2') || lower.includes('semester 2') || lower.includes('aug') || lower.includes('sep')) {
    termWeight = '3';
  }
  return `1_${year}_${termWeight}_${lower}`;
}

export function GradeAnalytics({
  grades,
  courses,
  enrollments,
  academicSemesters,
  activeSemesterName = 'Current Semester',
}: GradeAnalyticsProps) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const semesterSeries = useMemo<SemesterGradePoint[]>(() => {
    if (grades.length === 0) return [];

    const courseSemById = new Map<string, string>();
    for (const c of courses) {
      if (c.semester?.trim()) courseSemById.set(c.id, c.semester.trim());
    }
    for (const e of enrollments) {
      if (!courseSemById.has(e.courseId) && e.semester?.trim()) {
        courseSemById.set(e.courseId, e.semester.trim());
      }
    }

    const semByLower = new Map<string, AcademicSemester>();
    for (const s of academicSemesters) {
      semByLower.set(s.name.trim().toLowerCase(), s);
    }

    const grouped = new Map<
      string,
      {
        name: string;
        semRecord: AcademicSemester | undefined;
        records: Array<GradeRecord & { percent: number }>;
      }
    >();

    for (const g of grades) {
      const resolvedSem = (courseSemById.get(g.courseId) || activeSemesterName || 'Current Semester').trim();
      const key = resolvedSem.toLowerCase();
      const semRec = semByLower.get(key);
      const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;

      if (!grouped.has(key)) {
        grouped.set(key, {
          name: semRec?.name || resolvedSem,
          semRecord: semRec,
          records: [],
        });
      }
      grouped.get(key)!.records.push({ ...g, percent: pct });
    }

    const sorted = Array.from(grouped.entries())
      .map(([key, bucket]) => {
        const count = bucket.records.length;
        const avg = Math.round(
          bucket.records.reduce((sum, r) => sum + r.percent, 0) / Math.max(1, count)
        );
        const avgPart = Math.round(
          bucket.records.reduce((sum, r) => sum + (r.participationScore || 0), 0) / Math.max(1, count)
        );
        const highest = Math.max(...bucket.records.map((r) => r.percent));
        const lowest = Math.min(...bucket.records.map((r) => r.percent));
        const uniqueCourses = new Set(bucket.records.map((r) => r.courseCode)).size;

        return {
          key,
          semesterName: bucket.name,
          sortKey: inferSemesterSortKey(bucket.name, bucket.semRecord),
          averagePercent: avg,
          averageParticipation: avgPart,
          highestPercent: highest,
          lowestPercent: lowest,
          assessmentsCount: count,
          courseCount: uniqueCourses,
          letterGrade: getLetterGrade(avg),
          deltaFromPrev: null as number | null,
          records: bucket.records,
        };
      })
      .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

    for (let i = 1; i < sorted.length; i++) {
      sorted[i].deltaFromPrev = sorted[i].averagePercent - sorted[i - 1].averagePercent;
    }

    return sorted;
  }, [grades, courses, enrollments, academicSemesters, activeSemesterName]);

  const activePoint = useMemo(() => {
    if (semesterSeries.length === 0) return null;
    if (selectedKey) {
      return semesterSeries.find((s) => s.key === selectedKey) || semesterSeries[semesterSeries.length - 1];
    }
    return semesterSeries[semesterSeries.length - 1];
  }, [semesterSeries, selectedKey]);

  const overallAverage = useMemo(() => {
    if (grades.length === 0) return null;
    return Math.round(
      grades.reduce((acc, g) => acc + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0) /
        grades.length
    );
  }, [grades]);

  const latestDelta =
    semesterSeries.length >= 2
      ? semesterSeries[semesterSeries.length - 1].averagePercent -
        semesterSeries[semesterSeries.length - 2].averagePercent
      : null;

  const chartWidth = Math.max(540, semesterSeries.length * 140);
  const chartHeight = 220;
  const padLeft = 42;
  const padRight = 28;
  const padTop = 24;
  const padBottom = 42;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const coordinates = useMemo(() => {
    const count = semesterSeries.length;
    if (count === 0) return [];
    return semesterSeries.map((pt, idx) => {
      const cx =
        count === 1
          ? padLeft + plotW / 2
          : padLeft + (idx * plotW) / Math.max(1, count - 1);
      const cy = padTop + plotH * (1 - pt.averagePercent / 100);
      return { ...pt, cx, cy };
    });
  }, [semesterSeries, padLeft, plotW, padTop, plotH]);

  const polylinePoints = coordinates.map((c) => `${c.cx},${c.cy}`).join(' ');
  const areaPath =
    coordinates.length > 1
      ? `M ${coordinates[0].cx},${padTop + plotH} ${coordinates
          .map((c) => `L ${c.cx},${c.cy}`)
          .join(' ')} L ${coordinates[coordinates.length - 1].cx},${padTop + plotH} Z`
      : '';

  return (
    <section
      aria-label="Grade Analytics"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Grade Analytics
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Semester-over-semester academic progression plotted from graded coursework, quizzes, and examinations.
          </p>
        </div>

        {overallAverage !== null && (
          <div className="flex flex-wrap items-center gap-4 text-xs font-inter tabular-nums">
            <div className="text-right">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Cumulative Average</div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {overallAverage}% ({getLetterGrade(overallAverage)})
              </div>
            </div>
            {latestDelta !== null && (
              <div className="pl-4 border-l border-slate-200 dark:border-slate-800 text-right">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Term Trend</div>
                <div
                  className={`inline-flex items-center gap-1 text-sm font-bold ${
                    latestDelta > 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : latestDelta < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {latestDelta > 0 ? (
                    <TrendingUp className="w-3.5 h-3.5" />
                  ) : latestDelta < 0 ? (
                    <TrendingDown className="w-3.5 h-3.5" />
                  ) : (
                    <Minus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {latestDelta > 0 ? `+${latestDelta}%` : `${latestDelta}%`}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {semesterSeries.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-1.5">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No Multi-Semester Grade History Yet
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Your semester grade progression line chart populates automatically as lecturers post coursework, quiz, and exam marks across terms.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full min-w-[460px] h-56 select-none"
              role="img"
              aria-label="Line chart of student grade progression across semesters"
            >
              <defs>
                <linearGradient id="gradeProgressionFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9E0B1E" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#9E0B1E" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {[0, 25, 50, 75, 100].map((pct) => {
                const y = padTop + plotH * (1 - pct / 100);
                return (
                  <g key={pct}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-slate-800"
                      strokeWidth="1"
                      strokeDasharray={pct === 0 ? undefined : '3 3'}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-inter tabular-nums"
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}

              {coordinates.length === 1 && (
                <line
                  x1={padLeft}
                  y1={coordinates[0].cy}
                  x2={chartWidth - padRight}
                  y2={coordinates[0].cy}
                  className="stroke-[#9E0B1E]/35 dark:stroke-rose-400/35"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}

              {areaPath && <path d={areaPath} fill="url(#gradeProgressionFill)" />}

              {coordinates.length > 1 && (
                <polyline
                  fill="none"
                  points={polylinePoints}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-[#9E0B1E] dark:stroke-rose-400"
                />
              )}

              {coordinates.map((pt) => {
                const isSelected = activePoint?.key === pt.key;
                const labelText =
                  pt.semesterName.length > 18
                    ? `${pt.semesterName.slice(0, 17)}…`
                    : pt.semesterName;

                return (
                  <g
                    key={pt.key}
                    onMouseEnter={() => setSelectedKey(pt.key)}
                    onClick={() => setSelectedKey(pt.key)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <line
                        x1={pt.cx}
                        y1={padTop}
                        x2={pt.cx}
                        y2={padTop + plotH}
                        className="stroke-slate-300 dark:stroke-slate-700"
                        strokeWidth="1"
                        strokeDasharray="2 2"
                      />
                    )}
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={14}
                      fill="transparent"
                    />
                    <circle
                      cx={pt.cx}
                      cy={pt.cy}
                      r={isSelected ? 6 : 4.5}
                      strokeWidth="2.5"
                      className={
                        isSelected
                          ? 'fill-[#9E0B1E] dark:fill-rose-400 stroke-white dark:stroke-slate-900'
                          : 'fill-white dark:fill-slate-900 stroke-[#9E0B1E] dark:stroke-rose-400'
                      }
                    />
                    <text
                      x={pt.cx}
                      y={pt.cy - 11}
                      textAnchor="middle"
                      className="fill-slate-900 dark:fill-white text-[11px] font-semibold font-inter tabular-nums"
                    >
                      {pt.averagePercent}%
                    </text>
                    <text
                      x={pt.cx}
                      y={chartHeight - 14}
                      textAnchor="middle"
                      className={`text-[11px] font-inter ${
                        isSelected
                          ? 'fill-slate-900 dark:fill-white font-semibold'
                          : 'fill-slate-500 dark:fill-slate-400'
                      }`}
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activePoint && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {activePoint.semesterName}
                  </span>
                  <span className="font-inter tabular-nums text-slate-500 dark:text-slate-400">
                    {activePoint.assessmentsCount} Graded Item(s) · {activePoint.courseCount} Module(s)
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-inter tabular-nums text-slate-700 dark:text-slate-300">
                  <span>
                    Term Mean: <strong className="text-slate-900 dark:text-white">{activePoint.averagePercent}%</strong> ({activePoint.letterGrade})
                  </span>
                  <span>
                    Range: {activePoint.lowestPercent}%–{activePoint.highestPercent}%
                  </span>
                  {activePoint.deltaFromPrev !== null && (
                    <span
                      className={`font-semibold ${
                        activePoint.deltaFromPrev > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : activePoint.deltaFromPrev < 0
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {activePoint.deltaFromPrev > 0
                        ? `+${activePoint.deltaFromPrev}% vs prior term`
                        : `${activePoint.deltaFromPrev}% vs prior term`}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {activePoint.records.map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-inter font-semibold text-slate-900 dark:text-white">
                        {rec.courseCode}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400 truncate">
                        {rec.assessmentTitle}
                      </div>
                    </div>
                    <div className="text-right font-inter tabular-nums shrink-0">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {rec.percent}%
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.score}/{rec.maxScore}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
