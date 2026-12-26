// One job on /jobs. The whole card links to the report page, where the Start and Resolve
// buttons live.

import Link from "next/link";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { formatDate } from "@/lib/format";
import { allowedActions, type Actor } from "@/lib/statusRules";
import { ACTION_LABELS, CATEGORY_LABELS, type ReportDoc, type WithId } from "@/lib/types";
import { finishedAt } from "./jobLists";

export function JobCard({ report, viewer }: { report: WithId<ReportDoc>; viewer: Actor }) {
  const done = report.status === "resolved" || report.status === "closed";
  const nextAction = done ? undefined : allowedActions(report, viewer)[0];
  const dateText = done ? `Resolved ${formatDate(finishedAt(report))}` : `Reported ${formatDate(report.createdAt)}`;

  return (
    <Link
      href={`/reports/${report.id}`}
      className={
        "group block h-full rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors " +
        "hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 " +
        "focus-visible:outline-blue-600"
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold text-slate-900">{report.reference}</span>
        <StatusBadge status={report.status} />
        <PriorityBadge priority={report.priority} />
      </div>

      <p className="mt-3 font-semibold text-slate-900">
        {report.buildingName}
        <span className="text-slate-400" aria-hidden="true">
          {" · "}
        </span>
        <span className="sr-only">, </span>
        {report.location}
      </p>
      <p className="mt-0.5 text-sm text-slate-600">{CATEGORY_LABELS[report.category] ?? report.category}</p>
      <p className="mt-2 line-clamp-2 text-sm text-slate-700">{report.description}</p>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm">
        <span className="text-slate-500">{dateText}</span>
        <span className="font-semibold text-blue-700 group-hover:underline">
          {nextAction ? `Next: ${ACTION_LABELS[nextAction]}` : "View details"}
          <span aria-hidden="true"> →</span>
        </span>
      </div>
    </Link>
  );
}
