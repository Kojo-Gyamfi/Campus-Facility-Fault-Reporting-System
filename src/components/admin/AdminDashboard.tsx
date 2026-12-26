"use client";

// /admin (FR-11): counts by status, filters and every report, newest first.
// The filters live in the URL query, so a refresh, a shared link or the Back button keeps them.

import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { StatusBadge } from "@/components/Badges";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { Button } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { SelectField } from "@/components/ui/Field";
import { useAllReports } from "@/lib/data/live";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  isStatus,
  type Status,
} from "@/lib/types";
import { AdminReportList } from "./AdminReportList";
import {
  NO_FILTERS,
  buildingOptions,
  filterReports,
  filtersToQuery,
  hasFilters,
  isCategory,
  isPriorityFilter,
  parseFilters,
  type ReportFilters,
} from "./reportFilters";
import { countByStatus } from "./reportStats";

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function StatusCounts({
  counts,
  active,
  onSelect,
}: {
  counts: Record<Status, number>;
  active: Status | null;
  onSelect: (status: Status) => void;
}) {
  return (
    <section aria-labelledby="status-counts-heading" className="mb-6">
      <h2 id="status-counts-heading" className="text-sm font-semibold text-slate-700">
        Reports by status
      </h2>
      <p className="mt-0.5 text-sm text-slate-600">Select a status to show only those reports.</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STATUSES.map((status) => {
          const pressed = active === status;
          return (
            <li key={status}>
              <button
                type="button"
                aria-pressed={pressed}
                aria-label={`${STATUS_LABELS[status]}: ${plural(counts[status], "report")}`}
                onClick={() => onSelect(status)}
                className={`flex min-h-11 w-full flex-col items-start gap-1.5 rounded-lg border px-3 py-2.5 text-left shadow-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                  pressed ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600" : "border-slate-200 bg-white hover:bg-slate-50"
                }`}
              >
                <span className="text-2xl leading-none font-semibold text-slate-900 tabular-nums">{counts[status]}</span>
                <StatusBadge status={status} />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function AdminDashboard() {
  const searchParams = useSearchParams();
  const urlQuery = searchParams.toString();
  const reports = useAllReports();

  // Filters are kept in state so the selects update at once, and mirrored to the URL.
  // When the URL changes from outside (for example the Dashboard link), follow it.
  const [view, setView] = useState(() => ({ urlQuery, filters: parseFilters(searchParams) }));
  if (view.urlQuery !== urlQuery) {
    setView({ urlQuery, filters: parseFilters(searchParams) });
  }
  const filters = view.filters;

  function applyFilters(next: ReportFilters) {
    setView((current) => ({ ...current, filters: next }));
    const query = filtersToQuery(next);
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  function update(change: Partial<ReportFilters>) {
    applyFilters({ ...filters, ...change });
  }

  const counts = useMemo(() => countByStatus(reports.data), [reports.data]);
  const buildings = useMemo(() => buildingOptions(reports.data), [reports.data]);
  const results = useMemo(() => filterReports(reports.data, filters), [reports.data, filters]);
  const filtering = hasFilters(filters);
  const unknownBuilding = filters.buildingId !== null && !buildings.some((b) => b.id === filters.buildingId);

  const header = (
    <PageHeader
      title="Dashboard"
      description="Every report, newest first. Open a report to set its priority, assign a technician or reject it."
    />
  );

  if (reports.loading) {
    return (
      <>
        {header}
        <LoadingState label="Loading reports…" />
      </>
    );
  }

  if (reports.error) {
    return (
      <>
        {header}
        <ErrorState title="Could not load reports" message={reports.error} />
      </>
    );
  }

  if (reports.data.length === 0) {
    return (
      <>
        {header}
        <EmptyState title="No reports yet" message="Reports appear here as soon as students submit them." />
      </>
    );
  }

  const clearButton = (
    <Button variant="secondary" onClick={() => applyFilters(NO_FILTERS)} disabled={!filtering}>
      Clear filters
    </Button>
  );

  return (
    <>
      {header}

      <StatusCounts
        counts={counts}
        active={filters.status}
        onSelect={(status) => update({ status: filters.status === status ? null : status })}
      />

      <Card className="mb-6">
        <h2 className="text-base font-semibold text-slate-900">Filters</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectField
            label="Status"
            value={filters.status ?? ""}
            onChange={(event) => update({ status: isStatus(event.target.value) ? event.target.value : null })}
          >
            <option value="">All statuses</option>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Category"
            value={filters.category ?? ""}
            onChange={(event) => update({ category: isCategory(event.target.value) ? event.target.value : null })}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {CATEGORY_LABELS[category]}
              </option>
            ))}
          </SelectField>

          <SelectField
            label="Building"
            value={filters.buildingId ?? ""}
            onChange={(event) => update({ buildingId: event.target.value || null })}
          >
            <option value="">All buildings</option>
            {buildings.map((building) => (
              <option key={building.id} value={building.id}>
                {building.name}
              </option>
            ))}
            {unknownBuilding && <option value={filters.buildingId ?? ""}>Building with no reports</option>}
          </SelectField>

          <SelectField
            label="Priority"
            value={filters.priority ?? ""}
            onChange={(event) =>
              update({ priority: isPriorityFilter(event.target.value) ? event.target.value : null })
            }
          >
            <option value="">Any priority</option>
            {[...PRIORITIES].reverse().map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
            <option value="none">No priority</option>
          </SelectField>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p aria-live="polite" className="text-sm text-slate-700">
            Showing <span className="font-semibold text-slate-900">{results.length}</span> of{" "}
            <span className="font-semibold text-slate-900">{plural(reports.data.length, "report")}</span>
          </p>
          {clearButton}
        </div>
      </Card>

      <section aria-labelledby="results-heading">
        <h2 id="results-heading" className="sr-only">
          Reports
        </h2>
        {results.length === 0 ? (
          <EmptyState
            title="No reports match these filters"
            message="Try a different status, category, building or priority."
            action={clearButton}
          />
        ) : (
          <AdminReportList reports={results} />
        )}
      </section>
    </>
  );
}
