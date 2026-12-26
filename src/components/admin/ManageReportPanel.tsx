"use client";

// The admin's actions on one report (FR-12 to FR-14, FR-10). Only what allowedActions()
// and canSetPriority() permit is shown; the server checks the same rules again.

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SelectField, TextAreaField } from "@/components/ui/Field";
import { ApiClientError, apiPost } from "@/lib/api/client";
import type { LiveListState } from "@/lib/data/live";
import { allowedActions, canSetPriority } from "@/lib/statusRules";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  type Action,
  type FieldErrors,
  type Priority,
  type PriorityChangeResult,
  type ReportDoc,
  type StatusChangeResult,
  type UserDoc,
  type WithId,
} from "@/lib/types";
import { LIMITS, assignSchema, fieldErrors, firstError, prioritySchema, rejectSchema } from "@/lib/validation";
import { technicianOptions } from "./userList";

type Report = WithId<ReportDoc>;

/** The last part of the route: a status action, or a change of priority only. */
type PanelAction = Action | "priority";

/** Sends one action. Resolves with the error to show, or null when it worked (or was a repeat click). */
type Submit = (action: PanelAction, body: object, successMessage: string) => Promise<ApiClientError | null>;

interface FormProps {
  report: Report;
  /** Any action is being sent, so every button waits. */
  busy: boolean;
  /** This form's action is being sent. */
  sending: boolean;
  submit: Submit;
}

/** Errors from the form's own checks or from the server, shown next to the fields. */
interface FormErrors {
  message: string | null;
  fields: FieldErrors;
}

const NO_ERRORS: FormErrors = { message: null, fields: {} };

/** True when a technician already holds the job, so assigning means choosing someone else. */
function isReassign(report: Report): boolean {
  return report.status === "assigned" || report.status === "in_progress";
}

function assignDescription(report: Report): string {
  switch (report.status) {
    case "in_progress":
      return "Work has started. If the technician cannot finish, move the job to someone else. It goes back to Assigned until they start.";
    case "assigned":
      return "Move this job to a different technician. You can also change the priority.";
    default:
      return "Set the priority and choose a technician. The reporter and the technician are emailed.";
  }
}

function fromApiError(error: ApiClientError): FormErrors {
  return { message: error.message, fields: error.fieldErrors ?? {} };
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="border-t border-slate-100 pt-5 first:border-t-0 first:pt-0">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** High first, the order admins scan for. */
function PriorityOptions() {
  return [...PRIORITIES].reverse().map((value) => (
    <option key={value} value={value}>
      {PRIORITY_LABELS[value]}
    </option>
  ));
}

function PriorityForm({ report, busy, sending, submit }: FormProps) {
  const [priority, setPriority] = useState<string>(report.priority ?? "");
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const parsed = prioritySchema.safeParse({ priority });
    if (!parsed.success) {
      setErrors({ message: null, fields: fieldErrors(parsed.error) });
      return;
    }
    setErrors(NO_ERRORS);

    const label = PRIORITY_LABELS[parsed.data.priority as Priority].toLowerCase();
    const error = await submit("priority", parsed.data, `${report.reference} now has ${label} priority.`);
    if (error) setErrors(fromApiError(error));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {errors.message && <Alert tone="error">{errors.message}</Alert>}
      <SelectField
        label="Current priority"
        required
        value={priority}
        onChange={(event) => setPriority(event.target.value)}
        error={firstError(errors.fields, "priority")}
      >
        {report.priority === null && <option value="">Choose a priority</option>}
        <PriorityOptions />
      </SelectField>
      <Button
        type="submit"
        variant="secondary"
        loading={sending}
        disabled={busy || priority === (report.priority ?? "")}
        className="w-full sm:w-auto"
      >
        Change priority
      </Button>
    </form>
  );
}

