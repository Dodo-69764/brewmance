import "server-only";
import { ApiError, must } from "./api";
import { supabaseAdmin } from "./supabase/admin";
import type { Database } from "./supabase/types";

/** Sign-up stays open, and editable, until the questions are finished for the first time. */
export async function isSignupOpen(userId: string, status: string) {
  if (status === "onboarding") return true;
  if (status !== "questions") return false;
  const { count, error } = await supabaseAdmin()
    .from("personalities").select("user_id", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw new Error(`Database: ${error.message}`);
  return count === 0;
}

export async function requireOpenSignup(userId: string, locked: string): Promise<Database["public"]["Tables"]["profiles"]["Row"]> {
  const profile = must(await supabaseAdmin().from("profiles").select("*").eq("id", userId).maybeSingle());
  if (!profile || !(await isSignupOpen(userId, profile.status))) throw new ApiError(409, locked);
  return profile;
}

/** Columns to set when something the selfie check relied on changes, so the badges can't outlive the facts. */
export const UNVERIFIED = {
  status: "onboarding",
  badge_photo_verified: false,
  badge_age_verified: false,
  city_verified: false,
} as const;
