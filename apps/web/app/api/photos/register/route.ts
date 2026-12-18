import { z } from "zod";
import { ApiError, must, readBody, requireUserId, route } from "@/lib/api";
import { MAX_PHOTOS } from "@/lib/basics";
import { embedFace } from "@/lib/ml";
import { signPhoto } from "@/lib/photos";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 60;

const FILE = "[0-9a-f-]{36}";
const body = z.object({ path_display: z.string().max(120), path_thumb: z.string().max(120) });

export const POST = route(async (req: Request) => {
  const userId = await requireUserId();
  const paths = await readBody(req, body);
  const [, id, ext] =
    paths.path_display.match(new RegExp(`^${userId}/(${FILE})_1080\\.(webp|jpg)$`)) ?? [];
  if (!id || paths.path_thumb !== `${userId}/${id}_320.${ext}`)
    throw new ApiError(400, "Invalid photo path");

  const db = supabaseAdmin();
  const existing = must(
    await db.from("photos").select("position, path_display").eq("user_id", userId),
  )!;
  // Never clean up files that already belong to a registered photo.
  if (existing.some((p) => p.path_display === paths.path_display))
    throw new ApiError(409, "That photo is already added");

  try {
    const profile = must(await db.from("profiles").select("status").eq("id", userId).maybeSingle());
    // Locked after verification, so nobody can swap in someone else's photo.
    if (profile?.status !== "onboarding") throw new ApiError(409, "Your photos are locked in");
    const position = [1, 2, 3, 4, 5, 6].find((n) => !existing.some((p) => p.position === n));
    if (!position) throw new ApiError(409, `You can add up to ${MAX_PHOTOS} photos`);

    const signed = await signPhoto(paths.path_display);
    const face = await embedFace(signed.signed_url);
    if (face.faces_count === 0)
      throw new ApiError(422, "We couldn't find a face. Use a clear photo of yourself.");
    if (face.faces_count > 1 || !face.embedding)
      throw new ApiError(422, "Use a photo with only you in it.");

    const photo = must(
      await db
        .from("photos")
        .insert({
          ...paths,
          ...signed,
          user_id: userId,
          position,
          face_found: true,
          faces_count: 1,
          face_embedding: JSON.stringify(face.embedding),
          face_model: face.model,
        })
        .select("id, position")
        .single(),
    )!;
    return Response.json({ id: photo.id, position: photo.position, url: signed.signed_url });
  } catch (e) {
    await db.storage.from("photos").remove([paths.path_display, paths.path_thumb]);
    throw e;
  }
});
