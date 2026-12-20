import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { respondBooking } from "@/lib/booking";

const body = z.object({ accept: z.boolean() });

/** Yes or no to the match's suggestion. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { accept } = await readBody(req, body);
  return Response.json(await respondBooking(userId, accept));
});
