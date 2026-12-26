"use client";

// Password reset by email (FR-04). The same message is shown whether or not an account
// exists for the address, so the page cannot be used to find out who is registered.

import { sendPasswordResetEmail } from "firebase/auth";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { authErrorCode, authErrorField, authErrorMessage } from "@/lib/auth/authErrors";
import { getClientAuth } from "@/lib/firebase/client";
import { AuthLink } from "./AuthCard";
import { emailError } from "./formChecks";
import { SignedOutOnly } from "./SignedOutOnly";
import { useFocusRequest } from "./useFocusRequest";

const EMAIL_ID = "reset-email";

export function ResetPasswordForm() {
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const focusField = useFocusRequest();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const problem = emailError(email);
    setFieldError(problem);
    setFormError(null);
    if (problem) {
      focusField(EMAIL_ID);
      return;
    }

    setSubmitting(true);
    try {
      await sendPasswordResetEmail(getClientAuth(), email.trim());
      setSent(true);
    } catch (error) {
      if (authErrorCode(error) === "auth/user-not-found") {
        // Older projects report unknown emails; never reveal that to the visitor.
        setSent(true);
      } else if (authErrorField(error) === "email") {
        setFieldError(authErrorMessage(error));
        focusField(EMAIL_ID);
      } else {
        setFormError(authErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SignedOutOnly busy={submitting}>
      {sent ? (
        <div className="space-y-4">
          <Alert tone="success" title="Check your email">
            If an account exists for that email, we have sent a password reset link. Open the link to choose a new
            password, and check your spam folder if it has not arrived in a few minutes.
          </Alert>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/login" className="w-full sm:flex-1">
              Back to sign in
            </ButtonLink>
            <Button variant="secondary" className="w-full sm:flex-1" onClick={() => setSent(false)}>
              Use a different email
            </Button>
          </div>
        </div>
      ) : (
        <>
          <form noValidate onSubmit={handleSubmit}>
            <fieldset disabled={submitting} className="min-w-0 space-y-4">
              <legend className="sr-only">Request a password reset link</legend>
              {formError && <Alert tone="error">{formError}</Alert>}

              <TextField
                id={EMAIL_ID}
                label="Email address"
                type="email"
                name="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                hint="We will email you a link to choose a new password."
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fieldError}
              />

              <Button type="submit" loading={submitting} className="w-full">
                {submitting ? "Sending link…" : "Send reset link"}
              </Button>
            </fieldset>
          </form>

          <p className="mt-4 border-t border-slate-100 pt-2 text-center text-sm text-slate-600">
            Remembered it? <AuthLink href="/login">Back to sign in</AuthLink>
          </p>
        </>
      )}
    </SignedOutOnly>
  );
}
