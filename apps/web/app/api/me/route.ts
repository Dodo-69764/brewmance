import { must, requireUserId, route } from "@/lib/api";
import { ageFromDob, MIN_PHOTOS } from "@/lib/basics";
import { listPhotos } from "@/lib/photos";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const GET = route(async () => {
  const id = await requireUserId();
  const db = supabaseAdmin();
  const profile = must(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  if (!profile) return Response.json({ profile: null, photos: [], next: "/onboarding/basics" });

  const [photos, city] = await Promise.all([
    listPhotos(id),
    db.from("cities").select("name").eq("id", profile.city_id).single().then(must),
  ]);
  const next =
    profile.status === "blocked_age"
      ? "/blocked"
      : profile.status === "questions"
        ? "/onboarding/questions"
        : profile.status !== "onboarding"
          ? "/match"
          : photos.length < MIN_PHOTOS
            ? "/onboarding/photos"
            : "/onboarding/selfie";
  return Response.json({
    next,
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
