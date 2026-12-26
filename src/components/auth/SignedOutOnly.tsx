"use client";

// Wraps the sign-in, register and reset-password forms. Shows them to signed-out visitors
// and sends signed-in users on to `redirectTo` (or their role's home page) as soon as their
// profile has loaded. While `busy` (a form is being submitted) the form stays on screen.

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { ErrorState, LoadingState } from "@/components/PageState";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/AuthProvider";
import { firebaseConfigProblem } from "@/lib/firebase/client";
import { HOME_PATH } from "@/lib/navigation";

export function SignedOutOnly({
  redirectTo = null,
  busy = false,
  children,
}: {
  /** A safe in-app path (see safeNextPath); null sends the user to their home page. */
  redirectTo?: string | null;
  busy?: boolean;
  children: ReactNode;
}) {
  const { status, user, profile, error, signOut } = useAuth();
  const router = useRouter();
  const role = profile?.role ?? null;

  useEffect(() => {
    if (status === "ready" && role) router.replace(redirectTo ?? HOME_PATH[role]);
  }, [status, role, redirectTo, router]);

  const configProblem = firebaseConfigProblem();
  if (configProblem) {
    return (
      <Alert tone="error" title="The app is not connected to Firebase yet">
        {configProblem}
      </Alert>
    );
  }

  if (status === "error") {
    return (
      <ErrorState
        title="We could not load your account"
        message={error ?? "Please try again."}
        action={
          user ? (
            <Button variant="secondary" onClick={() => void signOut()}>
              Sign out
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (status === "ready") {
    const where = redirectTo ? "back to the page you asked for" : "to your home page";
    return <LoadingState label={`You are signed in. Taking you ${where}…`} />;
  }
  if (status === "loading" && !busy) return <LoadingState label="Checking your account…" />;

  return <>{children}</>;
}
