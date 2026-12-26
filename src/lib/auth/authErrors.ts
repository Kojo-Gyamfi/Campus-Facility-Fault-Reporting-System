// Plain-language messages for Firebase Authentication errors. Pure, so it can be unit tested.

const INCORRECT_CREDENTIALS = "Incorrect email or password.";
const INVALID_EMAIL = "Enter a valid email address.";
const WEAK_PASSWORD = "Choose a stronger password: use at least 8 characters, mixing letters and numbers.";

// A Map, so codes such as "constructor" never match inherited object keys.
const MESSAGES = new Map<string, string>([
  ["auth/invalid-credential", INCORRECT_CREDENTIALS],
  ["auth/invalid-login-credentials", INCORRECT_CREDENTIALS],
  ["auth/wrong-password", INCORRECT_CREDENTIALS],
  ["auth/user-not-found", INCORRECT_CREDENTIALS],
  ["auth/invalid-email", INVALID_EMAIL],
  ["auth/missing-email", INVALID_EMAIL],
  ["auth/missing-password", "Enter your password."],
  ["auth/email-already-in-use", "An account with this email already exists. Sign in or reset your password."],
  ["auth/weak-password", WEAK_PASSWORD],
  ["auth/password-does-not-meet-requirements", WEAK_PASSWORD],
  ["auth/too-many-requests", "Too many attempts. Wait a few minutes or reset your password."],
  ["auth/network-request-failed", "Could not connect. Check your internet connection and try again."],
  ["auth/user-disabled", "This account has been disabled. Contact the facilities office for help."],
  [
    "auth/operation-not-allowed",
    "Email and password sign-in is not turned on for this app yet. Contact the facilities office.",
  ],
]);

export const GENERIC_AUTH_ERROR = "Something went wrong. Please try again.";

/** The Firebase error code (for example "auth/invalid-email"), or null if there is none. */
export function authErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/** A sentence that is safe to show the user for any error thrown by Firebase Authentication. */
export function authErrorMessage(error: unknown): string {
  const code = authErrorCode(error);
  return (code && MESSAGES.get(code)) || GENERIC_AUTH_ERROR;
}

/** The form field an error belongs to, so forms can show it next to that field. */
export function authErrorField(error: unknown): "email" | "password" | null {
  switch (authErrorCode(error)) {
    case "auth/invalid-email":
    case "auth/missing-email":
    case "auth/email-already-in-use":
      return "email";
    case "auth/missing-password":
    case "auth/weak-password":
    case "auth/password-does-not-meet-requirements":
      return "password";
    default:
      return null;
  }
}
