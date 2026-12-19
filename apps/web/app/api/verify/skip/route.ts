import { ApiError, must, requireUserId, route } from "@/lib/api";
import { MIN_PHOTOS } from "@/lib/basics";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Moves on to the questions without a selfie. No badges, and matching still needs the photo badge. */
export const POST = route(async () => {
  const userId = await requireUserId();
  const db = supabaseAdmin();
  const { count, error } = await db.from("photos").select("id", { count: "exact", head: true }).eq("user_id", userId);
  if (error) throw error;
  if ((count ?? 0) < MIN_PHOTOS) throw new ApiError(409, `Add at least ${MIN_PHOTOS} photos first`);
  const moved = must(await db.from("profiles").update({ status: "questions" }).eq("id", userId).eq("status", "onboarding").select("id"));
  if (!moved?.length) throw new ApiError(409, "You've already done this step");
  return Response.json({ skipped: true });
});
