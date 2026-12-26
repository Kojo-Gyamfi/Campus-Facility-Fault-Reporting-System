import type { Metadata } from "next";
import { JobsBoard } from "@/components/jobs/JobsBoard";
import { RoleGuard } from "@/components/RoleGuard";

export const metadata: Metadata = { title: "My jobs" };

export default function JobsPage() {
  return (
    <RoleGuard allow={["technician"]}>
      <JobsBoard />
    </RoleGuard>
  );
}
