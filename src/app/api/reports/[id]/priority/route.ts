// POST /api/reports/[id]/priority: an admin changes only the priority of an assigned or
// in-progress report (FR-12). The status and technician stay the same, so this does not go
// through changeStatus(); the change is still recorded in the report's history.

import { FieldValue } from "firebase-admin/firestore";
import { ApiError, handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { adminDb } from "@/lib/firebase/admin";
import { canSetPriority } from "@/lib/statusRules";
import { PRIORITIES, PRIORITY_LABELS, isStatus, type Priority, type PriorityChangeResult } from "@/lib/types";
import { isDocId, prioritySchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/priority">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  const { priority } = await parseBody(request, prioritySchema);
  if (!isDocId(id)) throw new ApiError(404, "Report not found.");

  const db = adminDb();
  const reportRef = db.collection("reports").doc(id);
  const historyRef = reportRef.collection("history").doc();

  const reference = await db.runTransaction(async (tx) => {
    const data = (await tx.get(reportRef)).data();
    if (!data || !isStatus(data.status)) throw new ApiError(404, "Report not found.");

    const current: Priority | null = PRIORITIES.find((value) => value === data.priority) ?? null;
    const decision = canSetPriority({ status: data.status, priority: current }, actor, priority);
    if (!decision.allowed) throw new ApiError(403, decision.reason);

    const now = FieldValue.serverTimestamp();
    tx.update(reportRef, { priority, updatedAt: now });
    tx.set(historyRef, {
      fromStatus: data.status,
      toStatus: data.status,
      change: "priority",
      changedBy: actor.uid,
      changedByName: actor.name,
      note: `Priority changed ${current ? `from ${PRIORITY_LABELS[current]} ` : ""}to ${PRIORITY_LABELS[priority]}.`,
      changedAt: now,
    });
    return typeof data.reference === "string" ? data.reference : "";
  });

  return ok<PriorityChangeResult>({ id, reference, priority });
});
