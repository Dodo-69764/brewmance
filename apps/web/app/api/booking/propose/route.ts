import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { propose } from "@/lib/booking";

const body = z.object({ slot_id: z.uuid("Pick a time") });

/** Suggests a café and a time to the match. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { slot_id } = await readBody(req, body);
  return Response.json(await propose(userId, slot_id));
});
