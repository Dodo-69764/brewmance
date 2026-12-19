import { z } from "zod";
import { ApiError, must, readBody, requireUserId, route } from "@/lib/api";
import { ageFromDob, MIN_PHOTOS } from "@/lib/basics";
import { config } from "@/lib/config";
import { verifySelfie } from "@/lib/ml";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { decide } from "@/lib/verification";

export const maxDuration = 60;

const body = z.object({
  selfie: z.string().min(100, "Take a selfie first").max(2_800_000, "That selfie is too large"), // ~2 MB
  detected_city: z.string().trim().max(120).nullable(),
});

/** The selfie is only held in memory for this request. It is never stored. */
export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const { selfie, detected_city } = await readBody(req, body);
  const db = supabaseAdmin();
  const profile = must(await db.from("profiles").select("*").eq("id", userId).maybeSingle());
  // "questions" without the badge means they skipped the selfie and came back for it.
  if (!profile || !(profile.status === "onboarding" || (profile.status === "questions" && !profile.badge_photo_verified))) throw new ApiError(409, "You've already done this step");

  const [photos, city] = await Promise.all([
    db.from("photos").select("id, face_embedding").eq("user_id", userId).then(must),
    db.from("cities").select("name").eq("id", profile.city_id).single().then(must),
  ]);
  const usable = photos!.filter((p) => p.face_embedding);
  if (usable.length < MIN_PHOTOS) throw new ApiError(409, `Add at least ${MIN_PHOTOS} photos first`);

  const claimedAge = ageFromDob(profile.claimed_dob);
  const ml = await verifySelfie({
    selfie_b64: selfie,
    photos: usable.map((p) => ({ photo_id: p.id, embedding: JSON.parse(p.face_embedding!) })),
    claimed_age: claimedAge,
    claimed_gender: profile.gender,
    threshold: config.faceMatchThreshold,
  });
  if (ml.faces_count !== 1 || ml.est_age === null || ml.est_gender === null)
    throw new ApiError(
      422,
      ml.faces_count > 1
        ? "We saw more than one face. Make sure you're alone in the frame."
        : "We couldn't see your face. Try again in better light.",
    );

  const result = decide({
    similarities: ml.similarities,
    estAge: ml.est_age,
    estGender: ml.est_gender,
    claimedAge,
    claimedGender: profile.gender,
    detectedCity: detected_city,
    claimedCity: city!.name,
    threshold: config.faceMatchThreshold,
    ageTolerance: config.ageToleranceYears,
  });
  // A failed try doesn't undo the questions of someone who skipped this step.
  const status = result.status === "onboarding" ? profile.status : result.status;
  must(
    await db.from("verifications").insert({
      user_id: userId,
      similarities: ml.similarities,
      photos_matched: result.matched,
      face_threshold: config.faceMatchThreshold,
      est_age: ml.est_age,
      est_gender: ml.est_gender,
      claimed_age: claimedAge,
      age_delta: ml.est_age - claimedAge,
      city_claimed: city!.name,
      city_detected: detected_city,
      city_match: result.cityMatch,
      photo_badge: result.photoBadge,
      age_badge: result.ageBadge,
      under18_flag: result.under18,
      gender_mismatch_flag: result.genderMismatch,
      model_version: `${ml.model}+genderage`,
    }),
  );
  must(
    await db
      .from("profiles")
      .update({
        badge_photo_verified: result.photoBadge,
        badge_age_verified: result.ageBadge,
        city_verified: result.cityMatch === true,
        status,
      })
      .eq("id", userId)
      .eq("status", profile.status),
  );
  return Response.json({
    status,
    photo_badge: result.photoBadge,
    age_badge: result.ageBadge,
    photos_matched: result.matched,
    photos_total: usable.length,
    city_match: result.cityMatch,
    city_claimed: city!.name,
  });
});
