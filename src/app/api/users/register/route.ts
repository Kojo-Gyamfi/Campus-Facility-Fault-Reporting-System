// POST /api/users/register: creates `users/{uid}` with the role "student" for a newly
// signed-up user (FR-01). Safe to call more than once: an existing profile is kept as it is.

import { FieldValue } from "firebase-admin/firestore";
import { ApiError, handle, ok, parseBody } from "@/lib/api/server";
import { verifyToken } from "@/lib/auth/requireUser";
import { adminDb } from "@/lib/firebase/admin";
import { isRole, type Role } from "@/lib/types";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request) => {
  const token = await verifyToken(request);
  const input = await parseBody(request, registerSchema);

  if (!token.email) {
    throw new ApiError(400, "Your account has no email address. Register with an email and password.");
  }

  const db = adminDb();
  const userRef = db.collection("users").doc(token.uid);

  const outcome = await db.runTransaction(async (tx) => {
    const snapshot = await tx.get(userRef);
    if (snapshot.exists) {
      const role = snapshot.get("role");
      return { created: false, role: (isRole(role) ? role : "student") as Role };
    }
    tx.set(userRef, {
      name: input.name,
      email: token.email,
      role: "student",
      createdAt: FieldValue.serverTimestamp(),
    });
    return { created: true, role: "student" as Role };
  });

  return ok(outcome, outcome.created ? 201 : 200);
});
