import React, { useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { getAssessmentApprovalStatus, type Assessment } from '../types/academic';
import { exportAnswerSheetPdf } from '../utils/pdfExport';

interface AnswerSheetModalProps {
  assessment: Assessment;
  onClose: () => void;
  onOpenPaymentPortal?: () => void;
}

export function AnswerSheetModal({
  assessment,
  onClose,
  onOpenPaymentPortal,
}: AnswerSheetModalProps) {
  const {
    currentUser,
    profile,
    institution,
    tuitionAccounts,
    assessmentSubmissions,
    submitAnswerSheet,
    pushToast,
  } = useAcademic();

  const studentTuitionAccount = useMemo(
    () => tuitionAccounts.find((t) => t.studentUid === currentUser?.uid) || null,
    [tuitionAccounts, currentUser?.uid]
  );

  const existingSubmission = useMemo(
    () =>
      assessmentSubmissions.find(
        (s) => s.assessmentId === assessment.id && s.studentUid === currentUser?.uid
      ) || null,
    [assessmentSubmissions, assessment.id, currentUser?.uid]
  );

  const approval = useMemo(
    () => getAssessmentApprovalStatus(assessment, studentTuitionAccount, institution),
    [assessment, studentTuitionAccount, institution]
  );

  const [yearOfStudy, setYearOfStudy] = useState(
    existingSubmission?.yearOfStudy || profile?.yearOfStudy || 'Year 1'
  );
  const [semester, setSemester] = useState(
    existingSubmission?.semester || profile?.semester || institution.academicTerm
  );
  const [answerText, setAnswerText] = useState(existingSubmission?.answerText || '');
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [clipboardBlockedWarning, setClipboardBlockedWarning] = useState(false);

  const copyPasteAllowed = assessment.allowCopyPaste === true;
  const downloadAllowed = assessment.allowAnswerSheetDownload !== false;

  const blockClipboardAction = (e: React.ClipboardEvent | React.MouseEvent) => {
    if (copyPasteAllowed) return;
    e.preventDefault();
    setClipboardBlockedWarning(true);
    pushToast({
      title: 'Copy & Paste Disabled',
      message: 'The course lecturer has disabled copy, cut, and paste for this assessment.',
      tone: 'warning',
    });
  };

  const handleSaveSubmission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!approval.approved) return;
    setSaving(true);
    try {
      await submitAnswerSheet({
        assessment,
        yearOfStudy,
        semester,
        answerText,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!profile || !downloadAllowed || !approval.approved) return;
    setDownloading(true);
    try {
      await exportAnswerSheetPdf({
        institution,
        assessment,
        profile,
        yearOfStudy,
        semester,
        answerText,
      });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden my-6">
        {/* Top Modal Bar */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <div className="text-xs font-inter text-slate-500 dark:text-slate-400">
              {assessment.courseCode} · {assessment.type.toUpperCase()} · Due {assessment.dueDate}
            </div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
              {assessment.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close answer sheet"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
          {/* Approval Clearance Status Banner */}
          <div
            className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              approval.approved
                ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30'
                : 'border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30'
            }`}
          >
            <div className="flex items-start gap-3">
              {approval.approved ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div
                  className={`text-sm font-bold ${
                    approval.approved
                      ? 'text-emerald-900 dark:text-emerald-200'
                      : 'text-red-900 dark:text-red-200'
                  }`}
                >
                  {approval.approved ? 'Approved' : 'Not Approved'}
                </div>
                <div className="text-xs text-slate-700 dark:text-slate-300 mt-0.5">
                  {approval.reason}
                </div>
              </div>
            </div>

            <div className="text-xs font-inter tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
              Paid: {approval.paidPercent}% / Required: {approval.requiredPercent}%
            </div>
          </div>

          {!approval.approved ? (
            /* Tuition Clearance Blocked View */
            <div className="py-8 px-4 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-xl space-y-4">
              <Lock className="w-8 h-8 text-slate-400 mx-auto" />
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Tuition Clearance Required to Open Answer Sheet
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Institutional terms require at least{' '}
                  <span className="font-inter font-semibold">{approval.requiredPercent}%</span>{' '}
                  semester tuition paid to access this {assessment.type}. Your current tuition
                  coverage is <span className="font-inter font-semibold">{approval.paidPercent}%</span>.
                </p>
              </div>
              {onOpenPaymentPortal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPaymentPortal();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Open Student Payment Portal</span>
                </button>
              )}
            </div>
          ) : (
            /* Approved Official University Answer Sheet */
            <form onSubmit={handleSaveSubmission} className="space-y-5">
              {/* Official University Branding Header */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-xl p-4 sm:p-5 bg-slate-50/70 dark:bg-slate-950/60 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#9E0B1E]/30">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-12 sm:h-14 overflow-hidden shrink-0 flex items-center justify-center">
                      {institution.logoUrl ? (
                        <img
                          src={institution.logoUrl}
                          alt="University Logo"
                          referrerPolicy="no-referrer"
                          className="h-full w-auto max-w-[200px] sm:max-w-[260px] object-contain dark:brightness-110 hover:opacity-80 transition-opacity"
                        />
                      ) : (
                        <Building2 className="w-5 h-5 text-[#9E0B1E]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Official {assessment.type.toUpperCase()} Answer Sheet · {assessment.courseCode}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs font-inter text-emerald-700 dark:text-emerald-400 font-semibold shrink-0">
                    STATUS: APPROVED
                  </div>
                </div>

                {/* Candidate Spaces: Name, Registration Number, Year of Study, Semester */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Student&apos;s Name
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={profile?.displayName || ''}
                      className="w-full px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Registration Number
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={profile?.regNumber || 'Not Assigned'}
                      className="w-full px-3 py-2 text-sm font-inter font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Year of Study
                    </label>
                    <select
                      value={yearOfStudy}
                      onChange={(e) => setYearOfStudy(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      {['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'].map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                      Semester
                    </label>
                    <input
                      type="text"
                      required
                      value={semester}
                      onChange={(e) => setSemester(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              </div>

              {/* Assessment Policy Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 pb-3">
                <span>
                  Download Answer Sheet:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {downloadAllowed ? 'Allowed by Lecturer' : 'Disabled by Lecturer'}
                  </strong>
                </span>
                <span>
                  Copy &amp; Paste:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {copyPasteAllowed ? 'Allowed by Lecturer' : 'Disabled by Lecturer'}
                  </strong>
                </span>
              </div>

              {/* Questions / Instructions */}
              {assessment.description && (
                <div
                  onCopy={blockClipboardAction}
                  onCut={blockClipboardAction}
                  onContextMenu={blockClipboardAction}
                  className={`rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-white dark:bg-slate-950 ${
                    copyPasteAllowed ? '' : 'select-none'
                  }`}
                >
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                    Questions &amp; Instructions
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {assessment.description}
                  </p>
                </div>
              )}

              {/* Clipboard Warning if Triggered */}
              {!copyPasteAllowed && (
                <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/70 rounded-lg px-3.5 py-2.5">
                  <Ban className="w-4 h-4 shrink-0" />
                  <span>
                    {clipboardBlockedWarning
                      ? 'Clipboard action blocked: Copy, cut, and paste are disabled for this assessment.'
                      : 'Copy and paste are disabled on this answer sheet per lecturer settings.'}
                  </span>
                </div>
              )}

              {/* Candidate Answer Input Area */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Written Response / Answer Sheet Body
                  </label>
                  <span className="text-xs font-inter tabular-nums text-slate-500">
                    {answerText.length} / 10000 chars
                  </span>
                </div>
                <textarea
                  rows={8}
                  maxLength={10000}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  onCopy={blockClipboardAction}
                  onCut={blockClipboardAction}
                  onPaste={blockClipboardAction}
                  onContextMenu={blockClipboardAction}
                  placeholder="Type your answers directly on this official university answer sheet..."
                  className="w-full px-3.5 py-3 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900 dark:focus:ring-slate-400"
                />
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  {downloadAllowed ? (
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={handleDownloadPdf}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      <span>{downloading ? 'Preparing PDF...' : 'Download Answer Sheet (PDF)'}</span>
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Answer sheet PDF download is disabled by the lecturer.
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !answerText.trim()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Saving...' : existingSubmission ? 'Update Submission' : 'Submit Answer Sheet'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
