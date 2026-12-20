import { z } from "zod";
import { ApiError, must, requireUserId, route } from "@/lib/api";
import { requireOpenSignup, UNVERIFIED } from "@/lib/signup";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const DELETE = route(async (_req: Request, ctx: RouteContext<"/api/photos/[id]">) => {
  const userId = await requireUserId();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw new ApiError(404, "Photo not found");
  const db = supabaseAdmin();
  const profile = await requireOpenSignup(userId, "Your photos are locked in");
  const own = must(await db.from("photos").select("id").eq("id", id.data).eq("user_id", userId).maybeSingle());
  if (!own) throw new ApiError(404, "Photo not found");
  // The selfie was matched against these photos, so it has to be taken again.
  if (profile.status === "questions") must(await db.from("profiles").update(UNVERIFIED).eq("id", userId));
  const photo = must(
    await db
      .from("photos")
      .delete()
      .eq("id", id.data)
      .eq("user_id", userId)
      .select("path_display, path_thumb")
      .maybeSingle(),
  );
  if (!photo) throw new ApiError(404, "Photo not found");
  await db.storage.from("photos").remove([photo.path_display, photo.path_thumb]);
  return Response.json({ ok: true });
});
