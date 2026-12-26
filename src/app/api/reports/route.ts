// POST /api/reports: a student submits a new fault report (FR-05, FR-06).
// One transaction increments the counter, creates the report and its first history
// entry; the confirmation email is sent after it commits.

import { FieldValue } from "firebase-admin/firestore";
import { ApiError, handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { sendEmail } from "@/lib/email/send";
import { adminDb } from "@/lib/firebase/admin";
import type { CreateReportResult } from "@/lib/types";
import { reportCreateSchema } from "@/lib/validation";

export const runtime = "nodejs";

function formatReference(n: number): string {
  return `FLT-${String(n).padStart(4, "0")}`;
}

export const POST = handle(async (request) => {
  const user = await requireUser(request, ["student"]);
  const input = await parseBody(request, reportCreateSchema);

  const db = adminDb();
  const counterRef = db.collection("counters").doc("reports");
  const buildingRef = db.collection("buildings").doc(input.buildingId);
  const reportRef = db.collection("reports").doc();
  const historyRef = reportRef.collection("history").doc();

  const created = await db.runTransaction(async (tx) => {
    const [buildingSnap, counterSnap] = await Promise.all([tx.get(buildingRef), tx.get(counterRef)]);

    const building = buildingSnap.data();
    if (!buildingSnap.exists || !building || building.active !== true) {
      throw new ApiError(400, "Choose a building from the list.", {
        buildingId: ["Choose a building from the list."],
      });
    }

    const last = counterSnap.exists ? Number(counterSnap.get("last")) || 0 : 0;
    const next = last + 1;
    const reference = formatReference(next);
    const buildingName = typeof building.name === "string" ? building.name : input.buildingId;
    const now = FieldValue.serverTimestamp();

    tx.set(counterRef, { last: next }, { merge: true });
    tx.set(reportRef, {
      reference,
      reporterId: user.uid,
      reporterName: user.name,
      reporterEmail: user.email,
      buildingId: input.buildingId,
      buildingName,
      location: input.location,
      category: input.category,
      description: input.description,
      status: "submitted",
      priority: null,
      technicianId: null,
      technicianName: null,
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    });
    tx.set(historyRef, {
      fromStatus: null,
      toStatus: "submitted",
      changedBy: user.uid,
      changedByName: user.name,
      note: "",
      changedAt: now,
    });

    return { reference, buildingName };
  });

  await sendEmail(
    "submitted",
    {
      id: reportRef.id,
      reference: created.reference,
      buildingName: created.buildingName,
      location: input.location,
      status: "submitted",
    },
    { name: user.name, email: user.email },
  );

  return ok<CreateReportResult>({ id: reportRef.id, reference: created.reference }, 201);
});
