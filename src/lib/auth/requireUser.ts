// Server-side authentication for route handlers. SERVER ONLY.
//
// Every route reads `Authorization: Bearer <Firebase ID token>`, verifies it with the
// Admin SDK and loads `users/{uid}`. A missing or invalid token is a 401.

import type { DecodedIdToken } from "firebase-admin/auth";
import { ApiError } from "@/lib/api/server";
import { adminAuth, adminDb } from "@/lib/firebase/admin";
import { TRADES, isRole, type Role, type Trade } from "@/lib/types";

/** The signed-in user as the server sees them. */
export interface CurrentUser {
  uid: string;
  name: string;
  email: string;
  role: Role;
  trade?: Trade;
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

function isAuthError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && code.startsWith("auth/");
}

/** Verifies the ID token only. Used by the register route, before a profile exists. */
export async function verifyToken(request: Request): Promise<DecodedIdToken> {
  const token = bearerToken(request);
  if (!token) throw new ApiError(401, "Sign in to continue.");

  const auth = adminAuth(); // configuration errors here are real server errors (500)
  try {
    return await auth.verifyIdToken(token);
  } catch (error) {
    if (isAuthError(error)) {
      throw new ApiError(401, "Your session has expired. Please sign in again.");
    }
    throw error;
  }
}

/**
 * The user's email address, once they have proved it is theirs. Otherwise a 403.
 * Asks Firebase Authentication instead of trusting the ID token or the profile: the token
 * can be up to an hour old, and the profile keeps the address typed when registering.
 */
export async function requireVerifiedEmail(uid: string): Promise<string> {
  const account = await adminAuth().getUser(uid);
  if (!account.email || !account.emailVerified) {
    throw new ApiError(
      403,
      "Verify your email address before you submit a report. Open the link we emailed you, then try again.",
    );
  }
  return account.email;
}

/**
 * Verifies the token and loads the user's profile.
 * Pass `roles` to allow only those roles (anyone else gets a 403).
 */
export async function requireUser(request: Request, roles?: readonly Role[]): Promise<CurrentUser> {
  const token = await verifyToken(request);
  const snapshot = await adminDb().collection("users").doc(token.uid).get();
  const data = snapshot.data();

  if (!snapshot.exists || !data || !isRole(data.role)) {
    throw new ApiError(403, "Your account is not set up yet. Sign out, then sign in again.");
  }

  const user: CurrentUser = {
    uid: token.uid,
    name: typeof data.name === "string" && data.name ? data.name : (token.email ?? "User"),
    email: typeof data.email === "string" && data.email ? data.email : (token.email ?? ""),
    role: data.role,
    trade: (TRADES as readonly string[]).includes(data.trade) ? (data.trade as Trade) : undefined,
  };

  if (roles && !roles.includes(user.role)) {
    throw new ApiError(403, "You do not have permission to do this.");
  }
  return user;
}
