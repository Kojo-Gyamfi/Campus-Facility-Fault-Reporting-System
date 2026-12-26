import type { ReactNode } from "react";
import { Spinner } from "./ui/Spinner";

/** Shown while data loads. */
export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-3 py-16 text-slate-600">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

/** Shown when something failed. */
export function ErrorState({
  title = "Something went wrong",
  message,
  action,
}: {
  title?: string;
  message: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-8 text-center">
      <p className="text-base font-semibold text-rose-900">{title}</p>
      <div className="mx-auto mt-2 max-w-md text-sm text-rose-800">{message}</div>
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

/** Shown when a list has nothing in it. */
export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
      <p className="text-base font-semibold text-slate-900">{title}</p>
      {message && <div className="mx-auto mt-2 max-w-md text-sm text-slate-600">{message}</div>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
