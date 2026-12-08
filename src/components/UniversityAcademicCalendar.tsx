import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileCheck2,
  MapPin,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  getTodayIsoDate,
  type AcademicSemester,
  type Assessment,
  type CampusEvent,
  type Enrollment,
} from '../types/academic';

export type AcademicCalendarFilter = 'all' | 'registration' | 'exam' | 'holiday' | 'events';

interface UniversityAcademicCalendarProps {
  academicSemesters: AcademicSemester[];
  activeSemesterName: string;
  events: CampusEvent[];
  assessments: Assessment[];
  enrollments: Enrollment[];
  onOpenFullCalendar: () => void;
  onOpenCourseRegistration: () => void;
}

interface UnifiedCalendarMilestone {
  id: string;
  title: string;
  categoryKey: Exclude<AcademicCalendarFilter, 'all'>;
  categoryLabel: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  locationOrScope: string;
  description?: string;
  sourceLabel: string;
}

function parseIsoDayStart(iso: string): Date | null {
  const match = (iso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function formatReadableDate(iso: string): string {
  const dt = parseIsoDayStart(iso);
  if (!dt) return iso;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatDateRange(startIso: string, endIso: string): string {
  if (!endIso || endIso <= startIso) {
    return formatReadableDate(startIso);
  }
  const sDt = parseIsoDayStart(startIso);
  const eDt = parseIsoDayStart(endIso);
  if (!sDt || !eDt) return `${startIso} – ${endIso}`;
  if (sDt.getFullYear() === eDt.getFullYear()) {
    const startShort = sDt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const endFull = eDt.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
    return `${startShort} – ${endFull}`;
  }
  return `${formatReadableDate(startIso)} – ${formatReadableDate(endIso)}`;
}

function diffDaysBetweenIso(fromIso: string, toIso: string): number {
  const a = parseIsoDayStart(fromIso);
  const b = parseIsoDayStart(toIso);
  if (!a || !b) return 0;
  return Math.round((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24));
}

function getCategoryIcon(cat: UnifiedCalendarMilestone['categoryKey']) {
  switch (cat) {
    case 'registration':
      return CalendarCheck2;
    case 'exam':
      return FileCheck2;
    case 'holiday':
      return Sun;
    default:
      return Sparkles;
  }
}

export function UniversityAcademicCalendar({
  academicSemesters,
  activeSemesterName,
  events,
  assessments,
  enrollments,
  onOpenFullCalendar,
  onOpenCourseRegistration,
}: UniversityAcademicCalendarProps) {
  const [filter, setFilter] = useState<AcademicCalendarFilter>('all');
  const [showCompleted, setShowCompleted] = useState(false);

  const todayIso = useMemo(() => getTodayIsoDate(), []);

  const enrolledCourseIds = useMemo(
    () => new Set(enrollments.filter((e) => e.status === 'enrolled').map((e) => e.courseId)),
    [enrollments]
  );

  const milestones = useMemo<UnifiedCalendarMilestone[]>(() => {
    const list: UnifiedCalendarMilestone[] = [];

    // 1. Admin-configured Semester & Registration Periods
    for (const sem of academicSemesters) {
      if (!sem.institutionActive) continue;
      const startIso = sem.startDate.slice(0, 10);
      const endIso = sem.endDate.slice(0, 10) || startIso;
      list.push({
        id: `sem_${sem.id}`,
        title: `${sem.name} — Registration & Semester Window`,
        categoryKey: 'registration',
        categoryLabel: 'Registration Period',
        startDate: startIso,
        endDate: endIso,
        locationOrScope: 'Academic Registry · Online Portal',
        description: 'Official semester dates governing module registration and active teaching weeks.',
        sourceLabel: 'University Registry',
      });
    }

    // 2. Campus-wide Calendar Events (Registration Periods, Exam Weeks, Holidays, Academic Milestones)
    for (const ev of events) {
      const startIso = ev.eventDate.slice(0, 10);
      const rawEnd = ev.endDate ? ev.endDate.slice(0, 10) : '';
      const endIso = rawEnd && rawEnd >= startIso ? rawEnd : startIso;

      let categoryKey: UnifiedCalendarMilestone['categoryKey'] = 'events';
      let categoryLabel = 'Academic Event';

      if (ev.category === 'registration') {
        categoryKey = 'registration';
        categoryLabel = 'Registration Period';
      } else if (ev.category === 'examination') {
        categoryKey = 'exam';
        categoryLabel = rawEnd && rawEnd > startIso ? 'Exam Week' : 'Examination';
      } else if (ev.category === 'holiday') {
        categoryKey = 'holiday';
        categoryLabel = 'University Holiday';
      } else if (ev.category === 'deadline') {
        categoryKey = 'events';
        categoryLabel = 'Academic Deadline';
      } else if (ev.category === 'seminar') {
        categoryKey = 'events';
        categoryLabel = 'Seminar';
      } else if (ev.category === 'campus_life') {
        categoryKey = 'events';
        categoryLabel = 'Campus Life';
      }

      list.push({
        id: `ev_${ev.id}`,
        title: ev.title,
        categoryKey,
        categoryLabel,
        startDate: startIso,
        endDate: endIso,
        locationOrScope: ev.location || 'Main Campus',
        description: ev.description,
        sourceLabel: ev.authorName || 'Administration',
      });
    }

    // 3. Scheduled Examinations for Student's Enrolled Modules
    for (const ass of assessments) {
      if (ass.published === false || ass.type !== 'exam') continue;
      if (enrolledCourseIds.size > 0 && !enrolledCourseIds.has(ass.courseId)) continue;
      const dateIso = ass.dueDate.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateIso)) continue;
      list.push({
        id: `exam_ass_${ass.id}`,
        title: `${ass.courseCode}: ${ass.title}`,
        categoryKey: 'exam',
        categoryLabel: 'Module Exam',
        startDate: dateIso,
        endDate: dateIso,
        locationOrScope: `${ass.courseTitle} · Max ${ass.maxScore} pts (${ass.weightPercent}%)`,
        description: ass.description,
        sourceLabel: 'Enrolled Examination',
      });
    }

    // Sort: Active ongoing now first, then upcoming nearest start date, then most recent past
    return list.sort((a, b) => {
      const aActive = todayIso >= a.startDate && todayIso <= a.endDate;
      const bActive = todayIso >= b.startDate && todayIso <= b.endDate;
      const aPast = todayIso > a.endDate;
      const bPast = todayIso > b.endDate;

      const aRank = aActive ? 0 : aPast ? 2 : 1;
      const bRank = bActive ? 0 : bPast ? 2 : 1;
      if (aRank !== bRank) return aRank - bRank;

      if (aRank === 2) {
        return b.endDate.localeCompare(a.endDate);
      }
      return a.startDate.localeCompare(b.startDate);
    });
  }, [academicSemesters, events, assessments, enrolledCourseIds, todayIso]);

  const counts = useMemo(() => {
    const c = { all: 0, registration: 0, exam: 0, holiday: 0, events: 0 };
    for (const m of milestones) {
      const isPast = todayIso > m.endDate;
      if (!showCompleted && isPast) continue;
      c.all += 1;
      c[m.categoryKey] += 1;
    }
    return c;
  }, [milestones, showCompleted, todayIso]);

  const completedCount = useMemo(
    () => milestones.filter((m) => todayIso > m.endDate).length,
    [milestones, todayIso]
  );

  const visibleMilestones = useMemo(() => {
    return milestones.filter((m) => {
      if (!showCompleted && todayIso > m.endDate) return false;
      if (filter !== 'all' && m.categoryKey !== filter) return false;
      return true;
    });
  }, [milestones, filter, showCompleted, todayIso]);

  const filterTabs: Array<{ id: AcademicCalendarFilter; label: string; count: number }> = [
    { id: 'all', label: 'All Dates', count: counts.all },
    { id: 'registration', label: 'Registration', count: counts.registration },
    { id: 'exam', label: 'Exam Weeks', count: counts.exam },
    { id: 'holiday', label: 'Holidays', count: counts.holiday },
    { id: 'events', label: 'Events', count: counts.events },
  ];

  return (
    <section
      aria-label="University Academic Calendar"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#9E0B1E] dark:text-rose-400 shrink-0" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              University Academic Calendar
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Centralized semester milestones for <span className="font-medium text-slate-700 dark:text-slate-300">{activeSemesterName}</span> — registration periods, exam weeks, and university holidays.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCourseRegistration}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Module Registration</span>
          </button>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">|</span>
          <button
            type="button"
            onClick={onOpenFullCalendar}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline whitespace-nowrap"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Open Full Month Calendar</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip + Completed Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Academic calendar categories"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs"
        >
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                filter === tab.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              <span className="font-inter tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                {tab.count}
              </span>
            </button>
          ))}
        </div>

        {completedCount > 0 && (
          <button
            type="button"
            onClick={() => setShowCompleted((s) => !s)}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white self-start sm:self-auto whitespace-nowrap"
          >
            {showCompleted ? `Hide Past Dates (${completedCount})` : `Show Past Dates (${completedCount})`}
          </button>
        )}
      </div>

      {/* Milestone List */}
      {visibleMilestones.length === 0 ? (
        <div className="py-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl px-4 space-y-2">
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {filter === 'all'
              ? 'No Upcoming Semester Dates Scheduled'
              : `No ${filterTabs.find((t) => t.id === filter)?.label || ''} Dates Scheduled`}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto">
            Official registration windows, exam weeks, and holidays published by University Administration sync here automatically.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
          {visibleMilestones.slice(0, 10).map((item) => {
            const Icon = getCategoryIcon(item.categoryKey);
            const isOngoing = todayIso >= item.startDate && todayIso <= item.endDate;
            const isPast = todayIso > item.endDate;
            const daysUntilStart = diffDaysBetweenIso(todayIso, item.startDate);
            const daysUntilEnd = diffDaysBetweenIso(todayIso, item.endDate);

            let statusText = '';
            let statusColorClass = 'text-slate-600 dark:text-slate-400';

            if (isOngoing) {
              statusText =
                daysUntilEnd === 0
                  ? 'Active Today'
                  : `In Progress · ${daysUntilEnd}d left`;
              statusColorClass = 'text-emerald-700 dark:text-emerald-400';
            } else if (isPast) {
              statusText = 'Completed';
              statusColorClass = 'text-slate-400 dark:text-slate-500';
            } else if (daysUntilStart === 1) {
              statusText = 'Starts Tomorrow';
              statusColorClass = 'text-amber-700 dark:text-amber-400';
            } else if (daysUntilStart <= 7) {
              statusText = `Starts in ${daysUntilStart} days`;
              statusColorClass = 'text-amber-700 dark:text-amber-400';
            } else {
              statusText = `In ${daysUntilStart} days`;
              statusColorClass = 'text-slate-600 dark:text-slate-400';
            }

            const dateRangeLabel = formatDateRange(item.startDate, item.endDate);

            return (
              <div
                key={item.id}
                className={`py-3.5 first:pt-3 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  isPast ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="mt-0.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                      <span
                        className={`font-semibold ${
                          item.categoryKey === 'holiday'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : item.categoryKey === 'exam'
                              ? 'text-[#9E0B1E] dark:text-rose-400'
                              : item.categoryKey === 'registration'
                                ? 'text-blue-700 dark:text-blue-400'
                                : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {item.categoryLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 truncate max-w-[260px]">
                        <MapPin className="w-3 h-3 shrink-0 opacity-70" />
                        <span className="truncate">{item.locationOrScope}</span>
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>

                    {item.description && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-1">
                        {item.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 pl-11 sm:pl-0 shrink-0">
                  <div className="text-xs sm:text-sm font-inter font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                    {dateRangeLabel}
                  </div>
                  <div className={`text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap ${statusColorClass}`}>
                    {isOngoing ? (
                      <CheckCircle2 className="w-3 h-3 shrink-0" />
                    ) : (
                      <Clock className="w-3 h-3 shrink-0" />
                    )}
                    <span>{statusText}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {visibleMilestones.length > 10 && (
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="font-inter tabular-nums">
            Showing 10 of {visibleMilestones.length} calendar milestones
          </span>
          <button
            type="button"
            onClick={onOpenFullCalendar}
            className="font-medium text-[#9E0B1E] dark:text-rose-300 hover:underline"
          >
            View All in Month Calendar
          </button>
        </div>
      )}
    </section>
  );
}