function AssignForm({
  report,
  busy,
  sending,
  submit,
  technicians,
}: FormProps & { technicians: LiveListState<UserDoc> }) {
  const reassign = isReassign(report);
  const [priority, setPriority] = useState<string>(report.priority ?? "");
  const [technicianId, setTechnicianId] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);

  // A reassign must pick someone else, so the current technician is left out.
  const options = useMemo(
    () => technicianOptions(technicians.data, reassign ? report.technicianId : null),
    [technicians.data, reassign, report.technicianId],
  );
  // If the chosen person stops being a technician, the choice is dropped.
  const selectedId = options.some((option) => option.id === technicianId) ? technicianId : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const parsed = assignSchema.safeParse({ technicianId: selectedId, priority, note: note.trim() || undefined });
    if (!parsed.success) {
      setErrors({ message: null, fields: fieldErrors(parsed.error) });
      return;
    }
    setErrors(NO_ERRORS);

    const name = options.find((option) => option.id === parsed.data.technicianId)?.name ?? "the technician";
    const priorityText = PRIORITY_LABELS[parsed.data.priority].toLowerCase();
    const message = `${report.reference} ${reassign ? "reassigned" : "assigned"} to ${name} with ${priorityText} priority. The reporter and the technician will be emailed.`;
    const error = await submit("assign", parsed.data, message);
    if (error) setErrors(fromApiError(error));
  }

  if (technicians.error) {
    return (
      <Alert tone="error" title="Could not load technicians">
        {technicians.error}
      </Alert>
    );
  }

  if (!technicians.loading && options.length === 0) {
    return (
      <Alert tone="warning" title={reassign ? "No other technician" : "No technicians yet"}>
        {reassign
          ? "There is no other technician to reassign this report to. "
          : "No user has the technician role yet. "}
        <Link href="/admin/users" className="font-semibold underline underline-offset-2">
          Make a user a technician on the Users page
        </Link>
        .
      </Alert>
    );
  }

  let technicianHint = "Each technician is shown with their trade.";
  if (reassign && report.technicianName) {
    technicianHint = `Currently assigned to ${report.technicianName}. Choose a different technician to reassign.`;
  } else if (report.status === "reopened" && report.technicianName) {
    technicianHint = `Previously assigned to ${report.technicianName}. You can choose them again or someone else.`;
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {errors.message && <Alert tone="error">{errors.message}</Alert>}

      <SelectField
        label="Priority"
        required
        value={priority}
        onChange={(event) => setPriority(event.target.value)}
        hint="The priority is set when you assign the report."
        error={firstError(errors.fields, "priority")}
      >
        <option value="">Choose a priority</option>
        <PriorityOptions />
      </SelectField>

      <SelectField
        label="Technician"
        required
        value={selectedId}
        onChange={(event) => setTechnicianId(event.target.value)}
        disabled={technicians.loading}
        hint={technicianHint}
        error={firstError(errors.fields, "technicianId")}
      >
        <option value="">{technicians.loading ? "Loading technicians…" : "Choose a technician"}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </SelectField>

      <TextAreaField
        label="Note (optional)"
        rows={3}
        maxLength={LIMITS.noteMax}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        hint="Added to the report history and the emails."
        error={firstError(errors.fields, "note")}
      />

      <Button type="submit" loading={sending} disabled={busy || technicians.loading} className="w-full sm:w-auto">
        {reassign ? "Reassign" : "Assign"}
      </Button>
    </form>
  );
}

function RejectForm({ report, busy, sending, submit }: FormProps) {
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<FormErrors>(NO_ERRORS);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const parsed = rejectSchema.safeParse({ reason });
    if (!parsed.success) {
      setErrors({ message: null, fields: fieldErrors(parsed.error) });
      return;
    }
    setErrors(NO_ERRORS);

    const error = await submit(
      "reject",
      parsed.data,
      `${report.reference} rejected. The reporter will be emailed with your reason.`,
    );
    if (error) setErrors(fromApiError(error));
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      {errors.message && <Alert tone="error">{errors.message}</Alert>}
      <TextAreaField
        label="Reason for rejecting"
        required
        rows={3}
        maxLength={LIMITS.noteMax}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        hint="The reporter sees this reason. A rejected report cannot be reopened."
        error={firstError(errors.fields, "reason")}
      />
      <Button type="submit" variant="danger" loading={sending} disabled={busy} className="w-full sm:w-auto">
        Reject report
      </Button>
    </form>
  );
}

