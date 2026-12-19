import { z } from "zod";
import { ApiError, must, readBody, route } from "@/lib/api";
import { basicsSchema } from "@/lib/basics";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

const body = z.object({
  terms: z.literal(true, "Please agree to the Terms first"),
  code: z.string().trim().min(1, "Enter your pass code").max(60),
  basics: basicsSchema,
});

export const POST = route(async (req: Request) => {
  const { code, basics } = await readBody(req, body);
  const db = supabaseAdmin();
  const city = must(
    await db.from("cities").select("id").eq("id", basics.city_id).eq("active", true).maybeSingle(),
  );
  if (!city) throw new ApiError(400, "Choose your city");
  if (!must(await db.rpc("redeem_judge_pass", { p_code: code })))
    throw new ApiError(403, "That pass code isn't valid");

  const { data, error } = await (await supabaseServer()).auth.signInAnonymously({
    options: { data: { terms_accepted_at: new Date().toISOString() } },
  });
  if (error || !data.user) throw new Error(`Anonymous sign-in failed: ${error?.message}`);

  // The database needs the basics to create a profile, so they come with the code.
  must(
    await db.from("profiles").insert({
      ...basics,
      id: data.user.id,
      is_judge: true,
      badge_photo_verified: true,
      badge_age_verified: true,
      city_verified: true,
      status: "questions",
    }),
  );
  return Response.json({ next: "/onboarding/questions" });
});
