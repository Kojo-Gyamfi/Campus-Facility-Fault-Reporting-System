// POST /api/reports/[id]/reject: an admin rejects a submitted report with a reason
// (FR-14). Emails the reporter.

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { rejectSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/reject">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  const input = await parseBody(request, rejectSchema);

  const result = await changeStatus({ reportId: id, actor, to: "rejected", note: input.reason });
  return ok(result);
});
