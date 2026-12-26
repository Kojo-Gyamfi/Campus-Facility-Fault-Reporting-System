"use client";

// Shows its children only to signed-in users with one of the allowed roles.
// Signed-out visitors go to /login (and come back afterwards); users with another role
// go to their own home page. This is for the user interface only: the server routes and
// firestore.rules enforce the same limits.

import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { HOME_PATH } from "@/lib/navigation";
import type { Role } from "@/lib/types";
import { ErrorState, LoadingState } from "./PageState";
import { Button } from "./ui/Button";

export function RoleGuard({ allow, children }: { allow: readonly Role[]; children: ReactNode }) {
  const { status, profile, error, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const role = profile?.role ?? null;
  const roleAllowed = role !== null && allow.includes(role);
  const allowed = status === "ready" && roleAllowed;

  useEffect(() => {
    if (status === "signedOut") {
      const search = typeof window !== "undefined" ? window.location.search : "";
      router.replace(`/login?next=${encodeURIComponent(pathname + search)}`);
    } else if (status === "ready" && role && !roleAllowed) {
      router.replace(HOME_PATH[role]);
    }
  }, [status, role, roleAllowed, pathname, router]);

  if (status === "error") {
    return (
      <ErrorState
        title="We could not load your account"
        message={error ?? "Please try again."}
        action={
          <Button variant="secondary" onClick={() => void signOut()}>
            Sign out
          </Button>
        }
      />
    );
  }

  if (!allowed) {
    const label =
      status === "signedOut"
        ? "Taking you to the sign-in page…"
        : status === "ready"
          ? "You do not have access to that page. Taking you to your home page…"
          : "Checking your account…";
    return <LoadingState label={label} />;
  }

  return <>{children}</>;
}
