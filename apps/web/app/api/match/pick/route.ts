import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { pickStep } from "@/lib/matching/run";

export const maxDuration = 60; // Gemma 25 s, Groq 8 s, Gemini Flash 8 s, then the database

const body = z.object({ run_id: z.uuid() });

/** Step 2: the AI picks from the shortlist and the match is created. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { run_id } = await readBody(req, body);
  return Response.json(await pickStep(userId, run_id));
});
