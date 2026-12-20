import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { UNMATCH_REASONS, unmatch } from "@/lib/chat";

const body = z.object({ reason_code: z.enum(UNMATCH_REASONS).optional(), reason: z.string().trim().max(500).optional() });

/** Ends the match for both. The chat closes and nobody can reply. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const b = await readBody(req, body);
  return Response.json(await unmatch(userId, b.reason_code, b.reason));
});
