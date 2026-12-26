"use client";

// Asks a student to verify their email address. POST /api/reports refuses a report until
// they have, so nobody can make the app send email to an address that is not theirs.

import { sendEmailVerification } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/lib/auth/AuthProvider";
import { authErrorMessage } from "@/lib/auth/authErrors";
import { getClientAuth } from "@/lib/firebase/client";

/**
 * Whether the signed-in user has verified their email. Checks again whenever they return
 * to this tab, because the link in the email opens in another one.
 */
export function useEmailVerified() {
  const { user } = useAuth();
  // The user ID seen as verified during this visit (Firebase updates its User in place,
  // which React does not notice).
  const [verifiedUid, setVerifiedUid] = useState<string | null>(null);
  const verified = user !== null && (user.emailVerified || verifiedUid === user.uid);

  /** Asks Firebase again. Resolves with the answer; throws a Firebase error if it cannot. */
  const check = useCallback(async (): Promise<boolean> => {
    const current = getClientAuth().currentUser;
    if (!current) return false;
    await current.reload();
    if (current.emailVerified) setVerifiedUid(current.uid);
    return current.emailVerified;
  }, []);

  useEffect(() => {
    if (!user || verified) return;
    const onFocus = () => {
      check().catch((error: unknown) => console.warn("[auth] could not check the email address:", error));
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [user, verified, check]);

  return { verified, check, email: user?.email ?? "" };
}

type Message = { tone: "error" | "success" | "info"; text: string };

export function VerifyEmailNotice({
  email,
  check,
  className = "",
}: {
  email: string;
  check: () => Promise<boolean>;
  className?: string;
}) {
  const [busy, setBusy] = useState<"check" | "send" | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  async function run(action: "check" | "send", work: () => Promise<Message | null>) {
    setBusy(action);
    setMessage(null);
    try {
      setMessage(await work());
    } catch (error) {
      setMessage({ tone: "error", text: authErrorMessage(error) });
    } finally {
      setBusy(null);
    }
  }

  const handleCheck = () =>
    run("check", async () =>
      (await check()) ? null : { tone: "info", text: "Not verified yet. Open the link in the email, then try again." },
    );

  const handleSend = () =>
    run("send", async () => {
      const user = getClientAuth().currentUser;
      if (user) await sendEmailVerification(user);
      return { tone: "success", text: "Email sent. It can take a minute to arrive." };
    });

  return (
    <div className={`space-y-3 ${className}`}>
      <Alert tone="warning" title="Verify your email address">
        <p className="break-words">
          Before you can report a fault, open the link we sent to <strong>{email}</strong>. Check your spam folder if you
          cannot find it.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <Button onClick={handleCheck} loading={busy === "check"} disabled={busy !== null}>
            I have verified it
          </Button>
          <Button variant="secondary" onClick={handleSend} loading={busy === "send"} disabled={busy !== null}>
            Send the email again
          </Button>
        </div>
      </Alert>
      {message && <Alert tone={message.tone}>{message.text}</Alert>}
    </div>
  );
}
