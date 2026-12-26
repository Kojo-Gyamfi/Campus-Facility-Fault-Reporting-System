// Admin dashboard filters (FR-11): read and write them as a URL query, list the building
// options and filter the reports. Pure, so it is unit tested.

import {
  CATEGORIES,
  PRIORITIES,
  isStatus,
  type Category,
  type Priority,
  type ReportDoc,
  type Status,
} from "@/lib/types";

/** A priority, or "none" for reports that have no priority yet. */
export type PriorityFilter = Priority | "none";

export interface ReportFilters {
  status: Status | null;
  category: Category | null;
  buildingId: string | null;
  priority: PriorityFilter | null;
}

export const NO_FILTERS: ReportFilters = { status: null, category: null, buildingId: null, priority: null };

type FilterableReport = Pick<ReportDoc, "status" | "category" | "buildingId" | "priority" | "createdAt">;

export function isCategory(value: unknown): value is Category {
  return typeof value === "string" && (CATEGORIES as readonly string[]).includes(value);
}

export function isPriorityFilter(value: unknown): value is PriorityFilter {
  return value === "none" || (typeof value === "string" && (PRIORITIES as readonly string[]).includes(value));
}

/** Reads filters from a URL query. Unknown or invalid values are ignored. */
export function parseFilters(params: { get(name: string): string | null }): ReportFilters {
  const status = params.get("status");
  const category = params.get("category");
  const buildingId = params.get("building")?.trim() ?? "";
  const priority = params.get("priority");
  return {
    status: isStatus(status) ? status : null,
    category: isCategory(category) ? category : null,
    buildingId: buildingId === "" ? null : buildingId,
    priority: isPriorityFilter(priority) ? priority : null,
  };
}

/** The URL query for `filters`, without "?", in a fixed order. Empty when nothing is set. */
export function filtersToQuery(filters: ReportFilters): string {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.buildingId) params.set("building", filters.buildingId);
  if (filters.priority) params.set("priority", filters.priority);
  return params.toString();
}

export function hasFilters(filters: ReportFilters): boolean {
  return Boolean(filters.status || filters.category || filters.buildingId || filters.priority);
}

export function matchesFilters(report: FilterableReport, filters: ReportFilters): boolean {
  if (filters.status && report.status !== filters.status) return false;
  if (filters.category && report.category !== filters.category) return false;
  if (filters.buildingId && report.buildingId !== filters.buildingId) return false;
  if (filters.priority && (report.priority ?? "none") !== filters.priority) return false;
  return true;
}

/** Newest first. A report whose server timestamp is still pending counts as the newest. */
export function compareNewestFirst(a: Pick<ReportDoc, "createdAt">, b: Pick<ReportDoc, "createdAt">): number {
  const aTime = a.createdAt?.toMillis() ?? Number.POSITIVE_INFINITY;
  const bTime = b.createdAt?.toMillis() ?? Number.POSITIVE_INFINITY;
  if (aTime === bTime) return 0;
  return aTime > bTime ? -1 : 1;
}

/** The reports that match `filters`, newest first. Does not change the input. */
export function filterReports<T extends FilterableReport>(reports: readonly T[], filters: ReportFilters): T[] {
  return reports.filter((report) => matchesFilters(report, filters)).sort(compareNewestFirst);
}

export interface BuildingOption {
  id: string;
  name: string;
}

/**
 * The distinct buildings found in `reports`, sorted by name. When a building's name
 * differs between reports, the first report's name wins (the newest, given a newest-first list).
 */
export function buildingOptions(reports: readonly Pick<ReportDoc, "buildingId" | "buildingName">[]): BuildingOption[] {
  const names = new Map<string, string>();
  for (const report of reports) {
    if (report.buildingId && !names.has(report.buildingId)) {
      names.set(report.buildingId, report.buildingName || report.buildingId);
    }
  }
  return [...names]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id));
}
