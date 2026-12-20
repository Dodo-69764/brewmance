import { timingSafeEqual } from "node:crypto";
import { route } from "@/lib/api";
import { purgeOldChats } from "@/lib/chat";
import { mlHealth } from "@/lib/ml";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 120; // the Space can take a minute or two to wake

/**
 * Run once a day by Vercel Cron (vercel.json). The free ML Space sleeps after 48 hours idle and the
 * free Supabase project pauses after 7 days idle; one small request to each keeps both awake.
 * It also deletes chats from matches that ended over 60 days ago (docs/16-chat-and-dates.md).
 * Vercel sends `Authorization: Bearer $CRON_SECRET`; anything else gets a 401.
 */
export const GET = route(async (request: Request) => {
  const secret = process.env.CRON_SECRET;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (!secret || sent.length !== want.length || !timingSafeEqual(sent, want)) return Response.json({ error: "Not allowed" }, { status: 401 });

  const t = Date.now();
  // Two tries: the first call may only start waking the Space.
  let ml = await mlHealth();
  if (!ml) {
    await new Promise((r) => setTimeout(r, 20_000));
    ml = await mlHealth();
  }
  const { error } = await supabaseAdmin().from("question_bank").select("id").limit(1);
  const purged = await purgeOldChats().catch((e) => { console.error("chat purge:", e instanceof Error ? e.message : e); return -1; });
  const result = { ml, database: !error, chats_deleted: purged, seconds: Math.round((Date.now() - t) / 1000) };
  if (!ml || error) console.error("keep-awake:", result, error?.message ?? "");
  return Response.json(result, { status: ml && !error ? 200 : 503 });
});
