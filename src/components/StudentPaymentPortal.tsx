import React, { useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Receipt, ShieldAlert } from 'lucide-react';
import { useAcademic } from '../context/AcademicContext';
import { formatSafeDate, sanitizeMoneyInput, type PaymentMethod } from '../types/academic';

export function StudentPaymentPortal() {
  const {
    currentUser,
    profile,
    institution,
    tuitionAccounts,
    tuitionPayments,
    submitTuitionPayment,
  } = useAcademic();

  const myAccount = useMemo(
    () => tuitionAccounts.find((t) => t.studentUid === currentUser?.uid) || null,
    [tuitionAccounts, currentUser?.uid]
  );

  const myPayments = useMemo(() => {
    return tuitionPayments
      .filter((p) => p.studentUid === currentUser?.uid)
      .sort((a, b) => (b.id > a.id ? 1 : -1));
  }, [tuitionPayments, currentUser?.uid]);

  const totalTuition = myAccount?.totalTuitionFee ?? institution.defaultSemesterTuition ?? 0;
  const amountPaid = myAccount?.amountPaid ?? 0;
  const balance = Math.max(0, totalTuition - amountPaid);
  const paidPercent =
    myAccount?.paidPercent ??
    (totalTuition > 0 ? Math.min(100, Math.round((amountPaid / totalTuition) * 100)) : amountPaid > 0 ? 100 : 0);

  const courseworkThreshold = institution.courseworkMinTuitionPercent ?? 50;
  const examThreshold = institution.examMinTuitionPercent ?? 80;

  const courseworkApproved = myAccount?.manualApprovalOverride || paidPercent >= courseworkThreshold;
  const examApproved = myAccount?.manualApprovalOverride || paidPercent >= examThreshold;

  const [payAmountInput, setPayAmountInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mobile_money');
  const [referenceCode, setReferenceCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(payAmountInput);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0 || !referenceCode.trim()) return;
    setSubmitting(true);
    try {
      await submitTuitionPayment({
        amountPaid: numericAmount,
        paymentMethod,
        referenceCode: referenceCode.trim().toUpperCase(),
      });
      setPayAmountInput('');
      setReferenceCode('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {profile?.regNumber || 'Student'} · {profile?.semester || institution.academicTerm}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
            Student Tuition &amp; Payment Portal
          </h1>
        </div>
        <div className="text-xs font-inter tabular-nums text-slate-600 dark:text-slate-300">
          Tuition Coverage: <strong className="text-slate-900 dark:text-white">{paidPercent}%</strong>
          {myAccount?.manualApprovalOverride ? ' · Administrative Clearance Override' : ''}
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Semester Tuition Fee</div>
          <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
            {totalTuition.toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Paid</div>
          <div className="text-2xl font-bold font-inter tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {amountPaid.toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Outstanding Balance</div>
          <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
            {balance.toLocaleString()}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tuition Progress</div>
          <div className="text-2xl font-bold font-inter tabular-nums text-slate-900 dark:text-white mt-1">
            {paidPercent}%
          </div>
        </div>
      </div>

      {/* Assessment Approval Clearance Readiness */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Institutional Assessment Approval Terms
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Access to coursework &amp; examination answer sheets depends on tuition terms
          </span>
        </div>

        <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className="h-full bg-slau-gradient transition-all"
            style={{ width: `${Math.min(100, Math.max(0, paidPercent))}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-3">
            {courseworkApproved ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Coursework Clearance · {courseworkApproved ? 'Approved' : 'Not Approved'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Standard institutional threshold: <span className="font-inter">{courseworkThreshold}%</span> paid
                (Your status: <span className="font-inter">{paidPercent}%</span>)
              </div>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-3">
            {examApproved ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Examination Clearance · {examApproved ? 'Approved' : 'Not Approved'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Standard institutional threshold: <span className="font-inter">{examThreshold}%</span> paid
                (Your status: <span className="font-inter">{paidPercent}%</span>)
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Record Payment + Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handlePayment}
          className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Make Tuition Payment
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Submit a tuition installment to update your clearance percentage for coursework and examinations in real time.
          </p>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Payment Amount
            </label>
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder="0"
              value={payAmountInput}
              onChange={(e) => setPayAmountInput(sanitizeMoneyInput(e.target.value))}
              className="w-full px-3.5 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Payment Method
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="mobile_money">Mobile Money</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Debit / Credit Card</option>
              <option value="bursar_voucher">Bursar / Scholarship Voucher</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Payment Reference / Receipt Code
            </label>
            <input
              type="text"
              required
              maxLength={64}
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="e.g., TXN-2026-88412"
              className="w-full px-3.5 py-2 text-sm font-inter rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-medium rounded-lg bg-[#9E0B1E] hover:bg-[#7F0918] text-white disabled:opacity-50 transition-colors"
          >
            {submitting ? 'Processing Payment...' : 'Record Tuition Payment'}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Receipt className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Tuition Payment History ({myPayments.length})
            </h2>
          </div>

          {myPayments.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No tuition payments recorded for this semester yet.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-4 font-medium">Reference</th>
                    <th className="py-2.5 pr-4 font-medium">Method</th>
                    <th className="py-2.5 pr-4 font-medium">Date</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {myPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-inter text-xs font-semibold text-slate-900 dark:text-white">
                        {p.referenceCode}
                      </td>
                      <td className="py-3 pr-4 text-xs capitalize text-slate-600 dark:text-slate-300">
                        {p.paymentMethod.replace('_', ' ')}
                      </td>
                      <td className="py-3 pr-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatSafeDate(p.createdAt) || 'Just now'}
                      </td>
                      <td className="py-3 pr-4 text-xs capitalize text-emerald-700 dark:text-emerald-400">
                        {p.status.replace('_', ' ')}
                      </td>
                      <td className="py-3 text-right font-inter tabular-nums text-xs font-semibold">
                        {p.amountPaid.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
