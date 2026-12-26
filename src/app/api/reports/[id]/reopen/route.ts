// POST /api/reports/[id]/reopen: the reporter reopens a resolved report with a reason
// (FR-10). Clears resolvedAt.

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { reopenSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/reopen">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  const input = await parseBody(request, reopenSchema);

  const result = await changeStatus({ reportId: id, actor, to: "reopened", note: input.reason });
  return ok(result);
});
