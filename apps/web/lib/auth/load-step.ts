import "server-only";
import { must } from "../api";
import { supabaseAdmin } from "../supabase/admin";
import { nextStep } from "./next-step";

export async function loadStep(userId: string) {
  const db = supabaseAdmin();
  const [profile, photos] = await Promise.all([
    db.from("profiles").select("status").eq("id", userId).maybeSingle().then(must),
    db.from("photos").select("id").eq("user_id", userId).then(must),
  ]);
  return nextStep(profile, photos!.length);
}
