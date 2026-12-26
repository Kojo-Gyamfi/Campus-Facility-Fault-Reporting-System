// Display helpers for dates and durations. Pure.

import type { TimestampLike } from "./types";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** "19 Dec 2026", or an em dash when the timestamp is missing. */
export function formatDate(value: TimestampLike | null | undefined): string {
  return value ? dateFormat.format(value.toDate()) : "—";
}

/** "19 Dec 2026, 14:05", or an em dash when the timestamp is missing. */
export function formatDateTime(value: TimestampLike | null | undefined): string {
  return value ? dateTimeFormat.format(value.toDate()) : "—";
}

/** Hours between two timestamps, or null if either is missing or the order is wrong. */
export function hoursBetween(
  start: TimestampLike | null | undefined,
  end: TimestampLike | null | undefined,
): number | null {
  if (!start || !end) return null;
  const ms = end.toMillis() - start.toMillis();
  return ms >= 0 ? ms / 3_600_000 : null;
}

/** "45 min", "3.5 hours", "2.1 days". */
export function formatHours(hours: number | null): string {
  if (hours === null || !Number.isFinite(hours)) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} hours`;
  return `${Math.round((hours / 24) * 10) / 10} days`;
}
