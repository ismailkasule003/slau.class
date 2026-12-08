import React, { useMemo, useState } from 'react';
import type { AttendanceRecord } from '../types/academic';

interface WeekSummary {
  week: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
  rate: number;
}

export interface CurrentWeekAttendanceSummary {
  week: number;
  attendedCount: number;
  missedCount: number;
  completedCount: number;
  scheduledCount: number;
  rate: number;
}

export function WeeklyAttendanceChart({
  records,
  currentWeekComputed = null,
}: {
  records: AttendanceRecord[];
  currentWeekComputed?: CurrentWeekAttendanceSummary | null;
}) {
  const [hoveredWeek, setHoveredWeek] = useState<number | null>(null);

  const weeklyData = useMemo<WeekSummary[]>(() => {
    const byWeek = new Map<number, AttendanceRecord[]>();
    for (const r of records) {
      const list = byWeek.get(r.weekNumber) || [];
      list.push(r);
      byWeek.set(r.weekNumber, list);
    }

    if (currentWeekComputed && currentWeekComputed.completedCount > 0 && !byWeek.has(currentWeekComputed.week)) {
      byWeek.set(currentWeekComputed.week, []);
    }

    const weeks = Array.from(byWeek.keys()).sort((a, b) => a - b);
    return weeks.map((week) => {
      const items = byWeek.get(week) || [];
      const present = items.filter((i) => i.status === 'present').length;
      const late = items.filter((i) => i.status === 'late').length;
      const explicitAbsent = items.filter((i) => i.status === 'absent').length;
      const excused = items.filter((i) => i.status === 'excused').length;

      if (currentWeekComputed && week === currentWeekComputed.week && currentWeekComputed.completedCount > 0) {
        const reconciledAttended = Math.max(present + late + excused, currentWeekComputed.attendedCount);
        const total = Math.max(items.length, currentWeekComputed.completedCount);
        const reconciledAbsent = Math.max(explicitAbsent, total - reconciledAttended);
        const rate = total > 0 ? Math.round((reconciledAttended / total) * 100) : 0;
        return {
          week,
          present: Math.max(present, currentWeekComputed.attendedCount - late - excused),
          late,
          absent: reconciledAbsent,
          excused,
          total,
          rate,
        };
      }

      const total = items.length;
      const attended = present + late + excused;
      const rate = total > 0 ? Math.round((attended / total) * 100) : 0;
      return { week, present, late, absent: explicitAbsent, excused, total, rate };
    });
  }, [records, currentWeekComputed]);

  const activeSummary = useMemo(() => {
    if (hoveredWeek !== null) {
      return weeklyData.find((w) => w.week === hoveredWeek) || null;
    }
    return weeklyData[weeklyData.length - 1] || null;
  }, [hoveredWeek, weeklyData]);

  if (weeklyData.length === 0) {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <span>This Week Attendance (0% – 100%)</span>
          <span className="font-inter tabular-nums font-semibold text-slate-900 dark:text-white">
            0% · 0 completed classes yet
          </span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className="h-full bg-emerald-600 transition-all" style={{ width: '0%' }} />
        </div>
        <div className="py-7 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Weekly Attendance Graph (0% – 100%)
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            As scheduled lectures run this week or lecturers submit attendance, your weekly score from 0% to 100% updates automatically.
          </p>
        </div>
      </div>
    );
  }

  const chartWidth = Math.max(460, weeklyData.length * 64);
  const chartHeight = 200;
  const padLeft = 36;
  const padRight = 20;
  const padTop = 20;
  const padBottom = 34;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;
  const stepX = plotW / weeklyData.length;
  const barWidth = Math.min(28, stepX * 0.56);

  const linePoints = weeklyData
    .map((w, idx) => {
      const cx = padLeft + idx * stepX + stepX / 2;
      const cy = padTop + plotH * (1 - w.rate / 100);
      return `${cx},${cy}`;
    })
    .join(' ');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
            Attended
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
            Late
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
            Absent / Missed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-900 dark:bg-slate-100 inline-block" />
            Weekly Rate (0–100%)
          </span>
        </div>

        {activeSummary && (
          <div className="text-xs font-inter tabular-nums text-slate-700 dark:text-slate-300">
            Wk {activeSummary.week}: {activeSummary.rate}% · {activeSummary.present}P / {activeSummary.late}L / {activeSummary.absent}A
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="w-full min-w-[420px] h-52 select-none"
          role="img"
          aria-label="Weekly attendance overview chart from 0 to 100 percent"
        >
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
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-400 dark:fill-slate-500 text-[10px] font-inter"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {weeklyData.map((w, idx) => {
            const cx = padLeft + idx * stepX + stepX / 2;
            const x = cx - barWidth / 2;
            const barTotalH = plotH * (w.rate / 100);
            const yTop = padTop + plotH - barTotalH;
            const absentH = w.total > 0 ? plotH * (w.absent / w.total) : 0;
            const lateH = w.total > 0 ? plotH * (w.late / w.total) : 0;
            const presentH = Math.max(0, barTotalH - lateH);

            return (
              <g
                key={w.week}
                onMouseEnter={() => setHoveredWeek(w.week)}
                onMouseLeave={() => setHoveredWeek(null)}
                className="cursor-pointer"
              >
                {absentH > 0 && (
                  <rect
                    x={x}
                    y={padTop}
                    width={barWidth}
                    height={absentH}
                    rx="2"
                    className="fill-red-500/20 dark:fill-red-500/30"
                  />
                )}
                {presentH > 0 && (
                  <rect
                    x={x}
                    y={yTop + lateH}
                    width={barWidth}
                    height={presentH}
                    rx="2"
                    className="fill-emerald-600 dark:fill-emerald-500"
                  />
                )}
                {lateH > 0 && (
                  <rect
                    x={x}
                    y={yTop}
                    width={barWidth}
                    height={lateH}
                    rx="2"
                    className="fill-amber-500"
                  />
                )}
                {w.total > 0 && w.rate === 0 && (
                  <rect
                    x={x}
                    y={padTop + plotH - 4}
                    width={barWidth}
                    height={4}
                    rx="1"
                    className="fill-red-600 dark:fill-red-500"
                  />
                )}
                <text
                  x={cx}
                  y={chartHeight - 12}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-400 text-[10px] font-inter"
                >
                  W{w.week}
                </text>
              </g>
            );
          })}

          {weeklyData.length > 1 && (
            <polyline
              fill="none"
              strokeWidth="2"
              points={linePoints}
              className="stroke-slate-900 dark:stroke-slate-100"
            />
          )}

          {weeklyData.map((w, idx) => {
            const cx = padLeft + idx * stepX + stepX / 2;
            const cy = padTop + plotH * (1 - w.rate / 100);
            return (
              <circle
                key={`pt_${w.week}`}
                cx={cx}
                cy={cy}
                r={hoveredWeek === w.week ? 5 : 3.5}
                className={
                  w.rate === 0 && w.total > 0
                    ? 'fill-red-600 stroke-red-700 dark:stroke-red-300'
                    : 'fill-white dark:fill-slate-900 stroke-slate-900 dark:stroke-slate-100'
                }
                strokeWidth="2"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
