"use client";

// The actions panel on /reports/[id] (FR-10, FR-17, FR-18). It shows only the actions that
// statusRules.allowedActions() gives the viewer. Every change goes through the API; the
// page's live snapshot then shows the new status and history.

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { ApiClientError, apiPost } from "@/lib/api/client";
import { allowedActions, type Actor } from "@/lib/statusRules";
import type { Action, FieldErrors, ReportDoc, Status, StatusChangeResult, WithId } from "@/lib/types";
import { LIMITS, fieldErrors, firstError, reopenSchema, resolveSchema } from "@/lib/validation";

/** Actions this panel performs itself. Assign and reject live on the admin page. */
type ChangeAction = Extract<Action, "start" | "resolve" | "close" | "reopen">;

const RESOLVE_NOTE_ID = "resolve-note";
const REOPEN_REASON_ID = "reopen-reason";

const FINAL_NOTES: Partial<Record<Status, string>> = {
  closed: "This report is closed. No further changes can be made.",
  rejected: "This report was rejected. The reason is shown in the history. No further changes can be made.",
};

const REPORTER_NOTES: Partial<Record<Status, string>> = {
  submitted: "The facilities office will review your report and assign a technician.",
  assigned: "A technician has been assigned and will start work soon.",
  in_progress: "A technician is working on this fault. We will email you when it is resolved.",
  reopened: "You reopened this report. The facilities office will assign a technician again.",
};

const TECHNICIAN_NOTES: Partial<Record<Status, string>> = {
  resolved: "You marked this job as resolved. The student will confirm the fix or reopen the report.",
  reopened: "The student reopened this report. The facilities office will assign it again.",
};

const ADMIN_NOTES: Partial<Record<Status, string>> = {
  in_progress: "The technician is working on this job.",
};

/** What happens next, for a viewer with no actions. Null when there is nothing to say. */
function statusExplanation(report: ReportDoc, viewer: Actor): string | null {
  const final = FINAL_NOTES[report.status];
  if (final) return final;
  if (viewer.uid === report.reporterId) return REPORTER_NOTES[report.status] ?? null;
  if (viewer.role === "technician" && viewer.uid === report.technicianId) {
    return TECHNICIAN_NOTES[report.status] ?? null;
  }
  if (viewer.role === "admin") return ADMIN_NOTES[report.status] ?? null;
  return null;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="py-4 first:pt-0 last:pb-0">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <div className="mt-1 space-y-3">{children}</div>
    </div>
  );
}

