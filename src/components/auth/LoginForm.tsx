"use client";

// Email and password sign-in (FR-02). After signing in, SignedOutOnly sends the user to
// the page they asked for (?next=) or to their role's home page once the profile loads.

import { signInWithEmailAndPassword } from "firebase/auth";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { authErrorField, authErrorMessage } from "@/lib/auth/authErrors";
import { getClientAuth } from "@/lib/firebase/client";
import { safeNextPath } from "@/lib/navigation";
import { AuthLink } from "./AuthCard";
import { currentPasswordError, emailError } from "./formChecks";
import { SignedOutOnly } from "./SignedOutOnly";
import { useFocusRequest } from "./useFocusRequest";

type Field = "email" | "password";
type Errors = Partial<Record<Field, string>>;

const FIELD_IDS: Record<Field, string> = { email: "login-email", password: "login-password" };

export function LoginForm() {
  const redirectTo = safeNextPath(useSearchParams().get("next"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const focusField = useFocusRequest();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const found: Errors = { email: emailError(email), password: currentPasswordError(password) };
    setErrors(found);
    setFormError(null);
    const firstInvalid = (Object.keys(FIELD_IDS) as Field[]).find((field) => found[field]);
    if (firstInvalid) {
      focusField(FIELD_IDS[firstInvalid]);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(getClientAuth(), email.trim(), password);
      // Stay busy: SignedOutOnly redirects as soon as the profile has loaded.
    } catch (error) {
      const field = authErrorField(error);
      if (field) {
        setErrors({ [field]: authErrorMessage(error) });
        focusField(FIELD_IDS[field]);
      } else {
        setFormError(authErrorMessage(error));
      }
      setSubmitting(false);
    }
  }

  return (
    <SignedOutOnly redirectTo={redirectTo} busy={submitting}>
      <form noValidate onSubmit={handleSubmit}>
        <fieldset disabled={submitting} className="min-w-0 space-y-4">
          <legend className="sr-only">Sign in with your email and password</legend>
          {formError && <Alert tone="error">{formError}</Alert>}

          <TextField
            id={FIELD_IDS.email}
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
          />

          <div>
            <TextField
              id={FIELD_IDS.password}
              label="Password"
              type="password"
              name="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.password}
            />
            <div className="flex justify-end">
              <AuthLink href="/reset-password" className="text-sm">
                Forgot your password?
              </AuthLink>
            </div>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            {submitting ? "Signing in…" : "Sign in"}
          </Button>
        </fieldset>
      </form>

      <p className="mt-4 border-t border-slate-100 pt-2 text-center text-sm text-slate-600">
        New here? <AuthLink href="/register">Create an account</AuthLink>
      </p>
    </SignedOutOnly>
  );
}
