"use client";

// Student: my reports, newest first (FR-08). The query only asks for reports with
// reporterId == the student's uid, which is also what firestore.rules allows.

import { VerifyEmailNotice, useEmailVerified } from "@/components/auth/EmailVerification";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { ReportListItem } from "@/components/report/ReportListItem";
import { RoleGuard } from "@/components/RoleGuard";
import { ButtonLink } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useMyReports } from "@/lib/data/live";

export default function MyReportsPage() {
  return (
    <RoleGuard allow={["student"]}>
      <PageHeader
        title="My reports"
        description="Faults you have reported and how each repair is going."
        actions={
          <ButtonLink href="/reports/new" className="w-full sm:w-auto">
            Report a fault
          </ButtonLink>
        }
      />
      <VerifyEmailBanner />
      <MyReportList />
    </RoleGuard>
  );
}

function VerifyEmailBanner() {
  const { verified, check, email } = useEmailVerified();
  return verified ? null : <VerifyEmailNotice email={email} check={check} className="mb-6" />;
}

function MyReportList() {
  const { profile } = useAuth();
  const { data: reports, loading, error } = useMyReports(profile?.uid);

  if (loading) return <LoadingState label="Loading your reports…" />;
  if (error) return <ErrorState title="We could not load your reports" message={error} />;

  if (reports.length === 0) {
    return (
      <EmptyState
        title="You have not reported any faults yet"
        message="Seen a broken light, a leaking tap or a dead socket? Report it here and follow the repair until it is fixed."
        action={<ButtonLink href="/reports/new">Report your first fault</ButtonLink>}
      />
    );
  }

  return (
    <ul className="space-y-3" aria-label="My reports">
      {reports.map((report) => (
        <li key={report.id}>
          <ReportListItem report={report} />
        </li>
      ))}
    </ul>
  );
}
