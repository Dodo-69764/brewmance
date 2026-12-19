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
  if (!profile) return Response.json({ profile: null, photos: [], next: nextStep(null, 0), signup_open: true });

  const [photos, city, signup_open] = await Promise.all([
    listPhotos(id),
    db.from("cities").select("name").eq("id", profile.city_id).single().then(must),
    isSignupOpen(id, profile.status),
  ]);
  return Response.json({
    next: nextStep(profile, photos.length),
    signup_open,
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
