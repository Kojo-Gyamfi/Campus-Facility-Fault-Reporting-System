// POST /api/reports/[id]/resolve: the assigned technician marks the job resolved with a
// resolution note (FR-18). Sets resolvedAt and emails the reporter.

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { resolveSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/resolve">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  const input = await parseBody(request, resolveSchema);

  const result = await changeStatus({ reportId: id, actor, to: "resolved", note: input.note });
  return ok(result);
});
