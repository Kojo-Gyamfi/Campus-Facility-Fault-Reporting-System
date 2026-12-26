import { PRIORITY_LABELS, STATUS_LABELS, type Priority, type Status } from "@/lib/types";

const PILL = "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset";

const STATUS_STYLES: Record<Status, string> = {
  submitted: "bg-sky-50 text-sky-800 ring-sky-200",
  assigned: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  in_progress: "bg-amber-50 text-amber-900 ring-amber-200",
  resolved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  closed: "bg-slate-100 text-slate-700 ring-slate-300",
  reopened: "bg-orange-50 text-orange-800 ring-orange-200",
  rejected: "bg-rose-50 text-rose-800 ring-rose-200",
};

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`${PILL} ${STATUS_STYLES[status]}`}>{STATUS_LABELS[status]}</span>;
}

const PRIORITY_STYLES: Record<Priority, string> = {
  high: "bg-rose-50 text-rose-800 ring-rose-200",
  medium: "bg-amber-50 text-amber-900 ring-amber-200",
  low: "bg-slate-50 text-slate-700 ring-slate-200",
};

export function PriorityBadge({ priority }: { priority: Priority | null }) {
  if (!priority) {
    return <span className={`${PILL} bg-white text-slate-500 ring-slate-200`}>No priority</span>;
  }
  return <span className={`${PILL} ${PRIORITY_STYLES[priority]}`}>{PRIORITY_LABELS[priority]} priority</span>;
}
