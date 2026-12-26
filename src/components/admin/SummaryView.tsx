"use client";

// /admin/summary (FR-15): totals, counts by status and category, and the average time to
// resolve. Every figure is shown as text; the bars are decoration only.

import { useMemo } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { Card, PageHeader } from "@/components/ui/Card";
import { useAllReports } from "@/lib/data/live";
import { formatHours } from "@/lib/format";
import { CATEGORIES, CATEGORY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/types";
import {
  averageResolveTime,
  averageResolveTimeByCategory,
  countByCategory,
  countByStatus,
  reportTotals,
  shareOf,
} from "./reportStats";

const numberFormat = new Intl.NumberFormat("en-GB");

function plural(count: number, word: string): string {
  return `${numberFormat.format(count)} ${word}${count === 1 ? "" : "s"}`;
}

function StatTile({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <dt className="text-sm font-medium text-slate-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold text-slate-900 tabular-nums">{numberFormat.format(value)}</dd>
      <dd className="mt-1 text-xs text-slate-500">{note}</dd>
    </div>
  );
}

interface BarRow {
  key: string;
  label: string;
  count: number;
}

/** A table of counts with a share of the total and a decorative bar for each row. */
function CountTable({ caption, heading, rows, total }: { caption: string; heading: string; rows: BarRow[]; total: number }) {
  return (
    <table className="mt-3 w-full table-fixed text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
        <tr>
          <th scope="col" className="w-[36%] py-2 pr-2 text-left">
            {heading}
          </th>
          <th scope="col" className="w-[24%] px-2 py-2 text-right">
            Reports
          </th>
          <th scope="col" className="py-2 pl-2 text-left">
            Share
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((row) => {
          const share = shareOf(row.count, total);
          return (
            <tr key={row.key}>
              <th scope="row" className="py-2.5 pr-2 text-left font-medium text-slate-800">
                {row.label}
              </th>
              <td className="px-2 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                {numberFormat.format(row.count)}
              </td>
              <td className="py-2.5 pl-2">
                <div className="flex items-center gap-2">
                  <div aria-hidden="true" className="h-2 min-w-0 flex-1 rounded-r bg-blue-100">
                    <div className="h-2 rounded-r bg-blue-600" style={{ width: `${share}%` }} />
                  </div>
                  <span className="w-10 shrink-0 text-right text-slate-600 tabular-nums">{Math.round(share)}%</span>
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function SummaryView() {
  const reports = useAllReports();

  const stats = useMemo(() => {
    const byStatus = countByStatus(reports.data);
    const byCategory = countByCategory(reports.data);
    return {
      totals: reportTotals(reports.data),
      statusRows: STATUSES.map((status) => ({ key: status, label: STATUS_LABELS[status], count: byStatus[status] })),
      categoryRows: CATEGORIES.map((category) => ({
        key: category,
        label: CATEGORY_LABELS[category],
        count: byCategory[category],
      })),
      resolve: averageResolveTime(reports.data),
      resolveByCategory: averageResolveTimeByCategory(reports.data),
    };
  }, [reports.data]);

  const header = <PageHeader title="Summary" description="Live figures across every report in the system." />;

  if (reports.loading) {
    return (
      <>
        {header}
        <LoadingState label="Loading figures…" />
      </>
    );
  }

  if (reports.error) {
    return (
      <>
        {header}
        <ErrorState title="Could not load the figures" message={reports.error} />
      </>
    );
  }

  if (reports.data.length === 0) {
    return (
      <>
        {header}
        <EmptyState title="No reports yet" message="The summary fills in as soon as students submit reports." />
      </>
    );
  }

  const { totals, statusRows, categoryRows, resolve, resolveByCategory } = stats;

  return (
    <>
      {header}

      <section aria-labelledby="totals-heading" className="mb-6">
        <h2 id="totals-heading" className="sr-only">
          Totals
        </h2>
        <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatTile label="All reports" value={totals.all} note="Every report ever submitted" />
          <StatTile label="Open reports" value={totals.open} note="Not closed or rejected" />
          <StatTile label="Resolved or closed" value={totals.resolvedOrClosed} note="Fixed, or confirmed fixed" />
        </dl>
      </section>

      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold text-slate-900">Reports by status</h2>
          <CountTable caption="Number of reports in each status" heading="Status" rows={statusRows} total={totals.all} />
        </Card>
        <Card>
          <h2 className="text-lg font-semibold text-slate-900">Reports by category</h2>
          <CountTable
            caption="Number of reports in each category"
            heading="Category"
            rows={categoryRows}
            total={totals.all}
          />
        </Card>
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-slate-900">Average time to resolve</h2>
        <p className="mt-1 text-sm text-slate-600">From when a report is submitted to when it is marked resolved.</p>

        {resolve.count === 0 ? (
          <p className="mt-4 text-sm text-slate-700">No reports have been resolved yet.</p>
        ) : (
          <>
            <p className="mt-4 text-3xl font-semibold text-slate-900">{formatHours(resolve.averageHours)}</p>
            <p className="mt-1 text-sm text-slate-600">Based on {plural(resolve.count, "resolved report")}.</p>

            <table className="mt-5 w-full table-fixed text-sm">
              <caption className="sr-only">Average time to resolve by category</caption>
              <thead className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="py-2 pr-2 text-left">
                    Category
                  </th>
                  <th scope="col" className="px-2 py-2 text-right">
                    Average
                  </th>
                  <th scope="col" className="py-2 pl-2 text-right">
                    Based on
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {CATEGORIES.map((category) => {
                  const row = resolveByCategory[category];
                  return (
                    <tr key={category}>
                      <th scope="row" className="py-2.5 pr-2 text-left font-medium text-slate-800">
                        {CATEGORY_LABELS[category]}
                      </th>
                      <td className="px-2 py-2.5 text-right text-slate-900 tabular-nums">
                        {formatHours(row.averageHours)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-slate-600 tabular-nums">
                        {plural(row.count, "report")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        )}
      </Card>
    </>
  );
}
