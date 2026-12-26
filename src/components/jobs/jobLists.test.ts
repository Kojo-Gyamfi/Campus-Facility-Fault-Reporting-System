import { describe, expect, it } from "vitest";
import type { Priority, Status, TimestampLike } from "@/lib/types";
import { RECENTLY_RESOLVED_LIMIT, splitJobs, type JobFields } from "./jobLists";

const at = (ms: number): TimestampLike => ({ toMillis: () => ms, toDate: () => new Date(ms) });

type Job = JobFields & { id: string };

function job(
  id: string,
  status: Status,
  options: { priority?: Priority | null; created?: number | null; updated?: number | null; resolved?: number | null } = {},
): Job {
  const { priority = null, created = 0, updated = null, resolved = null } = options;
  return {
    id,
    status,
    priority,
    createdAt: created === null ? null : at(created),
    updatedAt: updated === null ? null : at(updated),
    resolvedAt: resolved === null ? null : at(resolved),
  };
}

const ids = (list: Job[]) => list.map((item) => item.id);

describe("splitJobs: active jobs", () => {
  it("keeps only assigned and in-progress jobs", () => {
    const reports = (["submitted", "assigned", "in_progress", "resolved", "closed", "reopened", "rejected"] as const).map(
      (status) => job(status, status),
    );
    expect(ids(splitJobs(reports).active).sort()).toEqual(["assigned", "in_progress"]);
  });

  it("puts high priority first, then medium, low and no priority", () => {
    const reports = [
      job("none", "assigned", { priority: null }),
      job("low", "assigned", { priority: "low" }),
      job("high", "in_progress", { priority: "high" }),
      job("medium", "assigned", { priority: "medium" }),
    ];
    expect(ids(splitJobs(reports).active)).toEqual(["high", "medium", "low", "none"]);
  });

  it("puts the oldest job first within the same priority, and undated jobs last", () => {
    const reports = [
      job("new", "assigned", { priority: "high", created: 300 }),
      job("undated", "assigned", { priority: "high", created: null }),
      job("old", "in_progress", { priority: "high", created: 100 }),
      job("middle", "assigned", { priority: "high", created: 200 }),
    ];
    expect(ids(splitJobs(reports).active)).toEqual(["old", "middle", "new", "undated"]);
  });

  it("does not change the list it was given", () => {
    const reports = [job("b", "assigned", { priority: "low" }), job("a", "assigned", { priority: "high" })];
    splitJobs(reports);
    expect(ids(reports)).toEqual(["b", "a"]);
  });
});

describe("splitJobs: recently resolved", () => {
  it("keeps resolved and closed jobs, newest resolvedAt first", () => {
    const reports = [
      job("older", "closed", { resolved: 100 }),
      job("active", "assigned"),
      job("newest", "resolved", { resolved: 300 }),
      job("middle", "resolved", { resolved: 200 }),
    ];
    expect(ids(splitJobs(reports).recentlyResolved)).toEqual(["newest", "middle", "older"]);
  });

  it("falls back to updatedAt when resolvedAt is missing, and puts undated jobs last", () => {
    const reports = [
      job("undated", "closed"),
      job("by-update", "closed", { updated: 250 }),
      job("by-resolve", "resolved", { resolved: 200, updated: 400 }),
    ];
    expect(ids(splitJobs(reports).recentlyResolved)).toEqual(["by-update", "by-resolve", "undated"]);
  });

  it(`shows at most ${RECENTLY_RESOLVED_LIMIT} jobs, keeping the newest`, () => {
    const reports = Array.from({ length: RECENTLY_RESOLVED_LIMIT + 5 }, (_, i) => job(`r${i}`, "resolved", { resolved: i }));
    const { recentlyResolved } = splitJobs(reports);
    expect(recentlyResolved).toHaveLength(RECENTLY_RESOLVED_LIMIT);
    expect(recentlyResolved[0].id).toBe(`r${RECENTLY_RESOLVED_LIMIT + 4}`);
    expect(recentlyResolved.at(-1)?.id).toBe("r5");
  });

  it("returns two empty lists for no reports", () => {
    expect(splitJobs([])).toEqual({ active: [], recentlyResolved: [] });
  });
});
