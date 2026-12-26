// /admin/summary: report figures (FR-15).

import type { Metadata } from "next";
import { SummaryView } from "@/components/admin/SummaryView";

export const metadata: Metadata = { title: "Summary" };

export default function AdminSummaryPage() {
  return <SummaryView />;
}
