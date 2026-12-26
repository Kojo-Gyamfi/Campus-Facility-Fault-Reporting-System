// Client-side checks for the sign-in, register and reset-password forms, so people get
// an inline message before anything is sent to Firebase. Pure, so it can be unit tested.

import { z } from "zod";

export const MIN_PASSWORD_LENGTH = 8;

const emailFormat = z.email();

/** A message for the email field, or undefined when it looks valid. */
export function emailError(email: string): string | undefined {
  const value = email.trim();
  if (!value) return "Enter your email address.";
  return emailFormat.safeParse(value).success ? undefined : "Enter a valid email address.";
}

/** A message for the password field on the sign-in form, or undefined. */
export function currentPasswordError(password: string): string | undefined {
  return password ? undefined : "Enter your password.";
}

/** A message for a new password, or undefined when it is long enough. */
export function newPasswordError(password: string): string | undefined {
  if (!password) return "Choose a password.";
  return password.length < MIN_PASSWORD_LENGTH ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined;
}

/** A message for the "confirm password" field, or undefined when it matches. */
export function confirmPasswordError(password: string, confirmation: string): string | undefined {
  if (!confirmation) return "Enter your password again.";
  return confirmation === password ? undefined : "The passwords do not match.";
}
