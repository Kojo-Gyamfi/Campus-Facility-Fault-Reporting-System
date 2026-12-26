// Shared types and constants for the whole app (browser and server).
// This file is pure: no Firebase imports, so it can be used anywhere, including tests.

export const ROLES = ["student", "technician", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const TRADES = ["electrical", "plumbing", "carpentry", "general"] as const;
export type Trade = (typeof TRADES)[number];

export const STATUSES = [
  "submitted",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
  "reopened",
  "rejected",
] as const;
export type Status = (typeof STATUSES)[number];

/** Statuses a report can never leave. */
export const FINAL_STATUSES: readonly Status[] = ["closed", "rejected"];

export const CATEGORIES = ["electrical", "plumbing", "carpentry", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const BUILDING_TYPES = ["hostel", "lecture_block", "other"] as const;
export type BuildingType = (typeof BUILDING_TYPES)[number];

export const ACTIONS = ["assign", "reject", "start", "resolve", "close", "reopen"] as const;
export type Action = (typeof ACTIONS)[number];

/** The status each action moves a report to. */
export const ACTION_TARGET: Record<Action, Status> = {
  assign: "assigned",
  reject: "rejected",
  start: "in_progress",
  resolve: "resolved",
  close: "closed",
  reopen: "reopened",
};

export const EMAIL_TEMPLATES = [
  "submitted",
  "assigned",
  "jobAssigned",
  "resolved",
  "rejected",
] as const;
export type EmailTemplate = (typeof EMAIL_TEMPLATES)[number];

export const EMAIL_OUTCOMES = ["sent", "failed", "logged"] as const;
export type EmailOutcome = (typeof EMAIL_OUTCOMES)[number];

// ---------------------------------------------------------------------------
// Labels shown in the user interface
// ---------------------------------------------------------------------------

export const ROLE_LABELS: Record<Role, string> = {
  student: "Student",
  technician: "Technician",
  admin: "Admin",
};

export const TRADE_LABELS: Record<Trade, string> = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  carpentry: "Carpentry",
  general: "General",
};

export const STATUS_LABELS: Record<Status, string> = {
  submitted: "Submitted",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
  reopened: "Reopened",
  rejected: "Rejected",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  electrical: "Electrical",
  plumbing: "Plumbing",
  carpentry: "Carpentry",
  other: "Other",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

export const BUILDING_TYPE_LABELS: Record<BuildingType, string> = {
  hostel: "Hostel",
  lecture_block: "Lecture block",
  other: "Other",
};

export const ACTION_LABELS: Record<Action, string> = {
  assign: "Assign",
  reject: "Reject",
  start: "Start work",
  resolve: "Mark resolved",
  close: "Confirm fixed and close",
  reopen: "Reopen",
};

// ---------------------------------------------------------------------------
// Firestore document shapes
// ---------------------------------------------------------------------------

/**
 * A Firestore timestamp as both SDKs expose it. Typed structurally so this file
 * needs no Firebase import. Fields are null only while a server timestamp is pending.
 */
export interface TimestampLike {
  toDate(): Date;
  toMillis(): number;
}

/** `users/{uid}` */
export interface UserDoc {
  name: string;
  email: string;
  role: Role;
  trade?: Trade;
  createdAt: TimestampLike | null;
}

/** `buildings/{id}` */
export interface BuildingDoc {
  name: string;
  type: BuildingType;
  active: boolean;
}

/** `reports/{id}` */
export interface ReportDoc {
  reference: string;
  reporterId: string;
  reporterName: string;
  reporterEmail: string;
  buildingId: string;
  buildingName: string;
  location: string;
  category: Category;
  description: string;
  status: Status;
  priority: Priority | null;
  technicianId: string | null;
  technicianName: string | null;
  createdAt: TimestampLike | null;
  updatedAt: TimestampLike | null;
  resolvedAt: TimestampLike | null;
}

/** `reports/{id}/history/{entryId}` */
export interface HistoryEntryDoc {
  fromStatus: Status | null;
  toStatus: Status;
  changedBy: string;
  changedByName: string;
  note: string;
  /** Set only when the entry records a priority change, which leaves the status as it was. */
  change?: "priority";
  changedAt: TimestampLike | null;
}

/** `emailLog/{id}` */
export interface EmailLogDoc {
  reportId: string;
  recipient: string;
  template: EmailTemplate;
  outcome: EmailOutcome;
  error: string | null;
  sentAt: TimestampLike | null;
}

/** A document's data together with its ID. */
export type WithId<T> = T & { id: string };

// ---------------------------------------------------------------------------
// API responses
// ---------------------------------------------------------------------------

export type FieldErrors = Record<string, string[]>;

export type ApiFailure = { ok: false; error: string; fieldErrors?: FieldErrors };
export type ApiSuccess<T extends object = object> = { ok: true } & T;

/** Returned by every status-change route. */
export interface StatusChangeResult {
  id: string;
  reference: string;
  status: Status;
}

/** Returned by `POST /api/reports/[id]/priority`. */
export interface PriorityChangeResult {
  id: string;
  reference: string;
  priority: Priority;
}

/** Returned by `POST /api/reports`. */
export interface CreateReportResult {
  id: string;
  reference: string;
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function isStatus(value: unknown): value is Status {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

export function isFinalStatus(status: Status): boolean {
  return FINAL_STATUSES.includes(status);
}
