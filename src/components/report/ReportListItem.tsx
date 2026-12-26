// One report in a student's list: a tappable card that opens the report page.

import Link from "next/link";
import { StatusBadge } from "@/components/Badges";
import { formatDate } from "@/lib/format";
import { CATEGORY_LABELS, type ReportDoc, type WithId } from "@/lib/types";

export function ReportListItem({ report }: { report: WithId<ReportDoc> }) {
  return (
    <Link
      href={`/reports/${encodeURIComponent(report.id)}`}
      className="block rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-300 hover:bg-blue-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="font-semibold text-slate-900">{report.reference}</span>
        <StatusBadge status={report.status} />
      </div>
      <p className="mt-1 text-sm break-words text-slate-800">
        {report.buildingName} · {report.location}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
        <span>{CATEGORY_LABELS[report.category] ?? report.category}</span>
        <span>
          Submitted{" "}
          <time dateTime={report.createdAt?.toDate().toISOString()}>{formatDate(report.createdAt)}</time>
        </span>
      </p>
    </Link>
  );
}
