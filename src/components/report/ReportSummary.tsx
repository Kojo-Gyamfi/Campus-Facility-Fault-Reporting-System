// The details of one report. Shared by /reports/[id] and /admin/reports/[id].

import type { ReactNode } from "react";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { formatDateTime } from "@/lib/format";
import { CATEGORY_LABELS, type ReportDoc, type WithId } from "@/lib/types";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-0.5 py-2 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm font-medium text-slate-600">{label}</dt>
      <dd className="text-sm text-slate-900 sm:col-span-2">{children}</dd>
    </div>
  );
}

export function ReportSummary({
  report,
  showReporter = false,
}: {
  report: WithId<ReportDoc>;
  /** Show the reporter's name and email (admins and the assigned technician only, NFR-04). */
  showReporter?: boolean;
}) {
  return (
    <section aria-labelledby="report-details-heading" className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 id="report-details-heading" className="sr-only">
        Report details
      </h2>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={report.status} />
        <PriorityBadge priority={report.priority} />
      </div>

      <dl className="divide-y divide-slate-100">
        <Row label="Building">{report.buildingName}</Row>
        <Row label="Room or place">{report.location}</Row>
        <Row label="Category">{CATEGORY_LABELS[report.category] ?? report.category}</Row>
        {showReporter && (
          <Row label="Reported by">
            {report.reporterName}
            {report.reporterEmail && <span className="block text-slate-600">{report.reporterEmail}</span>}
          </Row>
        )}
        <Row label="Technician">{report.technicianName ?? <span className="text-slate-500">Not assigned yet</span>}</Row>
        <Row label="Submitted">{formatDateTime(report.createdAt)}</Row>
        <Row label="Last updated">{formatDateTime(report.updatedAt)}</Row>
        {report.resolvedAt && <Row label="Resolved">{formatDateTime(report.resolvedAt)}</Row>}
      </dl>

      <div className="mt-4 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-medium text-slate-600">Description</h3>
        <p className="mt-1 whitespace-pre-line text-sm text-slate-900">{report.description}</p>
      </div>
    </section>
  );
}
