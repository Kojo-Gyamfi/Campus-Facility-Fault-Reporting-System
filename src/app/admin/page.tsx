// /admin: the admin dashboard (FR-11). A server component so it can set the page title;
// the dashboard itself is a client component that reads the filters from the URL.

import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { LoadingState } from "@/components/PageState";

// The admin layout's title template applies only to child segments, so this title gets
// the root template: "Admin dashboard · Campus Fault Reporting".
export const metadata: Metadata = { title: "Admin dashboard" };

export default function AdminDashboardPage() {
  return (
    // useSearchParams() needs a Suspense boundary when the page is prerendered.
    <Suspense fallback={<LoadingState label="Loading dashboard…" />}>
      <AdminDashboard />
    </Suspense>
  );
}
