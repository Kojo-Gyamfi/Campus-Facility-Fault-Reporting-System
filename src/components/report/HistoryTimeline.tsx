// The status history of one report, oldest first (FR-09, FR-22).
// Shared by /reports/[id] and /admin/reports/[id].

import { StatusBadge } from "@/components/Badges";
import { Spinner } from "@/components/ui/Spinner";
import { formatDateTime } from "@/lib/format";
import { STATUS_LABELS, type HistoryEntryDoc, type WithId } from "@/lib/types";

export function HistoryTimeline({
  entries,
  loading = false,
  error = null,
}: {
  entries: WithId<HistoryEntryDoc>[];
  loading?: boolean;
  error?: string | null;
}) {
  return (
    <section aria-labelledby="history-heading" className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 id="history-heading" className="text-lg font-semibold text-slate-900">
        History
      </h2>

      {loading && (
        <p role="status" className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <Spinner className="size-4" /> Loading history…
        </p>
      )}
      {!loading && error && (
        <p role="alert" className="mt-3 text-sm text-rose-700">
          {error}
        </p>
      )}
      {!loading && !error && entries.length === 0 && (
        <p className="mt-3 text-sm text-slate-600">No history yet.</p>
      )}

      {!loading && !error && entries.length > 0 && (
        <ol className="mt-4 space-y-5 border-l-2 border-slate-200 pl-5">
          {entries.map((entry) => (
            <li key={entry.id} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[27px] size-3 rounded-full border-2 border-white bg-blue-700 ring-2 ring-slate-200"
              />
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={entry.toStatus} />
                {entry.fromStatus && entry.fromStatus !== entry.toStatus && (
                  <span className="text-xs text-slate-500">from {STATUS_LABELS[entry.fromStatus]}</span>
                )}
                {entry.fromStatus === entry.toStatus && (
                  <span className="text-xs text-slate-500">
                    {entry.change === "priority" ? "priority changed" : "reassigned"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-700">
                <span className="font-medium text-slate-900">{entry.changedByName}</span>
                {" · "}
                <time>{formatDateTime(entry.changedAt)}</time>
              </p>
              {entry.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-800">{entry.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
