"use client";

// The technician's job list (FR-16): active jobs, most urgent first, and the jobs they
// resolved most recently. Render inside <RoleGuard allow={["technician"]}>.

import { useMemo, type ReactNode } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/PageState";
import { PageHeader } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth/AuthProvider";
import { useTechnicianReports } from "@/lib/data/live";
import type { Actor } from "@/lib/statusRules";
import type { ReportDoc, WithId } from "@/lib/types";
import { JobCard } from "./JobCard";
import { RECENTLY_RESOLVED_LIMIT, splitJobs } from "./jobLists";

export function JobsBoard() {
  const { profile } = useAuth();
  const { data, loading, error } = useTechnicianReports(profile?.uid);
  const { active, recentlyResolved } = useMemo(() => splitJobs(data), [data]);

  const header = (
    <PageHeader
      title="My jobs"
      description="Jobs assigned to you, most urgent first. Open a job to start work or mark it resolved."
    />
  );

  if (!profile || loading) {
    return (
      <>
        {header}
        <LoadingState label="Loading your jobs…" />
      </>
    );
  }

  if (error) {
    return (
      <>
        {header}
        <ErrorState title="We could not load your jobs" message={error} />
      </>
    );
  }

  const viewer: Actor = { uid: profile.uid, role: profile.role };
  const toStart = active.filter((report) => report.status === "assigned").length;
  const inProgress = active.length - toStart;
  const highPriority = active.filter((report) => report.priority === "high").length;

  return (
    <>
      {header}

      <dl className="mb-8 grid grid-cols-3 gap-2 sm:gap-4">
        <Stat label="To start" value={toStart} />
        <Stat label="In progress" value={inProgress} />
        <Stat label="High priority" value={highPriority} highlight={highPriority > 0} />
      </dl>

      <div className="space-y-10">
        <JobSection id="active-jobs" title="Active jobs" count={active.length}>
          {active.length === 0 ? (
            <EmptyState
              title="No jobs assigned to you right now"
              message="New jobs appear here as soon as an admin assigns them to you, and you will get an email too."
            />
          ) : (
            <JobGrid reports={active} viewer={viewer} />
          )}
        </JobSection>

        <JobSection
          id="resolved-jobs"
          title="Recently resolved"
          count={recentlyResolved.length}
          description={`Your last ${RECENTLY_RESOLVED_LIMIT} resolved or closed jobs, newest first.`}
        >
          {recentlyResolved.length === 0 ? (
            <EmptyState title="Nothing resolved yet" message="Jobs you mark as resolved will appear here." />
          ) : (
            <JobGrid reports={recentlyResolved} viewer={viewer} />
          )}
        </JobSection>
      </div>
    </>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div
      className={`min-w-0 rounded-lg border px-3 py-3 shadow-sm sm:px-4 ${
        highlight ? "border-rose-200 bg-rose-50" : "border-slate-200 bg-white"
      }`}
    >
      <dt className={`text-xs font-medium sm:text-sm ${highlight ? "text-rose-800" : "text-slate-600"}`}>{label}</dt>
      <dd className={`mt-1 text-2xl font-bold ${highlight ? "text-rose-900" : "text-slate-900"}`}>{value}</dd>
    </div>
  );
}

function JobSection({
  id,
  title,
  count,
  description,
  children,
}: {
  id: string;
  title: string;
  count: number;
  description?: string;
  children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section aria-labelledby={headingId}>
      <div className="mb-3">
        <h2 id={headingId} className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          {title}
          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">{count}</span>
        </h2>
        {description && <p className="mt-0.5 text-sm text-slate-600">{description}</p>}
      </div>
      {children}
    </section>
  );
}

function JobGrid({ reports, viewer }: { reports: WithId<ReportDoc>[]; viewer: Actor }) {
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {reports.map((report) => (
        <li key={report.id}>
          <JobCard report={report} viewer={viewer} />
        </li>
      ))}
    </ul>
  );
}
