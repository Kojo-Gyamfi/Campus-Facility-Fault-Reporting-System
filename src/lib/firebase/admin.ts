// Firebase Admin SDK set-up. SERVER ONLY: import this from route handlers and other
// server modules, never from a client component. Route handlers that use it run on the
// Node.js runtime (never Edge).
//
// Created lazily so `next build` works without the service-account settings.

import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";

if (typeof window !== "undefined") {
  throw new Error("src/lib/firebase/admin.ts must never be imported in the browser.");
}

const DEMO_PROJECT_ID = "demo-campus-fault";

function usingEmulators(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST);
}

/** Turns the private key from .env into the PEM text the SDK expects. */
function readPrivateKey(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, "\n");
}

export function getAdminApp(): App {
  if (getApps().length > 0) return getApp();

  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (usingEmulators()) {
    // The emulators accept any credentials; only the project ID matters.
    return initializeApp({ projectId: projectId || DEMO_PROJECT_ID });
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = readPrivateKey(process.env.FIREBASE_PRIVATE_KEY);
  const missing = [
    !projectId && "FIREBASE_PROJECT_ID",
    !clientEmail && "FIREBASE_CLIENT_EMAIL",
    !privateKey && "FIREBASE_PRIVATE_KEY",
  ].filter(Boolean);
  if (missing.length > 0) {
    throw new Error(
      `Firebase Admin is not configured. Add ${missing.join(", ")} to .env.local (see README).`,
    );
  }

  return initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
    projectId,
  });
}

export function adminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function adminDb(): Firestore {
  return getFirestore(getAdminApp());
}
