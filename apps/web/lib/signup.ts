import "server-only";
import { ApiError, must } from "./api";
import { supabaseAdmin } from "./supabase/admin";
import type { Database } from "./supabase/types";

/** Everything stays editable until the person joins the matching pool. */
export const isSignupOpen = (status: string) => status === "onboarding" || status === "questions";

export async function requireOpenSignup(userId: string, locked: string): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
  const profile = must(await supabaseAdmin().from("profiles").select("*").eq("id", userId).maybeSingle());
  if (!profile || !isSignupOpen(profile.status)) throw new ApiError(409, locked);
  return profile;
}

/** Columns to set when something the selfie check relied on changes, so the badges can't outlive the facts. */
export const UNVERIFIED = {
  status: "onboarding",
  badge_photo_verified: false,
  badge_age_verified: false,
  city_verified: false,
} as const;
