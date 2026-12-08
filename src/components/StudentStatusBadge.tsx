import React from 'react';
import { CheckCircle2, Clock, ShieldBan } from 'lucide-react';
import type { StudentAccountStatus } from '../types/academic';

export function StudentStatusBadge({ status }: { status: StudentAccountStatus }) {
  if (status === 'deactivated') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-900/70 bg-rose-50 dark:bg-rose-950/40 text-[11px] font-semibold text-rose-700 dark:text-rose-400 whitespace-nowrap">
        <ShieldBan className="w-3 h-3 shrink-0" />
        <span>Deactivated</span>
      </span>
    );
  }
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/40 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3 shrink-0" />
        <span>Active</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-900/70 bg-amber-50 dark:bg-amber-950/40 text-[11px] font-semibold text-amber-700 dark:text-amber-400 whitespace-nowrap">
      <Clock className="w-3 h-3 shrink-0" />
      <span>Pending</span>
    </span>
  );
}
