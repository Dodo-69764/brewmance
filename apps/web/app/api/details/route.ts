import { must, readBody, requireUserId, route } from "@/lib/api";
import { detailsSchema } from "@/lib/details";
import { requireOpenSignup } from "@/lib/signup";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** My own details. They include religion, so browsers can't read the table at all. */
export const GET = route(async () => {
  const userId = await requireUserId();
  return Response.json(
    must(
      await supabaseAdmin()
        .from("profile_details")
        .select("height_cm, education, occupation, religion, languages, goal, must_haves, pref_height_min, pref_height_max")
        .eq("user_id", userId)
        .maybeSingle(),
    ),
  );
});

export const PUT = route(async (req: Request) => {
  const userId = await requireUserId();
  const details = await readBody(req, detailsSchema);
  await requireOpenSignup(userId, "You've started matching, so these can't be changed");
  must(await supabaseAdmin().from("profile_details").upsert({ ...details, user_id: userId }));
  return Response.json({ ok: true });
});
