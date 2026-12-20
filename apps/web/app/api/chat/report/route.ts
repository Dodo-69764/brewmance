import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { REPORT_REASONS, report } from "@/lib/chat";

const body = z.object({ reason_code: z.enum(REPORT_REASONS, "Pick a reason"), details: z.string().trim().max(1000).optional() });

/** Reports the match to Team Cupid 2.0. The chat stays open unless they also block. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const b = await readBody(req, body);
  return Response.json(await report(userId, b.reason_code, b.details));
});