export function ReportActions({ report, viewer }: { report: WithId<ReportDoc>; viewer: Actor }) {
  const [pending, setPending] = useState<ChangeAction | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  // Blocks a second request before the disabled state has rendered (double taps).
  const inFlight = useRef(false);

  const actions = allowedActions(
    { status: report.status, reporterId: report.reporterId, technicianId: report.technicianId },
    viewer,
  );
  const explanation = actions.length === 0 ? statusExplanation(report, viewer) : null;
  const isReporter = viewer.uid === report.reporterId;
  const busy = pending !== null;

  function clearFieldError(field: string) {
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function showInvalid(errs: FieldErrors, fieldId: string) {
    setSuccess(null);
    setError(null);
    setErrors(errs);
    document.getElementById(fieldId)?.focus();
  }

  async function submit(action: ChangeAction, body: Record<string, string>, successMessage: string) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(action);
    setSuccess(null);
    setError(null);
    setErrors({});
    try {
      await apiPost<StatusChangeResult>(`/api/reports/${encodeURIComponent(report.id)}/${action}`, body);
      if (action === "resolve") setNote("");
      if (action === "reopen") setReason("");
      setSuccess(successMessage);
    } catch (caught) {
      if (caught instanceof ApiClientError) {
        setError(caught.message);
        setErrors(caught.fieldErrors ?? {});
      } else {
        setError("Something went wrong. Please try again.");
      }
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }

  function handleResolve(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = resolveSchema.safeParse({ note });
    if (!parsed.success) {
      showInvalid(fieldErrors(parsed.error), RESOLVE_NOTE_ID);
      return;
    }
    void submit("resolve", parsed.data, "Job marked as resolved. The student will get an email.");
  }

  function handleReopen(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = reopenSchema.safeParse({ reason });
    if (!parsed.success) {
      showInvalid(fieldErrors(parsed.error), REOPEN_REASON_ID);
      return;
    }
    void submit("reopen", parsed.data, "Report reopened. The facilities office will assign it again.");
  }

  if (actions.length === 0 && !explanation && !success && !error) return null;

  const canManage = actions.includes("assign") || actions.includes("reject");

  return (
    <section
      aria-labelledby="report-actions-heading"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 id="report-actions-heading" className="text-lg font-semibold text-slate-900">
        Next steps
      </h2>

      <div className="mt-3 space-y-4">
        {success && <Alert tone="success">{success}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}
        {explanation && <p className="text-sm text-slate-700">{explanation}</p>}

        {actions.length > 0 && (
          <div className="divide-y divide-slate-100">
            {canManage && (
              <Block title="Assignment">
                <p className="text-sm text-slate-700">
                  {actions.includes("reject")
                    ? "Set the priority and assign a technician, or reject this report."
                    : "Assign this report to a technician."}
                </p>
                <ButtonLink href={`/admin/reports/${encodeURIComponent(report.id)}`} className="w-full sm:w-auto">
                  Manage this report
                </ButtonLink>
              </Block>
            )}

            {actions.includes("start") && (
              <Block title="Start the job">
                <p className="text-sm text-slate-700">
                  Start work when you begin the repair. The student will see that the job is in progress.
                </p>
                <Button
                  className="w-full sm:w-auto"
                  loading={pending === "start"}
                  disabled={busy}
                  onClick={() => void submit("start", {}, "Work started. The job is now in progress.")}
                >
                  Start work
                </Button>
              </Block>
            )}

            {actions.includes("resolve") && (
              <Block title="Finish the job">
                <form noValidate onSubmit={handleResolve} className="space-y-3">
                  <TextAreaField
                    id={RESOLVE_NOTE_ID}
                    label="Resolution note"
                    required
                    rows={3}
                    maxLength={LIMITS.noteMax}
                    value={note}
                    onChange={(event) => {
                      setNote(event.target.value);
                      clearFieldError("note");
                    }}
                    hint="Describe the work done. The student will see this note."
                    error={firstError(errors, "note")}
                  />
                  <Button type="submit" className="w-full sm:w-auto" loading={pending === "resolve"} disabled={busy}>
                    Mark resolved
                  </Button>
                </form>
              </Block>
            )}

            {actions.includes("close") && (
              <Block title={isReporter ? "Is it fixed?" : "Close the report"}>
                <p className="text-sm text-slate-700">
                  {isReporter
                    ? "Check the repair. If the fault is fixed, confirm it to close the report."
                    : "The technician has marked this fault as resolved. Close the report if no more work is needed."}
                </p>
                <Button
                  className="w-full sm:w-auto"
                  loading={pending === "close"}
                  disabled={busy}
                  onClick={() =>
                    void submit(
                      "close",
                      {},
                      isReporter ? "Thank you for confirming. The report is now closed." : "Report closed.",
                    )
                  }
                >
                  {isReporter ? "Confirm it is fixed" : "Close report"}
                </Button>
              </Block>
            )}

            {actions.includes("reopen") && (
              <Block title="Still not fixed?">
                <form noValidate onSubmit={handleReopen} className="space-y-3">
                  <TextAreaField
                    id={REOPEN_REASON_ID}
                    label="Reason"
                    required
                    rows={3}
                    maxLength={LIMITS.noteMax}
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value);
                      clearFieldError("reason");
                    }}
                    hint="Tell us what is still wrong. The report goes back to the facilities office."
                    error={firstError(errors, "reason")}
                  />
                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full sm:w-auto"
                    loading={pending === "reopen"}
                    disabled={busy}
                  >
                    Reopen report
                  </Button>
                </form>
              </Block>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
