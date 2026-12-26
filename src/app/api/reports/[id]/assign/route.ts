// POST /api/reports/[id]/assign: an admin assigns (or reassigns) a technician and sets
// the priority (FR-12, FR-13). Emails the reporter and the technician.

import { handle, ok, parseBody } from "@/lib/api/server";
import { requireUser } from "@/lib/auth/requireUser";
import { changeStatus } from "@/lib/reports/changeStatus";
import { assignSchema } from "@/lib/validation";

export const runtime = "nodejs";

export const POST = handle(async (request, context: RouteContext<"/api/reports/[id]/assign">) => {
  const { id } = await context.params;
  const actor = await requireUser(request);
  const input = await parseBody(request, assignSchema);

  const result = await changeStatus({
    reportId: id,
    actor,
    to: "assigned",
    technicianId: input.technicianId,
    priority: input.priority,
    note: input.note,
  });
  return ok(result);
});
