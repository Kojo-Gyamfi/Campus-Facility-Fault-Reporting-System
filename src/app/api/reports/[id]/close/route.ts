// POST /api/reports/[id]/close: the reporter confirms the fix, or an admin closes a
// resolved report (FR-10).

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { emptySchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/close">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  await parseBody(request, emptySchema);

  const result = await changeStatus({ reportId: id, actor, to: "closed" });
  return ok(result);
});
