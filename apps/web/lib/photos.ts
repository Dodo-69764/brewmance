import "server-only";
import { must } from "./api";
import { supabaseAdmin } from "./supabase/admin";

const DAY = 86_400;

export async function signPhoto(path: string) {
  const signed = must(await supabaseAdmin().storage.from("photos").createSignedUrl(path, 7 * DAY));
  return {
    signed_url: signed!.signedUrl,
    signed_url_expires_at: new Date(Date.now() + 7 * DAY * 1000).toISOString(),
  };
}

/** A user's photos with stable URLs, re-signed only when under a day is left (docs/08). */
export async function listPhotos(userId: string) {
  const db = supabaseAdmin();
  const rows = must(
    await db
      .from("photos")
      .select("id, position, path_display, signed_url, signed_url_expires_at")
      .eq("user_id", userId)
      .order("position"),
  );
  return Promise.all(
    rows!.map(async (p) => {
      let url = p.signed_url;
      if (!url || Date.parse(p.signed_url_expires_at ?? "") - Date.now() < DAY * 1000) {
        const fresh = await signPhoto(p.path_display);
        must(await db.from("photos").update(fresh).eq("id", p.id));
        url = fresh.signed_url;
      }
      return { id: p.id, position: p.position, url };
    }),
  );
}
