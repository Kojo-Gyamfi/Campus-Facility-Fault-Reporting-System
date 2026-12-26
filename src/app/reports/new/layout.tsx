import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Report a fault" };

export default function NewReportLayout({ children }: { children: ReactNode }) {
  return children;
}
