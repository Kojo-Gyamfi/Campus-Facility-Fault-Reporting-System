// POST /api/users/[id]/role: an admin changes a user's role and trade (FR-03).
// - An admin cannot remove their own admin role.
// - A technician's role cannot change while they hold a job that only they can move on
//   (assigned or in progress); the admin reassigns those jobs first.
// - Trade is kept only for technicians.

import { FieldValue } from "firebase-admin/firestore";
import { ApiError, handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { adminDb } from "@/lib/firebase/admin";
import { needsAssignedTechnician } from "@/lib/statusRules";
import { TRADES, type Trade } from "@/lib/types";
import { isDocId, roleChangeSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/users/[id]/role">) => {
  const { id } = await context.params;
  const admin = await requireUser(request, ["admin"]);
  const input = await parseBody(request, roleChangeSchema);

  // An ID with "/" would name a different document (for example "uid/" means "uid"),
  // which would also get past the self-demotion check below.
  if (!isDocId(id)) throw new ApiError(404, "User not found.");

  if (id === admin.uid && input.role !== "admin") {
    throw new ApiError(403, "You cannot remove your own admin role. Ask another admin to do it.");
  }

  const db = adminDb();
  const userRef = db.collection("users").doc(id);
  const actorRef = db.collection("users").doc(admin.uid);

  const result = await db.runTransaction(async (tx) => {
    // --- reads ---
    const [snapshot, actorSnap] = await Promise.all([tx.get(userRef), tx.get(actorRef)]);

    // Checked again inside the transaction, so two admins demoting each other at the same
    // moment cannot both succeed and leave the system without an admin.
    if (actorSnap.get("role") !== "admin") {
      throw new ApiError(403, "You no longer have permission to change roles.");
    }
    if (!snapshot.exists) throw new ApiError(404, "User not found.");

    if (snapshot.get("role") === "technician" && input.role !== "technician") {
      const jobs = await tx.get(db.collection("reports").where("technicianId", "==", id));
      const held = jobs.docs.filter((job) => needsAssignedTechnician(job.get("status")));
      if (held.length > 0) {
        const references = held
          .map((job) => job.get("reference"))
          .filter((reference): reference is string => typeof reference === "string")
          .sort();
        const count = held.length === 1 ? "1 job" : `${held.length} jobs`;
        throw new ApiError(
          409,
          `This technician still has ${count} assigned or in progress (${references.join(", ")}). ` +
            "Reassign or finish them before changing the role.",
        );
      }
    }

    // --- writes ---
    if (input.role === "technician") {
      const existing = snapshot.get("trade");
      const trade: Trade =
        input.trade ?? ((TRADES as readonly string[]).includes(existing) ? (existing as Trade) : "general");
      tx.update(userRef, { role: input.role, trade });
      return { id, role: input.role, trade };
    }

    tx.update(userRef, { role: input.role, trade: FieldValue.delete() });
    return { id, role: input.role, trade: null };
  });

  return ok(result);
});
