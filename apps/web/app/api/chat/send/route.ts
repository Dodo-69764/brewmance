import { after } from "next/server";
import { z } from "zod";
import { readBody, requireUserId, route } from "@/lib/api";
import { MAX_MESSAGE, sendMessage } from "@/lib/chat";

// A demo profile's AI reply is written after the response, so it needs time to finish.
export const maxDuration = 60;

const body = z.object({ body: z.string().trim().min(1, "Write a message first").max(MAX_MESSAGE, `Keep it under ${MAX_MESSAGE} characters`) });

/** Sends a message. Refused once the match has ended. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { body: text } = await readBody(req, body);
  const { message, ai } = await sendMessage(userId, text);
  if (ai) after(ai);
  return Response.json({ message, ai_replying: !!ai });
});
