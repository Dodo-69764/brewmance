import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { DECLINE_REASONS, respond } from "@/lib/matching/run";

const body = z.discriminatedUnion("accept", [
  z.object({ accept: z.literal(true) }),
  z.object({ accept: z.literal(false), reason_code: z.enum(DECLINE_REASONS, "Pick a reason"), reason: z.string().trim().max(500).optional() }),
]);

/** Accept, or "Not for me" with a reason. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const b = await readBody(req, body);
  return Response.json(await respond(userId, b.accept, b.accept ? undefined : b.reason_code, b.accept ? undefined : b.reason));
});
