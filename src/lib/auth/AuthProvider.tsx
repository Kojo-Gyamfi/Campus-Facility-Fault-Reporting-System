"use client";

// Current user and role for pages. Wrap the app once (in the root layout) and read it
// with useAuth().
//
// Signed in = Firebase Authentication session + the `users/{uid}` profile (which holds
// the role). The profile is watched live, so a role change by an admin applies at once.

import { onAuthStateChanged, signOut as firebaseSignOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { apiPost } from "@/lib/api/client";
import { firebaseConfigProblem, getClientAuth, getClientDb } from "@/lib/firebase/client";
import { firestoreErrorMessage } from "@/lib/data/live";
import { TRADES, isRole, type Role, type Trade } from "@/lib/types";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  role: Role;
  trade?: Trade;
}

export type AuthStatus = "loading" | "signedOut" | "ready" | "error";

export interface AuthContextValue {
  /** loading: still checking; signedOut; ready: user and profile loaded; error: see `error`. */
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
  signOut: () => Promise<void>;
}

interface AuthState {
  status: AuthStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** How long to wait for the register page to create the profile before doing it here. */
const PROFILE_REPAIR_DELAY_MS = 4000;

function toProfile(uid: string, data: Record<string, unknown> | undefined): UserProfile | null {
  if (!data || !isRole(data.role)) return null;
  return {
    uid,
    name: typeof data.name === "string" ? data.name : "",
    email: typeof data.email === "string" ? data.email : "",
    role: data.role,
    trade: (TRADES as readonly string[]).includes(data.trade as string) ? (data.trade as Trade) : undefined,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    const problem = firebaseConfigProblem();
    return problem
      ? { status: "error", user: null, profile: null, error: problem }
      : { status: "loading", user: null, profile: null, error: null };
  });

  useEffect(() => {
    if (firebaseConfigProblem()) return;

    const auth = getClientAuth();
    let stopProfile: (() => void) | null = null;
    let repairTimer: ReturnType<typeof setTimeout> | null = null;

    const clearProfileWatch = () => {
      stopProfile?.();
      stopProfile = null;
      if (repairTimer) clearTimeout(repairTimer);
      repairTimer = null;
    };

    const stopAuth = onAuthStateChanged(auth, (user) => {
      clearProfileWatch();

      if (!user) {
        setState({ status: "signedOut", user: null, profile: null, error: null });
        return;
      }

      setState({ status: "loading", user, profile: null, error: null });

      stopProfile = onSnapshot(
        doc(getClientDb(), "users", user.uid),
        (snapshot) => {
          const profile = snapshot.exists() ? toProfile(user.uid, snapshot.data()) : null;
          if (profile) {
            if (repairTimer) clearTimeout(repairTimer);
            repairTimer = null;
            setState({ status: "ready", user, profile, error: null });
            return;
          }

          // No profile yet. Right after registering, the register page creates it; if that
          // did not happen (for example the request failed), create it here once.
          setState({ status: "loading", user, profile: null, error: null });
          if (repairTimer) return;
          repairTimer = setTimeout(() => {
            const name = user.displayName?.trim() || user.email?.split("@")[0] || "Student";
            apiPost("/api/users/register", { name }).catch((error: unknown) => {
              console.error("[auth] could not create the user profile:", error);
              setState({
                status: "error",
                user,
                profile: null,
                error: "We could not finish setting up your account. Sign out and try again.",
              });
            });
          }, PROFILE_REPAIR_DELAY_MS);
        },
        (error) => {
          console.error("[auth] could not read the user profile:", error);
          setState({
            status: "error",
            user,
            profile: null,
            error: `Could not load your account. ${firestoreErrorMessage(error)}`,
          });
        },
      );
    });

    return () => {
      clearProfileWatch();
      stopAuth();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (firebaseConfigProblem()) return;
    await firebaseSignOut(getClientAuth());
  }, []);

  const value = useMemo<AuthContextValue>(() => ({ ...state, signOut }), [state, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth() must be used inside <AuthProvider>.");
  return value;
}
