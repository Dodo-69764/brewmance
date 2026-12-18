import type { Enums } from "./supabase/types";

export const MIN_MATCHED_PHOTOS = 2;

type Input = {
  similarities: Record<string, number>;
  estAge: number;
  estGender: Enums["gender_t"];
  claimedAge: number;
  claimedGender: Enums["gender_t"];
  detectedCity: string | null;
  claimedCity: string;
  threshold: number;
  ageTolerance: number;
};

/** Reduce a place name to one of our city names where we can. */
export function normaliseCity(name: string) {
  const n = name.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  return ["karachi", "lahore", "islamabad", "rawalpindi"].find((c) => n.includes(c)) ?? n;
}

/** The badge rules from docs/05-verification.md. */
export function decide(i: Input) {
  const matched = Object.values(i.similarities).filter((s) => s >= i.threshold).length;
  const under18 = i.estAge < 18;
  const photoBadge = matched >= MIN_MATCHED_PHOTOS;
  const status: Enums["user_status_t"] = under18
    ? "blocked_age"
    : photoBadge
      ? "questions"
      : "onboarding";
  return {
    matched,
    under18,
    photoBadge,
    ageBadge: !under18 && Math.abs(i.estAge - i.claimedAge) <= i.ageTolerance,
    genderMismatch: i.estGender !== i.claimedGender,
    cityMatch: i.detectedCity ? normaliseCity(i.detectedCity) === normaliseCity(i.claimedCity) : null,
    status,
  };
}
