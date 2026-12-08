import React, { useEffect, useState } from 'react';
import { BellRing, Check, Mail, Send } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import type { AlertDeliveryChannel, StudentAbsenteeismSummary } from '../utils/absenteeism';

interface AbsenteeismToolbarControlsProps {
  highAbsenteeismOnly: boolean;
  onToggleHighAbsenteeismOnly: () => void;
  flaggedCount: number;
  defaultChannel: AlertDeliveryChannel;
  onChangeDefaultChannel: (channel: AlertDeliveryChannel) => void;
  onBulkSendFlagged?: () => Promise<void>;
  sendingBulk?: boolean;
}

export function AbsenteeismToolbarControls({
  highAbsenteeismOnly,
  onToggleHighAbsenteeismOnly,
  flaggedCount,
  defaultChannel,
  onChangeDefaultChannel,
  onBulkSendFlagged,
  sendingBulk = false,
}: AbsenteeismToolbarControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-xs">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={highAbsenteeismOnly}
          onClick={onToggleHighAbsenteeismOnly}
          className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
        >
          <span
            className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
              highAbsenteeismOnly
                ? 'bg-[#9E0B1E] dark:bg-rose-500'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                highAbsenteeismOnly ? 'translate-x-3.5' : 'translate-x-0.5'
              }`}
            />
          </span>
          <span>
            High Absenteeism Filter{' '}
            <span
              className={`font-inter tabular-nums font-semibold ${
                flaggedCount > 0
                  ? 'text-[#9E0B1E] dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              ({flaggedCount})
            </span>
          </span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />

        <div className="flex items-center gap-1.5">
          <span className="text-slate-500 dark:text-slate-400">Alert Mode:</span>
          <div
            role="group"
            aria-label="Default absenteeism notification channel"
            className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
          >
            {(
              [
                { id: 'in_portal', label: 'In-Portal' },
                { id: 'email', label: 'Urgent Email' },
                { id: 'both', label: 'Both' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeDefaultChannel(opt.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                  defaultChannel === opt.id
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {onBulkSendFlagged && flaggedCount > 0 && (
        <button
          type="button"
          disabled={sendingBulk}
          onClick={() => void onBulkSendFlagged()}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-md bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
        >
          <BellRing className="w-3 h-3" />
          <span>
            {sendingBulk
              ? 'Dispatching Alerts...'
              : `Notify High-Absenteeism (${flaggedCount})`}
          </span>
        </button>
      )}
    </div>
  );
}

interface StudentAbsenteeismRowControlProps {
  studentUid?: string;
  studentName: string;
  regNumber: string;
  summary: StudentAbsenteeismSummary;
  defaultChannel: AlertDeliveryChannel;
  lastSentChannel?: string | null;
  onAlertDispatched?: (regNumber: string, label: string) => void;
}

export function StudentAbsenteeismRowControl({
  studentUid,
  studentName,
  regNumber,
  summary,
  defaultChannel,
  lastSentChannel = null,
  onAlertDispatched,
}: StudentAbsenteeismRowControlProps) {
  const { sendAbsenteeismAlert } = useAcademic();
  const [toggleActive, setToggleActive] = useState(false);
  const [channel, setChannel] = useState<AlertDeliveryChannel>(defaultChannel);
  const [emailInput, setEmailInput] = useState('');
  const [sending, setSending] = useState(false);
  const [localSentStatus, setLocalSentStatus] = useState<string | null>(lastSentChannel);

  useEffect(() => {
    setChannel(defaultChannel);
  }, [defaultChannel]);

  useEffect(() => {
    if (lastSentChannel) setLocalSentStatus(lastSentChannel);
  }, [lastSentChannel]);

  const handleDispatch = async () => {
    setSending(true);
    try {
      const res = await sendAbsenteeismAlert({
        studentUid,
        studentName,
        regNumber,
        channel,
        absentCount: summary.absentCount,
        attendanceRate: summary.attendanceRate,
        recipientEmail: emailInput.trim() || undefined,
      });

      const statusText =
        res.emailDispatchStatus === 'sent_smtp' && res.inPortalSent
          ? 'Sent (Email + In-Portal)'
          : res.emailDispatchStatus === 'sent_smtp'
            ? 'Sent (Urgent Email)'
            : res.inPortalSent
              ? 'Sent (In-Portal Alert)'
              : 'Attempted';

      setLocalSentStatus(statusText);
      onAlertDispatched?.(regNumber, statusText);
      setToggleActive(false);
    } finally {
      setSending(false);
    }
  };

  if (summary.totalSessions === 0 && !summary.isHighAbsenteeism) {
    return null;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-inter tabular-nums">
          <span
            className={
              summary.isHighAbsenteeism
                ? 'font-semibold text-[#9E0B1E] dark:text-rose-400'
                : 'text-slate-600 dark:text-slate-400'
            }
          >
            {summary.isHighAbsenteeism ? 'High Absenteeism' : 'Attendance'}:{' '}
            {summary.attendanceRate !== null ? `${summary.attendanceRate}%` : '—'}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-600 dark:text-slate-400">
            {summary.absentCount} Absence{summary.absentCount === 1 ? '' : 's'} / {summary.totalSessions} Session{summary.totalSessions === 1 ? '' : 's'}
          </span>
          {localSentStatus && (
            <>
              <span className="text-slate-400">·</span>
              <span className="inline-flex items-center gap-1 font-sans font-medium text-emerald-700 dark:text-emerald-400">
                <Check className="w-3 h-3" />
                <span>{localSentStatus}</span>
              </span>
            </>
          )}
        </div>

        {(summary.isHighAbsenteeism || summary.absentCount > 0) && (
          <button
            type="button"
            role="switch"
            aria-checked={toggleActive}
            onClick={() => setToggleActive((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:text-[#9E0B1E] dark:hover:text-rose-300"
          >
            <span
              className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                toggleActive
                  ? 'bg-[#9E0B1E] dark:bg-rose-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  toggleActive ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>Urgent Alert</span>
          </button>
        )}
      </div>

      {toggleActive && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-xs">
          <div
            role="group"
            aria-label={`Select alert delivery for ${studentName}`}
            className="inline-flex rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5"
          >
            <button
              type="button"
              onClick={() => setChannel('in_portal')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                channel === 'in_portal'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <BellRing className="w-3 h-3" />
              <span>In-Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setChannel('email')}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                channel === 'email'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Mail className="w-3 h-3" />
              <span>Urgent Email</span>
            </button>
            <button
              type="button"
              onClick={() => setChannel('both')}
              className={`px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                channel === 'both'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Both
            </button>
          </div>

          {(channel === 'email' || channel === 'both') && (
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Student email (optional for SMTP)..."
              aria-label={`Student email for ${studentName}`}
              className="flex-1 min-w-[180px] px-2.5 py-1 text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          )}

          <button
            type="button"
            disabled={sending}
            onClick={() => void handleDispatch()}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-md bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
          >
            <Send className="w-3 h-3" />
            <span>{sending ? 'Sending...' : 'Send Urgent Alert'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
