// POST /api/reports/[id]/start: the assigned technician starts work (FR-17).

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { emptySchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/start">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  await parseBody(request, emptySchema);

  const result = await changeStatus({ reportId: id, actor, to: "in_progress" });
  return ok(result);
});
