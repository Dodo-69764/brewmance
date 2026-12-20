import "server-only";
import { supabaseAdmin } from "../supabase/admin";
import { indexMap, type MapIndex, type MapRow } from "./signals.ts";
import { MAP_VERSION } from "./weights.ts";

let cached: { at: number; index: MapIndex; size: number } | null = null;
const TTL_MS = 10 * 60_000;

/** The signal map for MAP_VERSION, read once and kept for ten minutes. Sign-up only looks tags up; it never builds the map. */
export async function signalMap(): Promise<MapIndex> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.index;
  const db = supabaseAdmin();
  const rows: MapRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("signal_map").select("source, card_id, answer, tag, weight").eq("map_version", MAP_VERSION).range(from, from + 999);
    if (error) {
      // Without the map, signals come from the battery and phone game alone. Say so loudly.
      console.error("signal map unavailable:", error.message);
      return indexMap(rows);
    }
    rows.push(...data);
    if (data.length < 1000) break;
  }
  if (!rows.length) console.error(`signal map ${MAP_VERSION} is empty: run scripts/build_signal_map.mjs, then load_questions.mjs --apply`);
  cached = { at: Date.now(), index: indexMap(rows), size: rows.length };
  return cached.index;
}
