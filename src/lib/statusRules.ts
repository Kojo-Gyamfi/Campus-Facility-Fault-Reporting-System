// The report lifecycle rules (IMPLEMENTATION_PLAN.md section 5, SRS section 1.9).
//
// This is the ONLY place the rules live. Server routes call canChange() before every
// status change, and pages call allowedActions() to decide which buttons to show.
// canSetPriority() decides when the priority may change without a status change.
// The module is pure: no Firebase, no network, no dates.

import {
  ACTIONS,
  STATUS_LABELS,
  isFinalStatus,
  type Action,
  type Priority,
  type Role,
  type Status,
} from "./types";

export type Actor = { uid: string; role: Role };
export type ReportState = { status: Status; reporterId: string; technicianId: string | null };
export type ChangeInput = { to: Status; note?: string; technicianId?: string };
export type Decision = { allowed: true } | { allowed: false; reason: string };

/** Who may make a transition. */
type Who = "admin" | "assignedTechnician" | "reporter" | "reporterOrAdmin";

/** Extra input a transition needs. */
type Requirement = "technician" | "differentTechnician" | "note";

interface Transition {
  from: Status;
  to: Status;
  action: Action;
  who: Who;
  requires?: Requirement;
}

/** Every allowed change. Anything not listed here is refused. */
const TRANSITIONS: readonly Transition[] = [
  { from: "submitted", to: "assigned", action: "assign", who: "admin", requires: "technician" },
  { from: "submitted", to: "rejected", action: "reject", who: "admin", requires: "note" },
  { from: "assigned", to: "assigned", action: "assign", who: "admin", requires: "differentTechnician" },
  { from: "assigned", to: "in_progress", action: "start", who: "assignedTechnician" },
  // The technician may be unavailable after starting, so an admin can hand the job on.
  { from: "in_progress", to: "assigned", action: "assign", who: "admin", requires: "differentTechnician" },
  { from: "in_progress", to: "resolved", action: "resolve", who: "assignedTechnician", requires: "note" },
  { from: "resolved", to: "closed", action: "close", who: "reporterOrAdmin" },
  { from: "resolved", to: "reopened", action: "reopen", who: "reporter", requires: "note" },
  { from: "reopened", to: "assigned", action: "assign", who: "admin", requires: "technician" },
];

const WHO_REFUSAL: Record<Who, (action: Action) => string> = {
  admin: (action) => `Only an admin can ${verb(action)} this report.`,
  assignedTechnician: (action) => `Only the technician assigned to this report can ${verb(action)} it.`,
  reporter: (action) => `Only the student who submitted this report can ${verb(action)} it.`,
  reporterOrAdmin: (action) =>
    `Only the student who submitted this report or an admin can ${verb(action)} it.`,
};

const NOTE_REQUIRED: Partial<Record<Action, string>> = {
  reject: "Enter a reason for rejecting this report.",
  resolve: "Enter a resolution note describing the work done.",
  reopen: "Enter a reason for reopening this report.",
};

function verb(action: Action): string {
  switch (action) {
    case "assign":
      return "assign";
    case "reject":
      return "reject";
    case "start":
      return "start work on";
    case "resolve":
      return "resolve";
    case "close":
      return "close";
    case "reopen":
      return "reopen";
  }
}

function hasText(value: string | undefined): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function isActorAllowed(who: Who, report: ReportState, actor: Actor): boolean {
  const isAdmin = actor.role === "admin";
  const isReporter = actor.uid === report.reporterId;
  const isAssignedTechnician =
    actor.role === "technician" && report.technicianId !== null && actor.uid === report.technicianId;

  switch (who) {
    case "admin":
      return isAdmin;
    case "assignedTechnician":
      return isAssignedTechnician;
    case "reporter":
      return isReporter;
    case "reporterOrAdmin":
      return isReporter || isAdmin;
  }
}

function findTransition(from: Status, to: Status): Transition | undefined {
  return TRANSITIONS.find((t) => t.from === from && t.to === to);
}

/**
 * Decides whether `actor` may move `report` to `input.to`.
 * Returns a reason the user can read when the change is refused.
 */
export function canChange(report: ReportState, actor: Actor, input: ChangeInput): Decision {
  if (isFinalStatus(report.status)) {
    return {
      allowed: false,
      reason: `This report is ${STATUS_LABELS[report.status].toLowerCase()} and can no longer change.`,
    };
  }

  const transition = findTransition(report.status, input.to);
  if (!transition) {
    return {
      allowed: false,
      reason: `A report cannot move from "${STATUS_LABELS[report.status]}" to "${STATUS_LABELS[input.to]}".`,
    };
  }

  if (!isActorAllowed(transition.who, report, actor)) {
    return { allowed: false, reason: WHO_REFUSAL[transition.who](transition.action) };
  }

  switch (transition.requires) {
    case "technician":
      if (!hasText(input.technicianId)) {
        return { allowed: false, reason: "Choose a technician to assign this report to." };
      }
      break;
    case "differentTechnician":
      if (!hasText(input.technicianId)) {
        return { allowed: false, reason: "Choose a technician to assign this report to." };
      }
      if (input.technicianId?.trim() === report.technicianId) {
        return {
          allowed: false,
          reason: "This report is already assigned to that technician. Choose a different technician.",
        };
      }
      break;
    case "note":
      if (!hasText(input.note)) {
        return {
          allowed: false,
          reason: NOTE_REQUIRED[transition.action] ?? "Enter a note for this change.",
        };
      }
      break;
    case undefined:
      break;
  }

  return { allowed: true };
}

/**
 * The actions `actor` may take on `report` right now, in a stable order.
 * Input conditions (notes, technician) are checked later by canChange().
 */
export function allowedActions(report: ReportState, actor: Actor): Action[] {
  if (isFinalStatus(report.status)) return [];

  const permitted = new Set<Action>();
  for (const transition of TRANSITIONS) {
    if (transition.from === report.status && isActorAllowed(transition.who, report, actor)) {
      permitted.add(transition.action);
    }
  }
  return ACTIONS.filter((action) => permitted.has(action));
}

/**
 * Statuses in which only the assigned technician can move a report on (start, resolve).
 * While a technician holds a report in one of these, their role must not change: nobody
 * else may start or resolve it until an admin reassigns it.
 */
export const TECHNICIAN_HELD_STATUSES: readonly Status[] = [
  ...new Set(TRANSITIONS.filter((t) => t.who === "assignedTechnician").map((t) => t.from)),
];

/** True when a report in `status` still needs its assigned technician to act. */
export function needsAssignedTechnician(status: unknown): boolean {
  return (TECHNICIAN_HELD_STATUSES as readonly unknown[]).includes(status);
}

/** Statuses in which the priority may change on its own. Otherwise it is set by assigning. */
const PRIORITY_STATUSES: readonly Status[] = ["assigned", "in_progress"];

/**
 * Decides whether `actor` may change only the priority of `report`, leaving its status and
 * technician as they are. Pass `priority` to also refuse a change to the current value.
 */
export function canSetPriority(
  report: { status: Status; priority: Priority | null },
  actor: Actor,
  priority?: Priority,
): Decision {
  if (actor.role !== "admin") {
    return { allowed: false, reason: "Only an admin can change the priority of this report." };
  }
  if (!PRIORITY_STATUSES.includes(report.status)) {
    return {
      allowed: false,
      reason: `The priority cannot be changed while a report is ${STATUS_LABELS[report.status].toLowerCase()}.`,
    };
  }
  if (priority !== undefined && priority === report.priority) {
    return { allowed: false, reason: "This report already has that priority. Choose a different one." };
  }
  return { allowed: true };
}
