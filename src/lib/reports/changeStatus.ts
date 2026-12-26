// The one function that changes a report's status (IMPLEMENTATION_PLAN.md section 6).
// SERVER ONLY.
//
// 1. In one Firestore transaction: read the report, ask statusRules.canChange(), then
//    update the report and add the history entry together.
// 2. After the transaction commits, send the emails for that change.
// 3. Email failures are logged by sendEmail() and never undo or block the change.

import { FieldValue } from "firebase-admin/firestore";
import { ApiError } from "@/lib/api/server";
import type { CurrentUser } from "@/lib/auth/requireUser";
import { sendEmail } from "@/lib/email/send";
import type { EmailReport } from "@/lib/email/templates";
import { adminDb } from "@/lib/firebase/admin";
import { canChange } from "@/lib/statusRules";
import {
  PRIORITY_LABELS,
  isStatus,
  type Priority,
  type Status,
  type StatusChangeResult,
} from "@/lib/types";
import { isDocId } from "@/lib/validation";

export interface StatusChangeRequest {
  reportId: string;
  actor: CurrentUser;
  to: Status;
  /** Reason or note for the change, shown in the history (and in some emails). */
  note?: string;
  /** For assign: the technician's user ID. */
  technicianId?: string;
  /** For assign: the priority to set. */
  priority?: Priority;
}

interface Technician {
  id: string;
  name: string;
  email: string;
}

interface CommittedChange {
  result: StatusChangeResult;
  email: EmailReport;
  reporter: { name: string; email: string };
  technician: Technician | null;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export async function changeStatus(request: StatusChangeRequest): Promise<StatusChangeResult> {
  const { reportId, actor, to } = request;
  // An ID with "/" would name a different document, so it is refused before any lookup.
  if (!isDocId(reportId)) throw new ApiError(404, "Report not found.");
  const db = adminDb();
  const reportRef = db.collection("reports").doc(reportId);
  const historyRef = reportRef.collection("history").doc();
  const userNote = request.note?.trim() ?? "";

  const committed = await db.runTransaction<CommittedChange>(async (tx) => {
    // --- reads (all reads must come before writes in a transaction) ---
    const snapshot = await tx.get(reportRef);
    const data = snapshot.data();
    if (!snapshot.exists || !data || !isStatus(data.status)) {
      throw new ApiError(404, "Report not found.");
    }

    const from: Status = data.status;
    const currentTechnicianId = typeof data.technicianId === "string" ? data.technicianId : null;

    const decision = canChange(
      { status: from, reporterId: text(data.reporterId), technicianId: currentTechnicianId },
      { uid: actor.uid, role: actor.role },
      { to, note: userNote, technicianId: request.technicianId },
    );
    if (!decision.allowed) throw new ApiError(403, decision.reason);

    let technician: Technician | null = null;
    if (to === "assigned") {
      const technicianId = request.technicianId?.trim() ?? "";
      if (!isDocId(technicianId)) {
        throw new ApiError(400, "Choose a user with the technician role.", {
          technicianId: ["Choose a user with the technician role."],
        });
      }
      const technicianSnap = await tx.get(db.collection("users").doc(technicianId));
      const technicianData = technicianSnap.data();
      if (!technicianSnap.exists || technicianData?.role !== "technician") {
        throw new ApiError(400, "Choose a user with the technician role.", {
          technicianId: ["Choose a user with the technician role."],
        });
      }
      if (!request.priority) {
        throw new ApiError(400, "Choose a priority.", { priority: ["Choose a priority."] });
      }
      technician = {
        id: technicianId,
        name: text(technicianData.name) || "Technician",
        email: text(technicianData.email),
      };
    }

    // --- writes ---
    const now = FieldValue.serverTimestamp();
    const update: Record<string, unknown> = { status: to, updatedAt: now };
    let historyNote = userNote;

    if (technician && request.priority) {
      update.technicianId = technician.id;
      update.technicianName = technician.name;
      update.priority = request.priority;
      const assignment = `Assigned to ${technician.name} (${PRIORITY_LABELS[request.priority]} priority).`;
      historyNote = userNote ? `${assignment} ${userNote}` : assignment;
    }
    if (to === "resolved") update.resolvedAt = now;
    if (to === "reopened") update.resolvedAt = null;

    tx.update(reportRef, update);
    tx.set(historyRef, {
      fromStatus: from,
      toStatus: to,
      changedBy: actor.uid,
      changedByName: actor.name,
      note: historyNote,
      changedAt: now,
    });

    const reference = text(data.reference);
    return {
      result: { id: reportId, reference, status: to },
      email: {
        id: reportId,
        reference,
        buildingName: text(data.buildingName),
        location: text(data.location),
        status: to,
        note: historyNote || undefined,
      },
      reporter: { name: text(data.reporterName), email: text(data.reporterEmail) },
      technician,
    };
  });

  // --- after commit: notifications (never throw) ---
  const { email, reporter, technician } = committed;
  const sends: Promise<unknown>[] = [];
  switch (to) {
    case "assigned":
      sends.push(sendEmail("assigned", email, reporter));
      if (technician) {
        sends.push(sendEmail("jobAssigned", email, { name: technician.name, email: technician.email }));
      }
      break;
    case "resolved":
      sends.push(sendEmail("resolved", email, reporter));
      break;
    case "rejected":
      sends.push(sendEmail("rejected", email, reporter));
      break;
    default:
      break;
  }
  await Promise.allSettled(sends);

  return committed.result;
}
