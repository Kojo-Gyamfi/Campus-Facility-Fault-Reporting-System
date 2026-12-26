// Splits a technician's reports into the two lists on /jobs. Pure, so it can be unit tested.

import type { Priority, ReportDoc, Status, TimestampLike } from "@/lib/types";

/** The report fields the lists need, so tests can pass small objects. */
export type JobFields = Pick<ReportDoc, "status" | "priority" | "createdAt" | "updatedAt" | "resolvedAt">;

const ACTIVE_STATUSES: readonly Status[] = ["assigned", "in_progress"];
const RESOLVED_STATUSES: readonly Status[] = ["resolved", "closed"];

export const RECENTLY_RESOLVED_LIMIT = 10;

/** High first, then medium, then low, then reports with no priority yet. */
const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };
const NO_PRIORITY_RANK = 3;

function priorityRank(priority: Priority | null): number {
  return priority ? PRIORITY_RANK[priority] : NO_PRIORITY_RANK;
}

/** When the job was finished: `resolvedAt`, or `updatedAt` if that is missing. */
export function finishedAt(report: JobFields): TimestampLike | null {
  return report.resolvedAt ?? report.updatedAt;
}

/** Ascending order by time; a missing time counts as later than any real one. */
function compareTimes(a: TimestampLike | null, b: TimestampLike | null): number {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  return a.toMillis() - b.toMillis();
}

export function splitJobs<T extends JobFields>(reports: readonly T[]): { active: T[]; recentlyResolved: T[] } {
  const active = reports
    .filter((report) => ACTIVE_STATUSES.includes(report.status))
    .sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || compareTimes(a.createdAt, b.createdAt));

  // Newest first; reports with no time at all go last.
  const recentlyResolved = reports
    .filter((report) => RESOLVED_STATUSES.includes(report.status))
    .sort((a, b) => {
      const first = finishedAt(a);
      const second = finishedAt(b);
      if (!first || !second) return compareTimes(first, second);
      return compareTimes(second, first);
    })
    .slice(0, RECENTLY_RESOLVED_LIMIT);

  return { active, recentlyResolved };
}
