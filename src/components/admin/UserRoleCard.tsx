"use client";

// One user on /admin/users (FR-03): their details and a form to change role and trade.

import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { SelectField } from "@/components/ui/Field";
import { ApiClientError, apiPost } from "@/lib/api/client";
import { formatDate } from "@/lib/format";
import {
  ROLE_LABELS,
  TRADES,
  TRADE_LABELS,
  isRole,
  type Role,
  type Trade,
  type UserDoc,
  type WithId,
} from "@/lib/types";
import { roleChangeSchema } from "@/lib/validation";
import { tradeOf } from "./userList";

const ROLE_STYLES: Record<Role, string> = {
  admin: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  technician: "bg-amber-50 text-amber-900 ring-amber-200",
  student: "bg-slate-100 text-slate-700 ring-slate-300",
};

/** The roles in the select, in the same order as the list. */
const ROLE_CHOICES: readonly Role[] = ["admin", "technician", "student"];

const ROLE_PHRASE: Record<Role, string> = { admin: "an admin", technician: "a technician", student: "a student" };

interface Draft {
  role: Role;
  trade: Trade;
}

type SaveState =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved"; message: string }
  | { kind: "error"; message: string };

function isTrade(value: string): value is Trade {
  return (TRADES as readonly string[]).includes(value);
}

function matchesSaved(draft: Draft, user: UserDoc): boolean {
  return draft.role === user.role && (draft.role !== "technician" || draft.trade === tradeOf(user));
}

function RoleBadge({ role }: { role: Role }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${ROLE_STYLES[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export function UserRoleCard({ user, isSelf }: { user: WithId<UserDoc>; isSelf: boolean }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const inFlight = useRef(false);

  // Once the live user document shows the chosen values, the draft is no longer needed.
  // Dropping it means a later change by another admin shows up here too.
  if (draft && matchesSaved(draft, user)) {
    setDraft(null);
  }

  const role = draft?.role ?? user.role;
  const trade = draft?.trade ?? tradeOf(user);
  const changed = draft !== null && !matchesSaved(draft, user);
  const saving = save.kind === "saving";
  const name = user.name || user.email || "This user";

  function edit(next: Draft) {
    setDraft(next);
    setSave({ kind: "idle" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || !changed || isSelf) return;

    const parsed = roleChangeSchema.safeParse(role === "technician" ? { role, trade } : { role });
    if (!parsed.success) {
      setSave({ kind: "error", message: parsed.error.issues[0]?.message ?? "Choose a valid role." });
      return;
    }

    inFlight.current = true;
    setSave({ kind: "saving" });
    try {
      await apiPost(`/api/users/${encodeURIComponent(user.id)}/role`, parsed.data);
      const { role: newRole, trade: newTrade } = parsed.data;
      const roleText = newTrade ? `${ROLE_PHRASE[newRole]} (${TRADE_LABELS[newTrade]})` : ROLE_PHRASE[newRole];
      setSave({ kind: "saved", message: `Saved. ${name} is now ${roleText}.` });
    } catch (error) {
      setSave({
        kind: "error",
        message: error instanceof ApiClientError ? error.message : "Something went wrong. Please try again.",
      });
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      aria-label={`Role for ${name}`}
      className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 wrap-anywhere">
            {user.name || <span className="text-slate-500">No name</span>}
            {isSelf && <span className="ml-2 text-sm font-normal text-slate-500">(you)</span>}
          </p>
          <p className="text-sm text-slate-600 wrap-anywhere">{user.email}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <RoleBadge role={user.role} />
            {user.role === "technician" && <span>Trade: {TRADE_LABELS[tradeOf(user)]}</span>}
            {user.createdAt && <span>Joined {formatDate(user.createdAt)}</span>}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:flex md:shrink-0 md:items-start">
          <div className="md:w-44">
            <SelectField
              label="Role"
              value={role}
              disabled={isSelf || saving}
              onChange={(event) => {
                if (isRole(event.target.value)) edit({ role: event.target.value, trade });
              }}
              hint={isSelf ? "You cannot change your own role. Ask another admin." : undefined}
            >
              {ROLE_CHOICES.map((choice) => (
                <option key={choice} value={choice}>
                  {ROLE_LABELS[choice]}
                </option>
              ))}
            </SelectField>
          </div>

          {role === "technician" && (
            <div className="md:w-44">
              <SelectField
                label="Trade"
                value={trade}
                disabled={saving}
                onChange={(event) => {
                  if (isTrade(event.target.value)) edit({ role, trade: event.target.value });
                }}
              >
                {TRADES.map((choice) => (
                  <option key={choice} value={choice}>
                    {TRADE_LABELS[choice]}
                  </option>
                ))}
              </SelectField>
            </div>
          )}

          {!isSelf && (
            // The top padding lines the button up with the selects below their labels.
            <div className="sm:col-span-2 md:pt-6.5">
              <Button type="submit" loading={saving} disabled={!changed} className="w-full md:w-auto">
                Save
              </Button>
            </div>
          )}
        </div>
      </div>

      {save.kind === "saved" && (
        <Alert tone="success" className="mt-4">
          {save.message}
        </Alert>
      )}
      {save.kind === "error" && (
        <Alert tone="error" className="mt-4">
          {save.message}
        </Alert>
      )}
    </form>
  );
}
