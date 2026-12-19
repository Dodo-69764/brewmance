import { ApiError, must, requireUserId, route } from "@/lib/api";
import { buildPersonality } from "@/lib/personality";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 120; // up to 24s of Groq, 60s of Gemma retries and one embedding

/** Safe to repeat. The mock payment and matching steps will be added here. */
export const POST = route(async () => {
  const userId = await requireUserId();
  const profile = must(
    await supabaseAdmin().from("profiles").select("status").eq("id", userId).maybeSingle(),
  );
  if (profile?.status !== "questions") throw new ApiError(409, "You can't change your answers right now");
  return Response.json(await buildPersonality(userId));
});
