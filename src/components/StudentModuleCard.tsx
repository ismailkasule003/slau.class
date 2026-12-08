import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Video,
} from 'lucide-react';
import {
  getLectureRealTimeStatus,
  isSafeHttpUrl,
  type CourseMaterial,
  type LectureCardStatusLabel,
  type LectureRealTimeStatus,
} from '../types/academic';
import { CourseResourceLibrary } from './CourseResourceLibrary';

export interface StudentModuleCardProps {
  courseId?: string;
  courseCode: string;
  courseTitle: string;
  credits: number;
  scheduleDay: string;
  scheduleTime: string;
  targetIsoDate: string;
  dayShortLabel: string;
  room: string;
  lecturerName: string;
  zoomUrl?: string;
  attended: boolean;
  materials?: CourseMaterial[];
  onJoinZoom: (liveStatus: LectureRealTimeStatus) => void | Promise<void>;
  onBlockedSelect: (liveStatus: LectureRealTimeStatus) => void;
  onStatusTransition?: (nextStatus: LectureCardStatusLabel) => void;
  onOpenFullRepository?: () => void;
}

export function StudentModuleCard({
  courseId,
  courseCode,
  courseTitle,
  credits,
  scheduleDay,
  scheduleTime,
  targetIsoDate,
  dayShortLabel,
  room,
  lecturerName,
  zoomUrl = '',
  attended,
  materials = [],
  onJoinZoom,
  onBlockedSelect,
  onStatusTransition,
  onOpenFullRepository,
}: StudentModuleCardProps) {
  const [liveNow, setLiveNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setLiveNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const liveStatus = useMemo(
    () => getLectureRealTimeStatus(scheduleDay, scheduleTime, targetIsoDate, liveNow),
    [scheduleDay, scheduleTime, targetIsoDate, liveNow]
  );

  const prevStatusRef = useRef<LectureCardStatusLabel>(liveStatus.statusLabel);
  useEffect(() => {
    if (prevStatusRef.current !== liveStatus.statusLabel) {
      prevStatusRef.current = liveStatus.statusLabel;
      onStatusTransition?.(liveStatus.statusLabel);
    }
  }, [liveStatus.statusLabel, onStatusTransition]);

  const hasZoom = isSafeHttpUrl(zoomUrl);
  const isJoinZoom = liveStatus.statusLabel === 'Join Zoom';
  const isExpired = liveStatus.statusLabel === 'Expired';
  const isLocked = liveStatus.statusLabel === 'Locked';

  return (
    <article
      aria-label={`${courseCode} ${courseTitle} lecture module card`}
      className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 bg-white dark:bg-slate-900 transition-colors ${
        isJoinZoom
          ? 'border-emerald-300 dark:border-emerald-800/80'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-inter tabular-nums text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-900 dark:text-white">{courseCode}</span>
            <span aria-hidden="true">·</span>
            <span>{credits} Cr</span>
            <span aria-hidden="true">·</span>
            <span>
              {dayShortLabel} {targetIsoDate}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1 font-semibold ${
              isJoinZoom
                ? 'text-emerald-700 dark:text-emerald-400'
                : isExpired
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {isJoinZoom ? (
              <Video className="w-3.5 h-3.5 shrink-0" />
            ) : isExpired ? (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{liveStatus.statusLabel}</span>
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
            {courseTitle}
          </h3>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {scheduleDay} · <span className="font-inter tabular-nums">{scheduleTime}</span> · {room} · {lecturerName}
          </div>
        </div>

        {/* Real-Time Status Timer Bar */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 font-inter tabular-nums font-medium ${
                isJoinZoom
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : isExpired
                    ? 'text-slate-500 dark:text-slate-400'
                    : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{liveStatus.timerText}</span>
            </span>
            {liveStatus.durationMinutes > 0 && (
              <span className="text-[11px] font-inter tabular-nums text-slate-500 dark:text-slate-400">
                {liveStatus.durationMinutes} min ({liveStatus.startLabel}–{liveStatus.endLabel})
              </span>
            )}
          </div>

          {isJoinZoom && (
            <div
              className="w-full h-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full bg-emerald-600 dark:bg-emerald-500 transition-[width] duration-700"
                style={{ width: `${liveStatus.progressPercent}%` }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <div className="text-xs">
          {attended ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Attended</span>
            </span>
          ) : isExpired ? (
            <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Missed (0%)</span>
            </span>
          ) : isJoinZoom ? (
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Session open — click to attend
            </span>
          ) : (
            <span className="text-slate-500 dark:text-slate-400">
              {isLocked ? 'Awaiting scheduled start' : 'Pending'}
            </span>
          )}
        </div>

        <div className="shrink-0">
          {isJoinZoom && hasZoom ? (
            <a
              href={zoomUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void onJoinZoom(liveStatus)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Join Zoom</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : isJoinZoom ? (
            <button
              type="button"
              onClick={() => void onJoinZoom(liveStatus)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white transition-colors whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5" />
              <span>Join Zoom</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onBlockedSelect(liveStatus)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                isExpired
                  ? 'border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 hover:bg-red-50/60 dark:hover:bg-red-950/30'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {isExpired ? <AlertCircle className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{liveStatus.statusLabel}</span>
            </button>
          )}
        </div>
      </div>

      {courseId && (
        <CourseResourceLibrary
          courseId={courseId}
          courseCode={courseCode}
          courseTitle={courseTitle}
          materials={materials}
          onOpenFullRepository={onOpenFullRepository}
        />
      )}
    </article>
  );
}
