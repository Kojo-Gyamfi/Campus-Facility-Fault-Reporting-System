// /admin/users: change user roles and trades (FR-03).

import type { Metadata } from "next";
import { UsersManager } from "@/components/admin/UsersManager";

export const metadata: Metadata = { title: "Users" };

export default function AdminUsersPage() {
  return <UsersManager />;
}
