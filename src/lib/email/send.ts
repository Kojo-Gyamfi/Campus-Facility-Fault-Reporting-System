// Sends (or logs) a notification email and records the attempt in `emailLog`.
// SERVER ONLY.
//
// EMAIL_MODE=log  (default) prints the email to the server console; outcome "logged".
// EMAIL_MODE=smtp sends it with nodemailer; outcome "sent" or "failed".
//
// sendEmail() never throws: a failed email must never block or undo a status change (NFR-05).

import { FieldValue } from "firebase-admin/firestore";
import { createTransport } from "nodemailer";
import { adminDb } from "@/lib/firebase/admin";
import type { EmailOutcome, EmailTemplate } from "@/lib/types";
import { renderEmail, type EmailRecipient, type EmailReport, type RenderedEmail } from "./templates";

type Transporter = ReturnType<typeof createTransport>;

let cachedTransporter: { key: string; transporter: Transporter } | null = null;

function emailMode(): "log" | "smtp" {
  return process.env.EMAIL_MODE?.trim().toLowerCase() === "smtp" ? "smtp" : "log";
}

function smtpTransporter(): Transporter {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;

  if (!host) throw new Error("SMTP_HOST is not set.");
  if (!Number.isInteger(port) || port <= 0) throw new Error("SMTP_PORT is not a valid port number.");

  const key = [host, port, user].join("|");
  if (cachedTransporter?.key === key) return cachedTransporter.transporter;

  const transporter = createTransport({
    host,
    port,
    secure: port === 465,
    auth: user ? { user, pass } : undefined,
    // Short limits: the route waits for the send (so every attempt is in emailLog before
    // it answers), and an unreachable mail server must not hold the user's request for
    // long. Working providers answer in well under a second.
    connectionTimeout: 5_000,
    greetingTimeout: 5_000,
    socketTimeout: 10_000,
  });
  cachedTransporter = { key, transporter };
  return transporter;
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.slice(0, 500);
}

function logToConsole(template: EmailTemplate, recipient: EmailRecipient, email: RenderedEmail) {
  console.info(
    [
      "",
      `[email:log] template=${template}`,
      `To: ${recipient.name} <${recipient.email}>`,
      `Subject: ${email.subject}`,
      "",
      email.text,
      "",
    ].join("\n"),
  );
}

async function writeLog(
  report: EmailReport,
  recipient: EmailRecipient,
  template: EmailTemplate,
  outcome: EmailOutcome,
  error: string | null,
) {
  try {
    await adminDb().collection("emailLog").add({
      reportId: report.id,
      recipient: recipient.email,
      template,
      outcome,
      error,
      sentAt: FieldValue.serverTimestamp(),
    });
  } catch (logError) {
    console.error("[email] Could not write emailLog entry:", logError);
  }
}

/**
 * Sends one notification email, then writes the outcome to `emailLog`.
 * Always resolves; returns the outcome.
 */
export async function sendEmail(
  template: EmailTemplate,
  report: EmailReport,
  recipient: EmailRecipient,
): Promise<EmailOutcome> {
  let outcome: EmailOutcome;
  let error: string | null = null;

  try {
    if (!recipient.email) throw new Error("The recipient has no email address.");
    const email = renderEmail(template, report, recipient, process.env.APP_BASE_URL ?? "");

    if (emailMode() === "log") {
      logToConsole(template, recipient, email);
      outcome = "logged";
    } else {
      const from = process.env.EMAIL_FROM?.trim();
      if (!from) throw new Error("EMAIL_FROM is not set.");
      await smtpTransporter().sendMail({
        from,
        to: { name: recipient.name, address: recipient.email },
        subject: email.subject,
        text: email.text,
        html: email.html,
      });
      outcome = "sent";
    }
  } catch (sendError) {
    outcome = "failed";
    error = errorMessage(sendError);
    console.error(`[email] ${template} to ${recipient.email || "(no address)"} failed: ${error}`);
  }

  await writeLog(report, recipient, template, outcome, error);
  return outcome;
}
