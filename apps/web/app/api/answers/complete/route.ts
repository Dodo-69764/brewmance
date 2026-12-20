import { ApiError, must, requireUserId, route } from "@/lib/api";
import { buildPersonality } from "@/lib/personality";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 200; // up to 90 s of Gemma, 24 s of Groq, 30 s of Gemini Flash, then one embedding (Vercel Hobby allows 300)

/**
 * Builds the vibe profile from the saved answers. Safe to repeat: it is cached by answers_hash, so it only
 * calls the AI when the answers, the prompt or the signal map changed. Also used by the match screen to
 * refresh a profile made before signals existed, so people already in the pool can call it too.
 */
export const POST = route(async () => {
  const userId = await requireUserId();
  const profile = must(
    await supabaseAdmin().from("profiles").select("status").eq("id", userId).maybeSingle(),
  );
  if (!["questions", "waiting", "on_cooldown"].includes(profile?.status ?? "")) throw new ApiError(409, "You can't change your answers right now");
  return Response.json(await buildPersonality(userId));
});
