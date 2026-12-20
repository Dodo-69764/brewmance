import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { revealStep } from "@/lib/matching/run";

export const maxDuration = 60;

const body = z.object({ run_id: z.uuid() });

/** Step 3: the AI writes the reveal, once per match. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { run_id } = await readBody(req, body);
  return Response.json(await revealStep(userId, run_id));
});
