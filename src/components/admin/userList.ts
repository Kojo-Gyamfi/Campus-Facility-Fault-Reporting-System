// Sorting and searching users (FR-03) and building the technician choices for assignment
// (FR-12). Pure, so it is unit tested.

import { TRADES, TRADE_LABELS, type Role, type Trade, type UserDoc, type WithId } from "@/lib/types";

const ROLE_ORDER: Record<Role, number> = { admin: 0, technician: 1, student: 2 };

function compareText(a: string, b: string): number {
  return a.localeCompare(b, "en", { sensitivity: "base" });
}

/** The user's trade, or "general" when none (or an unknown one) is stored. */
export function tradeOf(user: Pick<UserDoc, "trade">): Trade {
  return (TRADES as readonly string[]).includes(user.trade ?? "") ? (user.trade as Trade) : "general";
}

/** Admins, then technicians, then students; each group by name, then email. */
export function sortUsers<T extends Pick<UserDoc, "role" | "name" | "email">>(users: readonly T[]): T[] {
  return [...users].sort(
    (a, b) =>
      (ROLE_ORDER[a.role] ?? 99) - (ROLE_ORDER[b.role] ?? 99) ||
      compareText(a.name ?? "", b.name ?? "") ||
      compareText(a.email ?? "", b.email ?? ""),
  );
}

/** Users whose name or email contains `query`, ignoring case. An empty query keeps everyone. */
export function searchUsers<T extends Pick<UserDoc, "name" | "email">>(users: readonly T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (needle === "") return [...users];
  return users.filter(
    (user) => (user.name ?? "").toLowerCase().includes(needle) || (user.email ?? "").toLowerCase().includes(needle),
  );
}

export interface TechnicianOption {
  id: string;
  name: string;
  /** "Name · Trade" */
  label: string;
}

/**
 * Technicians for the assign select, sorted by name. `excludeId` leaves one out: the
 * current technician when reassigning, because a reassign must pick someone else.
 */
export function technicianOptions(
  technicians: readonly WithId<Pick<UserDoc, "name" | "email" | "trade">>[],
  excludeId: string | null,
): TechnicianOption[] {
  return technicians
    .filter((technician) => technician.id !== excludeId)
    .map((technician) => {
      const name = technician.name?.trim() || technician.email || "Technician";
      return { id: technician.id, name, label: `${name} · ${TRADE_LABELS[tradeOf(technician)]}` };
    })
    .sort((a, b) => compareText(a.name, b.name) || a.id.localeCompare(b.id));
}
