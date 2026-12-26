// Browser helper for calling the app's API routes with the user's Firebase ID token.
// Import only from client components.

import { getClientAuth } from "@/lib/firebase/client";
import type { ApiFailure, FieldErrors } from "@/lib/types";

/** A failed API call, with a message that is safe to show the user. */
export class ApiClientError extends Error {
  readonly status: number;
  readonly fieldErrors?: FieldErrors;

  constructor(status: number, message: string, fieldErrors?: FieldErrors) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const DEFAULT_MESSAGES: Record<number, string> = {
  400: "Some fields need attention.",
  401: "Your session has expired. Please sign in again.",
  403: "You do not have permission to do this.",
  404: "We could not find what you were looking for. It may have been removed.",
  429: "Too many requests. Please try again later.",
  500: "Something went wrong on the server. Please try again.",
};

function isFailure(value: unknown): value is ApiFailure {
  return typeof value === "object" && value !== null && (value as { ok?: unknown }).ok === false;
}

/**
 * POSTs JSON to an API route as the signed-in user.
 * Resolves with the response body (`{ ok: true, ... }`) or throws an ApiClientError.
 */
export async function apiPost<T extends object = object>(
  path: string,
  body: unknown = {},
): Promise<{ ok: true } & T> {
  const user = getClientAuth().currentUser;
  if (!user) throw new ApiClientError(401, DEFAULT_MESSAGES[401]);

  let response: Response;
  try {
    const token = await user.getIdToken();
    response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiClientError(0, "Could not reach the server. Check your connection and try again.");
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (response.ok && typeof payload === "object" && payload !== null && (payload as { ok?: unknown }).ok === true) {
    return payload as { ok: true } & T;
  }

  const fallback = DEFAULT_MESSAGES[response.status] ?? DEFAULT_MESSAGES[500];
  if (isFailure(payload)) {
    // 401 and 500 always use the friendly default; other statuses carry a useful reason.
    const message = response.status === 401 || response.status >= 500 ? fallback : payload.error || fallback;
    throw new ApiClientError(response.status, message, payload.fieldErrors);
  }
  throw new ApiClientError(response.status, fallback);
}
