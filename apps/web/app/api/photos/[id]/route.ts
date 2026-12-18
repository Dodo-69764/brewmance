import { z } from "zod";
import { ApiError, must, requireUserId, route } from "@/lib/api";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const DELETE = route(async (_req: Request, ctx: RouteContext<"/api/photos/[id]">) => {
  const userId = await requireUserId();
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) throw new ApiError(404, "Photo not found");
  const db = supabaseAdmin();
  const profile = must(await db.from("profiles").select("status").eq("id", userId).maybeSingle());
  if (profile?.status !== "onboarding") throw new ApiError(409, "Your photos are locked in");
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
