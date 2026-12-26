// zod schemas for every request body (IMPLEMENTATION_PLAN.md section 6) and the report form.
// Used by the server routes (authoritative) and by the forms (for inline messages).

import { z } from "zod";
import { CATEGORIES, PRIORITIES, ROLES, TRADES, type FieldErrors } from "./types";

export const LIMITS = {
  nameMax: 80,
  locationMax: 100,
  descriptionMin: 10,
  descriptionMax: 500,
  noteMax: 500,
  /** Reports one student may submit in any 24 hours. */
  reportsPerDay: 10,
} as const;

function text(requiredMessage: string, max: number, tooLongMessage: string) {
  return z
    .string({ error: requiredMessage })
    .trim()
    .min(1, requiredMessage)
    .max(max, tooLongMessage);
}

/** Longest document ID accepted. Firestore auto IDs are 20 characters and Auth UIDs 28. */
export const DOC_ID_MAX = 128;

/**
 * True when `value` can only name one document in a collection. Firestore treats "/" as a
 * path separator (and drops empty segments, so "abc/" would mean "abc"), and reserves
 * ".", ".." and "__name__"-style IDs. Every ID taken from a URL or a request body is
 * checked with this before it is used to build a document reference.
 */
export function isDocId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= DOC_ID_MAX &&
    !value.includes("/") &&
    value !== "." &&
    value !== ".." &&
    !/^__.*__$/.test(value) &&
    !/\p{Cc}/u.test(value)
  );
}

/** A required document ID field (building, technician). */
function docId(message: string) {
  return z.string({ error: message }).trim().min(1, message).refine(isDocId, message);
}

const reasonText = (requiredMessage: string) =>
  text(requiredMessage, LIMITS.noteMax, `Keep this to ${LIMITS.noteMax} characters or fewer.`);

/** `POST /api/users/register` */
export const registerSchema = z.object({
  name: text("Enter your name.", LIMITS.nameMax, `Keep your name to ${LIMITS.nameMax} characters or fewer.`),
});

/** `POST /api/users/[id]/role` */
export const roleChangeSchema = z.object({
  role: z.enum(ROLES, { error: "Choose a valid role." }),
  trade: z.enum(TRADES, { error: "Choose a valid trade." }).optional(),
});

/** `POST /api/reports` and the report form. */
export const reportCreateSchema = z.object({
  buildingId: docId("Choose a building."),
  location: text(
    "Enter the room or place of the fault.",
    LIMITS.locationMax,
    `Keep the location to ${LIMITS.locationMax} characters or fewer.`,
  ),
  category: z.enum(CATEGORIES, { error: "Choose a category." }),
  description: z
    .string({ error: "Describe the fault." })
    .trim()
    .min(LIMITS.descriptionMin, `Describe the fault in at least ${LIMITS.descriptionMin} characters.`)
    .max(LIMITS.descriptionMax, `Keep the description to ${LIMITS.descriptionMax} characters or fewer.`),
});

/** `POST /api/reports/[id]/assign` (assign, reassign, and assign after reopen). */
export const assignSchema = z.object({
  technicianId: docId("Choose a technician."),
  priority: z.enum(PRIORITIES, { error: "Choose a priority." }),
  note: z
    .string()
    .trim()
    .max(LIMITS.noteMax, `Keep the note to ${LIMITS.noteMax} characters or fewer.`)
    .optional(),
});

/** `POST /api/reports/[id]/priority` */
export const prioritySchema = z.object({
  priority: z.enum(PRIORITIES, { error: "Choose a priority." }),
});

/** `POST /api/reports/[id]/reject` */
export const rejectSchema = z.object({
  reason: reasonText("Enter a reason for rejecting this report."),
});

/** `POST /api/reports/[id]/resolve` */
export const resolveSchema = z.object({
  note: reasonText("Enter a resolution note describing the work done."),
});

/** `POST /api/reports/[id]/reopen` */
export const reopenSchema = z.object({
  reason: reasonText("Enter a reason for reopening this report."),
});

/** `POST /api/reports/[id]/start` and `POST /api/reports/[id]/close` take an empty body. */
export const emptySchema = z.object({});

export type RegisterInput = z.infer<typeof registerSchema>;
export type RoleChangeInput = z.infer<typeof roleChangeSchema>;
export type ReportCreateInput = z.infer<typeof reportCreateSchema>;
export type AssignInput = z.infer<typeof assignSchema>;
export type PriorityInput = z.infer<typeof prioritySchema>;
export type RejectInput = z.infer<typeof rejectSchema>;
export type ResolveInput = z.infer<typeof resolveSchema>;
export type ReopenInput = z.infer<typeof reopenSchema>;

/** Turns a zod error into `{ field: [messages] }` for forms and API responses. */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const flattened = z.flattenError(error);
  const result: FieldErrors = {};
  for (const [field, messages] of Object.entries(flattened.fieldErrors)) {
    if (Array.isArray(messages) && messages.length > 0) {
      result[field] = messages as string[];
    }
  }
  if (flattened.formErrors.length > 0) {
    result._form = flattened.formErrors;
  }
  return result;
}

/** The first message for one field, or undefined. Handy in forms. */
export function firstError(errors: FieldErrors | undefined, field: string): string | undefined {
  return errors?.[field]?.[0];
}
