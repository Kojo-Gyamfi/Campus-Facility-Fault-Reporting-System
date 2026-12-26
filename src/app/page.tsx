"use client";

// Home: sends each visitor to the right place (signed out to /login, otherwise to the
// home page for their role).

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ErrorState, LoadingState } from "@/components/PageState";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/AuthProvider";
import { HOME_PATH } from "@/lib/navigation";

export default function HomePage() {
  const { status, user, profile, error, signOut } = useAuth();
  const router = useRouter();
  const role = profile?.role ?? null;

  useEffect(() => {
    if (status === "signedOut") router.replace("/login");
    else if (status === "ready" && role) router.replace(HOME_PATH[role]);
  }, [status, role, router]);

  if (status === "error") {
    return (
      <ErrorState
        title={user ? "We could not load your account" : "The app could not start"}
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

  const label =
    status === "signedOut"
      ? "Taking you to the sign-in page…"
      : status === "ready"
        ? "Taking you to your home page…"
        : "Checking your account…";
  return <LoadingState label={label} />;
}
