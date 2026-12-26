"use client";

// Student: the report form (FR-05, FR-06). The form checks the fields with the same zod
// schema as the server, then POSTs to /api/reports, which creates the report and its
// reference number. The browser never writes to Firestore.

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { VerifyEmailNotice, useEmailVerified } from "@/components/auth/EmailVerification";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { RoleGuard } from "@/components/RoleGuard";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, PageHeader } from "@/components/ui/Card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { ApiClientError, apiPost } from "@/lib/api/client";
import { useBuildings } from "@/lib/data/live";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  type BuildingDoc,
  type CreateReportResult,
  type FieldErrors,
  type WithId,
} from "@/lib/types";
import { LIMITS, fieldErrors, firstError, reportCreateSchema } from "@/lib/validation";

const FIELDS = ["buildingId", "location", "category", "description"] as const;
type Field = (typeof FIELDS)[number];
type FormValues = Record<Field, string>;

const EMPTY_FORM: FormValues = { buildingId: "", location: "", category: "", description: "" };

const FIELD_IDS: Record<Field, string> = {
  buildingId: "report-building",
  location: "report-location",
  category: "report-category",
  description: "report-description",
};

/** Moves focus to the first field with an error, in form order. */
function focusFirstError(errors: FieldErrors) {
  const field = FIELDS.find((name) => errors[name]);
  if (field) document.getElementById(FIELD_IDS[field])?.focus();
}

export default function NewReportPage() {
  return (
    <RoleGuard allow={["student"]}>
      <PageHeader
        title="Report a fault"
        description="Tell us what is broken and where. It only takes a minute."
      />
      <NewReport />
    </RoleGuard>
  );
}

function NewReport() {
  const { verified, check, email } = useEmailVerified();
  const { data, loading, error } = useBuildings(true);
  const buildings = useMemo(() => [...data].sort((a, b) => a.name.localeCompare(b.name)), [data]);

  if (!verified) return <VerifyEmailNotice email={email} check={check} className="max-w-2xl" />;
  if (loading) return <LoadingState label="Loading buildings…" />;
  if (error) return <ErrorState title="We could not load the list of buildings" message={error} />;
  if (buildings.length === 0) {
    return (
      <EmptyState
        title="No buildings available"
        message="No buildings have been set up yet. Contact the facilities office."
      />
    );
  }

  return <ReportForm buildings={buildings} />;
}

function ReportForm({ buildings }: { buildings: WithId<BuildingDoc>[] }) {
  const router = useRouter();
  const [values, setValues] = useState<FormValues>(EMPTY_FORM);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  // Blocks a second submission before the disabled button has rendered (double taps).
  const inFlight = useRef(false);

  const descriptionLength = values.description.length;
  const descriptionTooLong = descriptionLength > LIMITS.descriptionMax;

  function update(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;

    const parsed = reportCreateSchema.safeParse(values);
    if (!parsed.success) {
      const errs = fieldErrors(parsed.error);
      setErrors(errs);
      setFormError("Some fields need attention. Check the highlighted fields and try again.");
      focusFirstError(errs);
      return;
    }

    inFlight.current = true;
    setSubmitting(true);
    setErrors({});
    setFormError(null);
    try {
      const { id, reference } = await apiPost<CreateReportResult>("/api/reports", parsed.data);
      // The button stays disabled while the report page loads.
      router.push(`/reports/${encodeURIComponent(id)}?created=${encodeURIComponent(reference)}`);
    } catch (caught) {
      inFlight.current = false;
      setSubmitting(false);
      if (caught instanceof ApiClientError) {
        const errs = caught.fieldErrors ?? {};
        setErrors(errs);
        setFormError(caught.message);
        focusFirstError(errs);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    }
  }

  return (
    <Card className="max-w-2xl">
      <form noValidate onSubmit={handleSubmit} className="space-y-5">
        {formError && <Alert tone="error">{formError}</Alert>}

        <SelectField
          id={FIELD_IDS.buildingId}
          label="Building"
          required
          value={values.buildingId}
          onChange={(event) => update("buildingId", event.target.value)}
          error={firstError(errors, "buildingId")}
        >
          <option value="">Choose a building</option>
          {buildings.map((building) => (
            <option key={building.id} value={building.id}>
              {building.name}
            </option>
          ))}
        </SelectField>

        <TextField
          id={FIELD_IDS.location}
          label="Room or place"
          required
          autoComplete="off"
          maxLength={LIMITS.locationMax}
          placeholder="e.g. Room 214, or the ground-floor washroom"
          value={values.location}
          onChange={(event) => update("location", event.target.value)}
          error={firstError(errors, "location")}
        />

        <SelectField
          id={FIELD_IDS.category}
          label="Category"
          required
          value={values.category}
          onChange={(event) => update("category", event.target.value)}
          error={firstError(errors, "category")}
        >
          <option value="">Choose a category</option>
          {CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {CATEGORY_LABELS[category]}
            </option>
          ))}
        </SelectField>

        <div className="space-y-1">
          <TextAreaField
            id={FIELD_IDS.description}
            label="Description"
            required
            rows={5}
            placeholder="What is wrong, and since when? e.g. The ceiling light flickers, then goes off."
            hint={`At least ${LIMITS.descriptionMin} characters.`}
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
            error={firstError(errors, "description")}
          />
          <p className={`text-right text-xs ${descriptionTooLong ? "font-medium text-rose-700" : "text-slate-500"}`}>
            {descriptionLength} / {LIMITS.descriptionMax} characters
          </p>
        </div>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <ButtonLink href="/reports" variant="secondary" className="w-full sm:w-auto">
            Cancel
          </ButtonLink>
          <Button type="submit" loading={submitting} className="w-full sm:w-auto">
            {submitting ? "Submitting…" : "Submit report"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
