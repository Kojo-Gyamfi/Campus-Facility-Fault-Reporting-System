import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoadingState } from "@/components/PageState";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthCard title="Sign in" description="Report facility faults and follow each repair until it is fixed.">
      {/* LoginForm reads ?next= with useSearchParams, which needs a Suspense boundary. */}
      <Suspense fallback={<LoadingState />}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
