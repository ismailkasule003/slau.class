import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Lock,
  MapPin,
  Plus,
  Video,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import {
  getLectureSessionWindowStatus,
  getOccurrencesOfWeekdayInMonth,
  isSafeHttpUrl,
  resolveAcademicWeekNumber,
  type AcademicSemester,
  type EventCategory,
} from '../types/academic';

interface CalendarItem {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  kind: 'assessment' | 'event' | 'lecture';
  courseId?: string;
  courseCode?: string;
  lecturerUid?: string;
  scheduleDay?: string;
  scheduleTime?: string;
  zoomUrl?: string;
  semesterName?: string;
}

function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function AcademicCalendar({ canCreateEvent = false }: { canCreateEvent?: boolean }) {
  const {
    currentUser,
    assessments,
    events,
    enrollments,
    courses,
    academicSemesters,
    activeSemesterInfo,
    attendance,
    isFacultyOrAdmin,
    publishCampusEvent,
    recordStudentZoomAttendance,
    pushToast,
  } = useAcademic();

  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 10000);
    return () => clearInterval(id);
  }, []);

  const [cursorYear, setCursorYear] = useState(now.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    toIsoDate(now.getFullYear(), now.getMonth(), now.getDate())
  );
  const [calendarFeedback, setCalendarFeedback] = useState<string | null>(null);

  // Quick event creation state for faculty/admin
  const [showEventForm, setShowEventForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<EventCategory>('academic');
  const [eventDate, setEventDate] = useState(selectedDate);
  const [endDate, setEndDate] = useState('');
  const [location, setLocation] = useState('Main Auditorium');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const activeEnrollments = useMemo(
    () => enrollments.filter((e) => e.status === 'enrolled'),
    [enrollments]
  );

  const enrolledCourseIds = useMemo(
    () => new Set(activeEnrollments.map((e) => e.courseId)),
    [activeEnrollments]
  );

  const semesterByName = useMemo(() => {
    const map = new Map<string, AcademicSemester>();
    for (const sem of academicSemesters) {
      map.set(sem.name.trim().toLowerCase(), sem);
    }
    return map;
  }, [academicSemesters]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, CalendarItem[]>();
    const courseById = new Map(courses.map((c) => [c.id, c]));

    // 1. Recurring weekly lectures from enrolled modules (students) or course catalog (faculty/admin)
    const lectureSources = isFacultyOrAdmin
      ? courses.map((c) => ({
          key: c.id,
          courseId: c.id,
          courseCode: c.code,
          courseTitle: c.title,
          semester: c.semester,
          scheduleDay: c.scheduleDay,
          scheduleTime: c.scheduleTime,
          room: c.room,
          zoomUrl: c.zoomUrl || '',
          lecturerUid: c.lecturerUid,
          lecturerName: c.lecturerName,
        }))
      : activeEnrollments.map((e) => {
          const live = courseById.get(e.courseId);
          return {
            key: e.id,
            courseId: e.courseId,
            courseCode: e.courseCode,
            courseTitle: e.courseTitle,
            semester: e.semester,
            scheduleDay: live?.scheduleDay || e.scheduleDay,
            scheduleTime: live?.scheduleTime || e.scheduleTime,
            room: live?.room || e.room,
            zoomUrl: live?.zoomUrl || e.zoomUrl || '',
            lecturerUid: live?.lecturerUid || e.lecturerUid,
            lecturerName: live?.lecturerName || e.lecturerName,
          };
        });

    for (const src of lectureSources) {
      const semBounds = semesterByName.get(src.semester.trim().toLowerCase()) || null;
      const occurrences = getOccurrencesOfWeekdayInMonth(
        cursorYear,
        cursorMonth,
        src.scheduleDay,
        semBounds
      );
      for (const dateKey of occurrences) {
        const list = map.get(dateKey) || [];
        list.push({
          id: `lec_${src.key}_${dateKey}`,
          date: dateKey,
          title: `${src.courseCode}: ${src.courseTitle}`,
          subtitle: `${src.scheduleTime} · ${src.room} · ${src.lecturerName}`,
          kind: 'lecture',
          courseId: src.courseId,
          courseCode: src.courseCode,
          lecturerUid: src.lecturerUid,
          scheduleDay: src.scheduleDay,
          scheduleTime: src.scheduleTime,
          zoomUrl: src.zoomUrl,
          semesterName: src.semester,
        });
        map.set(dateKey, list);
      }
    }

    // 2. Assessments
    for (const a of assessments) {
      if (!isFacultyOrAdmin && enrolledCourseIds.size > 0 && !enrolledCourseIds.has(a.courseId)) {
        continue;
      }
      const dateKey = a.dueDate.slice(0, 10);
      const list = map.get(dateKey) || [];
      list.push({
        id: `ass_${a.id}`,
        date: dateKey,
        title: `${a.courseCode}: ${a.title}`,
        subtitle: `${a.type.toUpperCase()} · Max ${a.maxScore} pts (${a.weightPercent}%)`,
        kind: 'assessment',
      });
      map.set(dateKey, list);
    }

    // 3. Campus Events (including multi-day registration periods, exam weeks, and holidays)
    const monthStartIso = toIsoDate(cursorYear, cursorMonth, 1);
    const monthEndIso = toIsoDate(cursorYear, cursorMonth, new Date(cursorYear, cursorMonth + 1, 0).getDate());

    for (const ev of events) {
      const startKey = ev.eventDate.slice(0, 10);
      const endKey = ev.endDate && ev.endDate.slice(0, 10) >= startKey ? ev.endDate.slice(0, 10) : startKey;
      if (endKey < monthStartIso || startKey > monthEndIso) continue;

      const clampedStart = startKey < monthStartIso ? monthStartIso : startKey;
      const clampedEnd = endKey > monthEndIso ? monthEndIso : endKey;
      const startDay = Number(clampedStart.slice(8, 10));
      const endDay = Number(clampedEnd.slice(8, 10));
      const catLabel =
        ev.category === 'registration'
          ? 'Registration Period'
          : ev.category === 'holiday'
            ? 'Holiday'
            : ev.category === 'examination' && endKey > startKey
              ? 'Exam Week'
              : ev.category.replace('_', ' ');
      const rangeSuffix = endKey > startKey ? ` (${startKey} – ${endKey})` : '';

      for (let d = startDay; d <= endDay; d++) {
        const dateKey = toIsoDate(cursorYear, cursorMonth, d);
        const list = map.get(dateKey) || [];
        list.push({
          id: `ev_${ev.id}_${dateKey}`,
          date: dateKey,
          title: ev.title,
          subtitle: `${catLabel} · ${ev.location}${rangeSuffix}`,
          kind: 'event',
        });
        map.set(dateKey, list);
      }
    }

    // 4. Semester Registration Open/Close Boundaries
    for (const sem of academicSemesters) {
      if (!sem.institutionActive) continue;
      if (sem.startDate >= monthStartIso && sem.startDate <= monthEndIso) {
        const list = map.get(sem.startDate) || [];
        list.push({
          id: `sem_start_${sem.id}`,
          date: sem.startDate,
          title: `${sem.name} Opens`,
          subtitle: `Registration & Semester Start (${sem.startDate} – ${sem.endDate})`,
          kind: 'event',
        });
        map.set(sem.startDate, list);
      }
      if (sem.endDate >= monthStartIso && sem.endDate <= monthEndIso) {
        const list = map.get(sem.endDate) || [];
        list.push({
          id: `sem_end_${sem.id}`,
          date: sem.endDate,
          title: `${sem.name} Ends`,
          subtitle: `Semester Close (${sem.startDate} – ${sem.endDate})`,
          kind: 'event',
        });
        map.set(sem.endDate, list);
      }
    }

    return map;
  }, [
    courses,
    activeEnrollments,
    academicSemesters,
    semesterByName,
    cursorYear,
    cursorMonth,
    assessments,
    events,
    enrolledCourseIds,
    isFacultyOrAdmin,
  ]);

  const monthLabel = new Date(cursorYear, cursorMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const firstDayOffset = new Date(cursorYear, cursorMonth, 1).getDay();
  const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
  const cells: Array<{ day: number | null; iso: string | null }> = [];
  for (let i = 0; i < firstDayOffset; i++) cells.push({ day: null, iso: null });
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, iso: toIsoDate(cursorYear, cursorMonth, d) });
  }

  const prevMonth = () => {
    if (cursorMonth === 0) {
      setCursorMonth(11);
      setCursorYear((y) => y - 1);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (cursorMonth === 11) {
      setCursorMonth(0);
      setCursorYear((y) => y + 1);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  const handlePublishEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !eventDate) return;
    setSaving(true);
    try {
      await publishCampusEvent({
        title,
        category,
        eventDate,
        endDate: endDate && endDate >= eventDate ? endDate : undefined,
        location,
        description,
      });
      setTitle('');
      setEndDate('');
      setDescription('');
      setShowEventForm(false);
    } finally {
      setSaving(false);
    }
  };

  const handleCalendarJoinZoom = async (item: CalendarItem) => {
    if (!item.courseId || !item.courseCode || !item.lecturerUid || !item.scheduleDay || !item.scheduleTime) {
      return;
    }
    const win = getLectureSessionWindowStatus(item.scheduleDay, item.scheduleTime, item.date, now);
    if (win.state !== 'live') {
      setCalendarFeedback(`${item.courseCode}: ${win.message}`);
      return;
    }

    const [y, m, d] = item.date.split('-').map(Number);
    const dateObj = y && m && d ? new Date(y, m - 1, d) : now;
    const semBounds =
      (item.semesterName ? semesterByName.get(item.semesterName.trim().toLowerCase()) : null) ||
      activeSemesterInfo.activeSemester;
    const weekNumber = resolveAcademicWeekNumber(dateObj, semBounds);

    await recordStudentZoomAttendance({
      courseId: item.courseId,
      courseCode: item.courseCode,
      lecturerUid: item.lecturerUid,
      sessionDate: item.date,
      weekNumber,
    });

    if (!item.zoomUrl || !isSafeHttpUrl(item.zoomUrl)) {
      pushToast({
        title: 'No Zoom Link Attached',
        message: `Attendance recorded for ${item.courseCode}. Ask your lecturer to attach the Zoom meeting URL.`,
        tone: 'warning',
      });
    }
    setCalendarFeedback(`Joined ${item.courseCode} lecture (${win.startLabel}–${win.endLabel}). Attendance recorded.`);
  };

  const selectedItems = itemsByDate.get(selectedDate) || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Month Grid */}
      <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2.5">
            <CalendarIcon className="w-5 h-5 text-slate-700 dark:text-slate-300" />
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">{monthLabel}</h3>
          </div>
          <div className="flex items-center gap-2">
            {canCreateEvent && (
              <button
                type="button"
                onClick={() => {
                  setEventDate(selectedDate);
                  setShowEventForm((s) => !s);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Campus Event</span>
              </button>
            )}
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCursorYear(now.getFullYear());
                setCursorMonth(now.getMonth());
                setSelectedDate(toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()));
                setCalendarFeedback(null);
              }}
              className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Today
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty_${idx}`} className="h-16 sm:h-20 rounded-lg bg-slate-50/50 dark:bg-slate-950/30" />;
            }
            const dayItems = itemsByDate.get(cell.iso) || [];
            const isSelected = cell.iso === selectedDate;
            const lectureCount = dayItems.filter((i) => i.kind === 'lecture').length;
            const assCount = dayItems.filter((i) => i.kind === 'assessment').length;
            const eventCount = dayItems.filter((i) => i.kind === 'event').length;

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => {
                  setSelectedDate(cell.iso!);
                  setCalendarFeedback(null);
                }}
                className={`h-16 sm:h-20 p-1.5 rounded-lg border text-left flex flex-col justify-between transition-colors ${
                  isSelected
                    ? 'border-slate-900 dark:border-slate-100 bg-slate-100 dark:bg-slate-800'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <span className="text-xs font-inter tabular-nums font-medium text-slate-800 dark:text-slate-200">
                  {cell.day}
                </span>
                {dayItems.length > 0 && (
                  <div className="space-y-0.5 overflow-hidden">
                    {lectureCount > 0 && (
                      <div className="text-[10px] leading-tight truncate text-[#9E0B1E] dark:text-rose-400 font-semibold">
                        {lectureCount} Lect.
                      </div>
                    )}
                    {assCount > 0 && (
                      <div className="text-[10px] leading-tight truncate text-amber-700 dark:text-amber-300 font-medium">
                        {assCount} Due
                      </div>
                    )}
                    {eventCount > 0 && (
                      <div className="text-[10px] leading-tight truncate text-blue-700 dark:text-blue-300 font-medium">
                        {eventCount} Event
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Schedule & Event Composer */}
      <div className="lg:col-span-4 space-y-4">
        {showEventForm && canCreateEvent && (
          <form
            onSubmit={handlePublishEvent}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
          >
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">Publish Campus Event</h4>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Event title"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="space-y-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as EventCategory)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="academic">Academic Milestone</option>
                <option value="registration">Registration Period</option>
                <option value="examination">Exam Week / Examination</option>
                <option value="holiday">University Holiday</option>
                <option value="seminar">Seminar</option>
                <option value="deadline">Deadline</option>
                <option value="campus_life">Campus Life</option>
              </select>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                    End Date (Optional)
                  </label>
                  <input
                    type="date"
                    min={eventDate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              </div>
            </div>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location (e.g., Senate Hall)"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Event details..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowEventForm(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900"
              >
                {saving ? 'Broadcasting...' : 'Broadcast Event'}
              </button>
            </div>
          </form>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 font-inter tabular-nums mb-1">
              {selectedDate}
            </div>
            <h4 className="text-base font-semibold text-slate-900 dark:text-white">
              Lectures, Deadlines &amp; Campus Schedule
            </h4>
          </div>

          {calendarFeedback && (
            <div className="p-2.5 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300">
              {calendarFeedback}
            </div>
          )}

          {selectedItems.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
              No lectures, assessment deadlines, or campus events scheduled for this date.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {selectedItems.map((item) => {
                const isLecture = item.kind === 'lecture';
                const win =
                  isLecture && item.scheduleDay && item.scheduleTime
                    ? getLectureSessionWindowStatus(item.scheduleDay, item.scheduleTime, item.date, now)
                    : null;
                const rec =
                  isLecture && item.courseId
                    ? attendance.find(
                        (a) =>
                          a.courseId === item.courseId &&
                          a.sessionDate === item.date &&
                          (!currentUser?.uid || a.studentUid === currentUser.uid)
                      )
                    : null;
                const attended = Boolean(rec && rec.status !== 'absent');
                const hasZoom = Boolean(item.zoomUrl && isSafeHttpUrl(item.zoomUrl));

                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div>
                      <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                        {item.kind === 'lecture'
                          ? 'Scheduled Lecture'
                          : item.kind === 'assessment'
                            ? 'Assessment Deadline'
                            : 'Campus Event'}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                        {item.kind === 'event' && <MapPin className="w-3 h-3 shrink-0" />}
                        <span>{item.subtitle}</span>
                      </div>
                    </div>

                    {isLecture && !isFacultyOrAdmin && win && (
                      <div>
                        {win.state === 'live' && hasZoom ? (
                          <a
                            href={item.zoomUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => void handleCalendarJoinZoom(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>{attended ? 'Attended · Rejoin Zoom' : 'Join Live Zoom'}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : win.state === 'live' ? (
                          <button
                            type="button"
                            onClick={() => void handleCalendarJoinZoom(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white"
                          >
                            <Video className="w-3.5 h-3.5" />
                            <span>{attended ? 'Attended' : 'Open Lecture & Check In'}</span>
                          </button>
                        ) : attended ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Attended</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setCalendarFeedback(`${item.courseCode}: ${win.message}`)}
                            className={`inline-flex items-center gap-1 text-xs font-medium ${
                              win.state === 'expired'
                                ? 'text-red-600 dark:text-red-400 hover:underline'
                                : 'text-amber-700 dark:text-amber-400 hover:underline'
                            }`}
                          >
                            {win.state === 'expired' ? (
                              <>
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>Closed · Lecture Expired</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" />
                                <span>Locked until {win.startLabel}</span>
                              </>
                            )}
                          </button>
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
    </div>
  );
}
