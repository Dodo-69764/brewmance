import { ApiError, must, readBody, requireUserId, route } from "@/lib/api";
import { basicsSchema } from "@/lib/basics";
import { isSignupOpen, UNVERIFIED } from "@/lib/signup";
import { supabaseAdmin } from "@/lib/supabase/admin";

const LOCKED = "You've finished signing up, so these can't be changed";

/** My own basics, to fill the form in again. Browsers can't read dates of birth from the database. */
export const GET = route(async () => {
  const userId = await requireUserId();
  const basics = must(
    await supabaseAdmin()
      .from("profiles")
      .select("display_name, claimed_dob, gender, seeking, pref_age_min, pref_age_max, city_id")
      .eq("id", userId)
      .maybeSingle(),
  );
  return Response.json(basics);
});

/** Creates the profile, or corrects it while sign-up is still open. */
export const PUT = route(async (req: Request) => {
  const userId = await requireUserId();
  const basics = await readBody(req, basicsSchema);
  const db = supabaseAdmin();
  const [city, profile] = await Promise.all([
    db.from("cities").select("id").eq("id", basics.city_id).eq("active", true).maybeSingle().then(must),
    db.from("profiles").select("*").eq("id", userId).maybeSingle().then(must),
  ]);
  if (!city) throw new ApiError(400, "Choose your city");
  if (!profile) {
    must(await db.from("profiles").insert({ ...basics, id: userId }));
    return Response.json({ ok: true });
  }
  if (!(await isSignupOpen(userId, profile.status))) throw new ApiError(409, LOCKED);

  // The selfie was checked against these, so a verified person has to take it again. Judges skip the selfie.
  const recheck =
    !profile.is_judge &&
    profile.status === "questions" &&
    (basics.claimed_dob !== profile.claimed_dob || basics.gender !== profile.gender);
  const moved = !profile.is_judge && basics.city_id !== profile.city_id;
  const saved = must(
    await db
      .from("profiles")
      .update({ ...basics, ...(moved && { city_verified: false }), ...(recheck && UNVERIFIED) })
      .eq("id", userId)
      .eq("status", profile.status) // a selfie check may have finished in the meantime
      .select("id"),
  );
  if (!saved!.length) throw new ApiError(409, "Something changed while you were editing. Please try again.");
  return Response.json({ ok: true });
});
