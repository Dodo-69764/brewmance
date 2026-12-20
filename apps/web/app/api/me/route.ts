import { must, requireUserId, route } from "@/lib/api";
import { nextStep } from "@/lib/auth/next-step";
import { ageFromDob } from "@/lib/basics";
import { listPhotos } from "@/lib/photos";
import { isSignupOpen } from "@/lib/signup";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const GET = route(async () => {
  const id = await requireUserId();
  const db = supabaseAdmin();
  const profile = must(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  if (!profile) return Response.json({ profile: null, photos: [], next: nextStep(null, 0, false), signup_open: true });

  const [photos, city, details] = await Promise.all([
    listPhotos(id),
    db.from("cities").select("name").eq("id", profile.city_id).single().then(must),
    db.from("profile_details").select("user_id").eq("user_id", id).maybeSingle().then(must),
  ]);
  return Response.json({
    next: nextStep(profile, photos.length, !!details),
    signup_open: isSignupOpen(profile.status),
    photos,
    profile: {
      id,
      display_name: profile.display_name,
      age: ageFromDob(profile.claimed_dob),
      gender: profile.gender,
      seeking: profile.seeking,
      city: city!.name,
      city_verified: profile.city_verified,
      bio: profile.bio,
      badge_photo_verified: profile.badge_photo_verified,
      badge_age_verified: profile.badge_age_verified,
      status: profile.status,
      is_demo: profile.is_demo,
      is_judge: profile.is_judge,
    },
  });
});

/** Deletes my account, photos, answers and matches for good. Everything else in the database goes with the account. */
export const DELETE = route(async () => {
  const id = await requireUserId();
  const db = supabaseAdmin();
  const bucket = db.storage.from("photos");
  // Files first: without the account nobody could ask for them to be removed again.
  const files = must(await bucket.list(id, { limit: 1000 }));
  if (files?.length) must(await bucket.remove(files.map((f) => `${id}/${f.name}`)));
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) throw error;
  return Response.json({ deleted: true });
});
