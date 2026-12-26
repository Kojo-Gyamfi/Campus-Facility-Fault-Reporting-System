"use client";

// One report: details, status history and the actions the viewer may take (FR-09, FR-10,
// FR-22). firestore.rules decide who can read it (the reporter, the assigned technician or
// an admin); anyone else gets the same "not found" message as for a missing report.

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ErrorState, LoadingState } from "@/components/PageState";
import { HistoryTimeline } from "@/components/report/HistoryTimeline";
import { ReportActions } from "@/components/report/ReportActions";
import { ReportSummary } from "@/components/report/ReportSummary";
import { RoleGuard } from "@/components/RoleGuard";
import { Alert } from "@/components/ui/Alert";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useReport, useReportHistory } from "@/lib/data/live";
import { NAV_LINKS } from "@/lib/navigation";

export default function ReportPage() {
  return (
    <RoleGuard allow={["student", "technician", "admin"]}>
      <ReportDetail />
    </RoleGuard>
  );
}

/** Confirms a new submission. Shown only when ?created= matches this report's reference. */
function CreatedNotice({ reference }: { reference: string }) {
  const created = useSearchParams().get("created");
  if (created !== reference) return null;
  return (
    <Alert tone="success" title={`Report ${reference} submitted`} className="mb-6">
      We have emailed you a confirmation. You can follow the repair on this page.
    </Alert>
  );
}

function ReportDetail() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const report = useReport(id);
  // Subscribe to the history only once the report itself is readable.
  const history = useReportHistory(report.data ? id : null);

  if (!profile) return null;

  if (report.loading) return <LoadingState label="Loading report…" />;

  if (report.notFound || !report.data) {
    const notFound = report.notFound || !report.error;
    return (
      <ErrorState
        title={notFound ? "Report not found" : "We could not load this report"}
        message={notFound ? "This report does not exist, or you do not have access to it." : report.error}
        action={<ButtonLink href="/">Go to your home page</ButtonLink>}
      />
    );
  }

  const data = report.data;
  const back = NAV_LINKS[profile.role][0];

  return (
    <>
      <Link
        href={back.href}
        className="-ml-1 mb-2 inline-flex min-h-11 items-center gap-1 rounded-md px-1 text-sm font-medium text-blue-700 hover:underline"
      >
        <span aria-hidden="true">←</span> {back.label}
      </Link>

      <PageHeader
        title={data.reference}
        description={<span className="break-words">{`${data.buildingName} · ${data.location}`}</span>}
      />

      <Suspense fallback={null}>
        <CreatedNotice reference={data.reference} />
      </Suspense>

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 lg:col-span-2">
          <ReportSummary report={data} showReporter={profile.role !== "student"} />
        </div>
        {/* empty:hidden drops the gap when the viewer has no actions and nothing to explain. */}
        <div className="min-w-0 empty:hidden lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <ReportActions key={data.id} report={data} viewer={profile} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <HistoryTimeline entries={history.data} loading={history.loading} error={history.error} />
        </div>
      </div>
    </>
  );
}
