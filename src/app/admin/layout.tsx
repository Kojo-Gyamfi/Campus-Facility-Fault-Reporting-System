// Every page under /admin is for admins only. RoleGuard sends signed-out visitors to the
// sign-in page and other roles to their own home page (MT-05). The server routes and
// firestore.rules enforce the same limit.

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { RoleGuard } from "@/components/RoleGuard";

export const metadata: Metadata = {
  title: {
    default: "Admin",
    template: "%s · Admin · Campus Fault Reporting",
  },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <RoleGuard allow={["admin"]}>{children}</RoleGuard>;
}
