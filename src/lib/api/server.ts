// Helpers shared by every route handler: errors, JSON responses and body validation.
// SERVER ONLY.

import type { z } from "zod";
import type { ApiFailure, FieldErrors } from "@/lib/types";
import { fieldErrors } from "@/lib/validation";

/** An error with an HTTP status and a message that is safe to show the user. */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors?: FieldErrors;

  constructor(status: number, message: string, fieldErrors?: FieldErrors) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

/** `{ ok: true, ...data }` */
export function ok<T extends object>(data: T, status = 200): Response {
  return Response.json({ ok: true, ...data }, { status });
}

/** `{ ok: false, error, fieldErrors? }` */
export function fail(status: number, error: string, errors?: FieldErrors): Response {
  const body: ApiFailure = errors ? { ok: false, error, fieldErrors: errors } : { ok: false, error };
  return Response.json(body, { status });
}

/**
 * Reads the JSON body and validates it with `schema`.
 * Throws a 400 ApiError with field messages when it is invalid. An empty body counts as `{}`.
 */
export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.output<S>> {
  const text = await request.text();
  let raw: unknown = {};
  if (text.trim() !== "") {
    try {
      raw = JSON.parse(text);
    } catch {
      throw new ApiError(400, "The request body must be valid JSON.");
    }
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ApiError(400, "Some fields need attention.", fieldErrors(result.error));
  }
  return result.data;
}

/**
 * Wraps a route handler so every failure becomes `{ ok: false, error }` with the right
 * status. Unexpected errors are logged on the server and reported as 500 without details.
 */
export function handle<Ctx>(
  handler: (request: Request, context: Ctx) => Promise<Response>,
): (request: Request, context: Ctx) => Promise<Response> {
  return async (request, context) => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (error instanceof ApiError) {
        return fail(error.status, error.message, error.fieldErrors);
      }
      console.error(`[api] ${request.method} ${new URL(request.url).pathname} failed:`, error);
      return fail(500, "Something went wrong on the server. Please try again.");
    }
  };
}
