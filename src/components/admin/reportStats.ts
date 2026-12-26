// Counts and averages for the admin dashboard and the summary page (FR-11, FR-15).
// Pure, so it is unit tested.

import { hoursBetween } from "@/lib/format";
import { CATEGORIES, STATUSES, isFinalStatus, type Category, type ReportDoc, type Status } from "@/lib/types";

export function countByStatus(reports: readonly Pick<ReportDoc, "status">[]): Record<Status, number> {
  const counts = Object.fromEntries(STATUSES.map((status) => [status, 0])) as Record<Status, number>;
  for (const report of reports) {
    if (report.status in counts) counts[report.status] += 1;
  }
  return counts;
}

export function countByCategory(reports: readonly Pick<ReportDoc, "category">[]): Record<Category, number> {
  const counts = Object.fromEntries(CATEGORIES.map((category) => [category, 0])) as Record<Category, number>;
  for (const report of reports) {
    if (report.category in counts) counts[report.category] += 1;
  }
  return counts;
}

export interface ReportTotals {
  all: number;
  /** Not closed or rejected. */
  open: number;
  /** Resolved or closed. */
  resolvedOrClosed: number;
}

export function reportTotals(reports: readonly Pick<ReportDoc, "status">[]): ReportTotals {
  let open = 0;
  let resolvedOrClosed = 0;
  for (const report of reports) {
    if (!isFinalStatus(report.status)) open += 1;
    if (report.status === "resolved" || report.status === "closed") resolvedOrClosed += 1;
  }
  return { all: reports.length, open, resolvedOrClosed };
}

export interface ResolveTime {
  /** Mean hours from createdAt to resolvedAt, or null when no report counts. */
  averageHours: number | null;
  /** How many reports the average is based on. */
  count: number;
}

type TimedReport = Pick<ReportDoc, "createdAt" | "resolvedAt">;

/** Average time to resolve, over the reports that have both timestamps in order. */
export function averageResolveTime(reports: readonly TimedReport[]): ResolveTime {
  let total = 0;
  let count = 0;
  for (const report of reports) {
    const hours = hoursBetween(report.createdAt, report.resolvedAt);
    if (hours !== null) {
      total += hours;
      count += 1;
    }
  }
  return { averageHours: count > 0 ? total / count : null, count };
}

export function averageResolveTimeByCategory(
  reports: readonly (TimedReport & Pick<ReportDoc, "category">)[],
): Record<Category, ResolveTime> {
  return Object.fromEntries(
    CATEGORIES.map((category) => [
      category,
      averageResolveTime(reports.filter((report) => report.category === category)),
    ]),
  ) as Record<Category, ResolveTime>;
}

/** `count` as a percentage of `total` (0 to 100), or 0 when the total is 0. */
export function shareOf(count: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.max(0, (count / total) * 100));
}