function CloseAction({ report, busy, sending, submit }: FormProps) {
  const [error, setError] = useState<string | null>(null);

  async function handleClose() {
    if (busy) return;
    setError(null);
    const failure = await submit("close", {}, `${report.reference} closed.`);
    if (failure) setError(failure.message);
  }

  return (
    <div className="space-y-4">
      {error && <Alert tone="error">{error}</Alert>}
      <Button onClick={handleClose} loading={sending} disabled={busy} className="w-full sm:w-auto">
        Close report
      </Button>
    </div>
  );
}

/** Who acts next when the admin has nothing to do. */
function nextStep(report: Report): string {
  switch (report.status) {
    case "closed":
      return "This report is closed. No further changes can be made.";
    case "rejected":
      return "This report was rejected. No further changes can be made.";
    default:
      return "There is nothing for an admin to do on this report right now.";
  }
}

export function ManageReportPanel({
  report,
  adminUid,
  technicians,
}: {
  report: Report;
  adminUid: string;
  technicians: LiveListState<UserDoc>;
}) {
  const actions = allowedActions(report, { uid: adminUid, role: "admin" });
  const showPriority = canSetPriority(report, { uid: adminUid, role: "admin" }).allowed;
  const [sending, setSending] = useState<PanelAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inFlight = useRef(false);

  const submit: Submit = async (action, body, successMessage) => {
    if (inFlight.current) return null;
    inFlight.current = true;
    setSending(action);
    setNotice(null);
    try {
      await apiPost<StatusChangeResult | PriorityChangeResult>(`/api/reports/${encodeURIComponent(report.id)}/${action}`, body);
      setNotice(successMessage);
      return null;
    } catch (error) {
      return error instanceof ApiClientError
        ? error
        : new ApiClientError(0, "Something went wrong. Please try again.");
    } finally {
      inFlight.current = false;
      setSending(null);
    }
  };

  const formProps = { report, busy: sending !== null, submit };

  return (
    <section
      aria-labelledby="manage-heading"
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 id="manage-heading" className="text-lg font-semibold text-slate-900">
        Manage report
      </h2>

      {notice && (
        <Alert tone="success" className="mt-3">
          {notice}
        </Alert>
      )}

      {actions.length === 0 ? (
        <p className="mt-3 text-sm text-slate-700">{nextStep(report)}</p>
      ) : (
        <div className="mt-4 space-y-5">
          {showPriority && (
            <Section title="Priority" description="Change the priority without changing the technician.">
              <PriorityForm key={report.priority ?? ""} {...formProps} sending={sending === "priority"} />
            </Section>
          )}

          {actions.includes("assign") && (
            <Section
              title={isReassign(report) ? "Reassign" : "Assign a technician"}
              description={assignDescription(report)}
            >
              {/* A new key after each change resets the form to the report's new values. */}
              <AssignForm
                key={`${report.status}:${report.technicianId ?? ""}:${report.priority ?? ""}`}
                {...formProps}
                sending={sending === "assign"}
                technicians={technicians}
              />
            </Section>
          )}

          {actions.includes("reject") && (
            <Section
              title="Reject report"
              description="For a report that is not a real fault, is a duplicate, or is not the facilities team's work."
            >
              <RejectForm {...formProps} sending={sending === "reject"} />
            </Section>
          )}

          {actions.includes("close") && (
            <Section
              title="Close report"
              description="The technician has marked this report resolved. Close it once the fix is confirmed. The reporter can also confirm the fix or reopen the report."
            >
              <CloseAction {...formProps} sending={sending === "close"} />
            </Section>
          )}
        </div>
      )}
    </section>
  );
}
