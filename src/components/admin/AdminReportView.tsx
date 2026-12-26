"use client";

// /admin/reports/[id] (FR-12 to FR-14): the report, its history and the admin's actions.

import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState, LoadingState } from "@/components/PageState";
import { HistoryTimeline } from "@/components/report/HistoryTimeline";
import { ReportSummary } from "@/components/report/ReportSummary";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useReport, useReportHistory, useTechnicians } from "@/lib/data/live";
import { formatDate } from "@/lib/format";
import { ManageReportPanel } from "./ManageReportPanel";

function BackLink() {
  return (
    <Link
      href="/admin"
      className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-blue-700 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
    >
      <span aria-hidden="true">←</span> Back to dashboard
    </Link>
  );
}

export function AdminReportView() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const report = useReport(id);
  const history = useReportHistory(id);
  const technicians = useTechnicians();

  if (report.loading) return <LoadingState label="Loading report…" />;

  const backButton = (
    <ButtonLink href="/admin" variant="secondary">
      Back to dashboard
    </ButtonLink>
  );

  if (report.notFound) {
    return (
      <ErrorState
        title="Report not found"
        message="This report does not exist or may have been removed. Check the address, or find it on the dashboard."
        action={backButton}
      />
    );
  }

  if (report.error || !report.data) {
    return (
      <ErrorState
        title="Could not load this report"
        message={report.error ?? "Please refresh the page."}
        action={backButton}
      />
    );
  }

  const data = report.data;

  return (
    <>
      <BackLink />
      <PageHeader
        title={data.reference}
        description={`Reported by ${data.reporterName} on ${formatDate(data.createdAt)}`}
      />

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="min-w-0 lg:col-span-2">
          <ReportSummary report={data} showReporter />
        </div>
        <div className="min-w-0 lg:col-start-3 lg:row-span-2 lg:row-start-1">
          <ManageReportPanel report={data} adminUid={profile?.uid ?? ""} technicians={technicians} />
        </div>
        <div className="min-w-0 lg:col-span-2">
          <HistoryTimeline entries={history.data} loading={history.loading} error={history.error} />
        </div>
      </div>
    </>
  );
}
