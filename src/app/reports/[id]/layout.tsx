import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Report details" };

export default function ReportDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
