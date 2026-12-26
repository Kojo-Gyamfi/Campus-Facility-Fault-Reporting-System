// /admin/reports/[id]: one report with the admin's actions (FR-12 to FR-14).
// The view reads the report ID with useParams().

import type { Metadata } from "next";
import { AdminReportView } from "@/components/admin/AdminReportView";

export const metadata: Metadata = { title: "Manage report" };

export default function AdminReportPage() {
  return <AdminReportView />;
}
