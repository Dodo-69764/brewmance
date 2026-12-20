import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { block, REPORT_REASONS } from "@/lib/chat";

const body = z.object({ report: z.object({ reason_code: z.enum(REPORT_REASONS, "Pick a reason"), details: z.string().trim().max(1000).optional() }).optional() });

/** Blocks the match (and optionally reports them). Ends the match if it's still open. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const b = await readBody(req, body);
  return Response.json(await block(userId, b.report));
});
