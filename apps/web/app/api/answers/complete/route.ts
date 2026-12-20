import { ApiError, must, requireUserId, route } from "@/lib/api";
import { buildPersonality } from "@/lib/personality";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 200; // up to 90 s of Gemma, 24 s of Groq, 30 s of Gemini Flash, then one embedding (Vercel Hobby allows 300)

/** Safe to repeat. The mock payment and matching steps will be added here. */
export const POST = route(async () => {
  const userId = await requireUserId();
  const profile = must(
    await supabaseAdmin().from("profiles").select("status").eq("id", userId).maybeSingle(),
  );
  if (profile?.status !== "questions") throw new ApiError(409, "You can't change your answers right now");
  return Response.json(await buildPersonality(userId));
});
