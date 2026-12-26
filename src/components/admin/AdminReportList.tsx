// The dashboard's report results: stacked cards on small screens, a table on wide ones.

import Link from "next/link";
import { PriorityBadge, StatusBadge } from "@/components/Badges";
import { formatDate } from "@/lib/format";
import { CATEGORY_LABELS, type ReportDoc, type WithId } from "@/lib/types";

function reportHref(id: string): string {
  return `/admin/reports/${encodeURIComponent(id)}`;
}

function Technician({ name }: { name: string | null }) {
  return name ? <>{name}</> : <span className="text-slate-500">Unassigned</span>;
}

function ReportCard({ report }: { report: WithId<ReportDoc> }) {
  return (
    <article className="relative h-full rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-blue-300 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-blue-600">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="text-base font-semibold">
          {/* The link covers the whole card, so any tap on it opens the report. */}
          <Link
            href={reportHref(report.id)}
            className="text-blue-800 after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none"
          >
            {report.reference}
          </Link>
        </h3>
        <time className="text-xs text-slate-500">{formatDate(report.createdAt)}</time>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <StatusBadge status={report.status} />
        <PriorityBadge priority={report.priority} />
      </div>

      <p className="mt-3 text-sm font-medium text-slate-900 wrap-anywhere">
        {report.buildingName} · {report.location}
      </p>

      <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-500">Category</dt>
        <dd className="text-slate-800">{CATEGORY_LABELS[report.category] ?? report.category}</dd>
        <dt className="text-slate-500">Reporter</dt>
        <dd className="text-slate-800 wrap-anywhere">{report.reporterName}</dd>
        <dt className="text-slate-500">Technician</dt>
        <dd className="text-slate-800 wrap-anywhere">
          <Technician name={report.technicianName} />
        </dd>
      </dl>
    </article>
  );
}

function ReportTable({ reports }: { reports: WithId<ReportDoc>[] }) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
          <tr>
            <th scope="col" className="w-28 px-4 py-3">
              Reference
            </th>
            <th scope="col" className="w-36 px-3 py-3">
              Status
            </th>
            <th scope="col" className="px-3 py-3">
              Building and location
            </th>
            <th scope="col" className="w-28 px-3 py-3">
              Category
            </th>
            <th scope="col" className="px-3 py-3">
              Reporter
            </th>
            <th scope="col" className="px-3 py-3">
              Technician
            </th>
            <th scope="col" className="w-28 px-4 py-3">
              Submitted
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {reports.map((report) => (
            <tr key={report.id} className="align-top hover:bg-slate-50">
              <th scope="row" className="px-4 py-2 font-semibold">
                <Link
                  href={reportHref(report.id)}
                  className="inline-flex min-h-11 items-center text-blue-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {report.reference}
                </Link>
              </th>
              <td className="px-3 py-3">
                <div className="flex flex-col items-start gap-1">
                  <StatusBadge status={report.status} />
                  <PriorityBadge priority={report.priority} />
                </div>
              </td>
              <td className="px-3 py-3 wrap-anywhere">
                <span className="block font-medium text-slate-900">{report.buildingName}</span>
                <span className="block text-slate-600">{report.location}</span>
              </td>
              <td className="px-3 py-3 text-slate-800">{CATEGORY_LABELS[report.category] ?? report.category}</td>
              <td className="px-3 py-3 text-slate-800 wrap-anywhere">{report.reporterName}</td>
              <td className="px-3 py-3 text-slate-800 wrap-anywhere">
                <Technician name={report.technicianName} />
              </td>
              <td className="px-4 py-3 text-slate-600">
                <time>{formatDate(report.createdAt)}</time>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AdminReportList({ reports }: { reports: WithId<ReportDoc>[] }) {
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 lg:hidden">
        {reports.map((report) => (
          <li key={report.id}>
            <ReportCard report={report} />
          </li>
        ))}
      </ul>
      <div className="hidden lg:block">
        <ReportTable reports={reports} />
      </div>
    </>
  );
}
