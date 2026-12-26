"use client";

// Self-registration (FR-01): creates the Firebase Authentication account, saves the name,
// then asks the server to create the `users/{uid}` profile with the role "student". Also
// sends the verification email, which the student needs before submitting a report.

import { createUserWithEmailAndPassword, sendEmailVerification, updateProfile, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { apiPost } from "@/lib/api/client";
import { authErrorField, authErrorMessage } from "@/lib/auth/authErrors";
import { getClientAuth } from "@/lib/firebase/client";
import { HOME_PATH } from "@/lib/navigation";
import { fieldErrors, firstError, registerSchema } from "@/lib/validation";
import { AuthLink } from "./AuthCard";
import { MIN_PASSWORD_LENGTH, confirmPasswordError, emailError, newPasswordError } from "./formChecks";
import { SignedOutOnly } from "./SignedOutOnly";
import { useFocusRequest } from "./useFocusRequest";

type Field = "name" | "email" | "password" | "confirmPassword";
type Errors = Partial<Record<Field, string>>;

/** In page order, so the first problem gets focus. */
const FIELD_IDS: Record<Field, string> = {
  name: "register-name",
  email: "register-email",
  password: "register-password",
  confirmPassword: "register-confirm-password",
};

const NEW_ACCOUNT_HOME = HOME_PATH.student;

/** How long the "still finishing your profile" notice stays before moving on. */
const FINISHING_NOTICE_MS = 3000;

type Phase = "idle" | "creating" | "finishing";

export function RegisterForm() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const focusField = useFocusRequest();

  // The account exists but the profile request failed. AuthProvider repairs the profile
  // by itself, so show a short notice and then continue.
  useEffect(() => {
    if (phase !== "finishing") return;
    const timer = setTimeout(() => router.replace(NEW_ACCOUNT_HOME), FINISHING_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [phase, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (phase !== "idle") return;

    const parsedName = registerSchema.safeParse({ name });
    const found: Errors = {
      name: parsedName.success ? undefined : firstError(fieldErrors(parsedName.error), "name"),
      email: emailError(email),
      password: newPasswordError(password),
      confirmPassword: confirmPasswordError(password, confirmPassword),
    };
    setErrors(found);
    setFormError(null);
    const firstInvalid = (Object.keys(FIELD_IDS) as Field[]).find((field) => found[field]);
    if (firstInvalid || !parsedName.success) {
      focusField(FIELD_IDS[firstInvalid ?? "name"]);
      return;
    }
    const cleanName = parsedName.data.name;

    setPhase("creating");
    let user: User;
    try {
      ({ user } = await createUserWithEmailAndPassword(getClientAuth(), email.trim(), password));
    } catch (error) {
      // Nothing was created, so the form can simply be corrected and sent again.
      const field = authErrorField(error);
      if (field) {
        setErrors({ [field]: authErrorMessage(error) });
        focusField(FIELD_IDS[field]);
      } else {
        setFormError(authErrorMessage(error));
      }
      setPhase("idle");
      return;
    }

    // Not awaited: if it fails, the reports pages offer to send the email again.
    sendEmailVerification(user).catch((error: unknown) => {
      console.warn("[register] could not send the verification email:", error);
    });

    try {
      await updateProfile(user, { displayName: cleanName });
    } catch (error) {
      // Only the Auth display name; the profile document below is what the app uses.
      console.warn("[register] could not save the display name:", error);
    }

    try {
      await apiPost("/api/users/register", { name: cleanName });
      router.replace(NEW_ACCOUNT_HOME);
    } catch (error) {
      console.error("[register] could not create the user profile:", error);
      setPhase("finishing");
    }
  }

  if (phase === "finishing") {
    return (
      <div className="space-y-4">
        <Alert tone="info" title="Your account has been created">
          We are still finishing your profile, which can take a few seconds. Taking you to your reports…
        </Alert>
        <ButtonLink href={NEW_ACCOUNT_HOME} replace className="w-full">
          Continue now
        </ButtonLink>
      </div>
    );
  }

  const busy = phase !== "idle";

  return (
    <SignedOutOnly busy={busy}>
      <form noValidate onSubmit={handleSubmit}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <legend className="sr-only">Create a student account</legend>
          {formError && <Alert tone="error">{formError}</Alert>}

          <TextField
            id={FIELD_IDS.name}
            label="Full name"
            name="name"
            autoComplete="name"
            autoCapitalize="words"
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={errors.name}
          />

          <TextField
            id={FIELD_IDS.email}
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            hint="Use your campus email. Updates about your reports are sent here."
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            error={errors.email}
          />

          <TextField
            id={FIELD_IDS.password}
            label="Password"
            type="password"
            name="password"
            autoComplete="new-password"
            hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={errors.password}
          />

          <TextField
            id={FIELD_IDS.confirmPassword}
            label="Confirm password"
            type="password"
            name="confirmPassword"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            error={errors.confirmPassword}
          />

          <Button type="submit" loading={busy} className="w-full">
            {busy ? "Creating your account…" : "Create account"}
          </Button>
        </fieldset>
      </form>

      <p className="mt-4 border-t border-slate-100 pt-2 text-center text-sm text-slate-600">
        Already have an account? <AuthLink href="/login">Sign in</AuthLink>
      </p>
    </SignedOutOnly>
  );
}
