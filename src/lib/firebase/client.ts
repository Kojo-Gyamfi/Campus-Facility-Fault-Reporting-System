// Browser Firebase SDK set-up. Import only from client components ("use client").
//
// Everything is created lazily on first use, so `next build` works without any
// Firebase settings. When NEXT_PUBLIC_FIREBASE_USE_EMULATORS=true the app talks to the
// local Auth and Firestore emulators instead of a real project.

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import { connectFirestoreEmulator, getFirestore, type Firestore } from "firebase/firestore";

// Each NEXT_PUBLIC_ variable must be read with its full literal name so Next.js can
// inline it into the browser bundle.
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_USE_EMULATORS === "true";

const ENV_NAMES: Record<keyof typeof config, string> = {
  apiKey: "NEXT_PUBLIC_FIREBASE_API_KEY",
  authDomain: "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  projectId: "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  appId: "NEXT_PUBLIC_FIREBASE_APP_ID",
};

/** A readable message when the Firebase web settings are missing, otherwise null. */
export function firebaseConfigProblem(): string | null {
  const missing = (Object.keys(config) as (keyof typeof config)[])
    .filter((key) => !config[key])
    .map((key) => ENV_NAMES[key]);
  if (missing.length === 0) return null;
  return `Firebase is not configured. Add ${missing.join(", ")} to .env.local and restart the dev server.`;
}

export function getFirebaseApp(): FirebaseApp {
  if (getApps().length > 0) return getApp();
  const problem = firebaseConfigProblem();
  if (problem) throw new Error(problem);
  return initializeApp(config);
}

// Hot reloading can run this module again; remember emulator connections globally so
// they are made only once per browser tab.
const globalState = globalThis as typeof globalThis & {
  __campusFaultEmulators?: { auth: boolean; firestore: boolean };
};
const emulatorState = (globalState.__campusFaultEmulators ??= { auth: false, firestore: false });

export function getClientAuth(): Auth {
  const auth = getAuth(getFirebaseApp());
  if (useEmulators && !emulatorState.auth) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    emulatorState.auth = true;
  }
  return auth;
}

export function getClientDb(): Firestore {
  const db = getFirestore(getFirebaseApp());
  if (useEmulators && !emulatorState.firestore) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
    emulatorState.firestore = true;
  }
  return db;
}
