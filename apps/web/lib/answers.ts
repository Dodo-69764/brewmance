import type { Database, Json } from "./supabase/types";

type Question = Database["public"]["Tables"]["question_bank"]["Row"];
export type CleanAnswer = { id: string; version: number; prompt: string; value: string | string[]; labels: string[] };

export const MAX_TEXT = 500;

/** Browsers write answers directly, so check every one against its question. Null means missing or invalid. */
export function cleanAnswer(q: Question, value: Json | undefined): CleanAnswer | null {
  const base = { id: q.id, version: q.version, prompt: q.prompt };
  if (q.kind === "free_text") {
    const raw = value && typeof value === "object" && !Array.isArray(value) ? value.text : null;
    const text = typeof raw === "string" ? raw.trim() : "";
    return text && text.length <= MAX_TEXT ? { ...base, value: text, labels: [text] } : null;
  }
  if (!Array.isArray(value)) return null;
  const options = (q.options ?? []) as { id: string; label: string }[];
  const picked = options.filter((o) => value.includes(o.id)).sort((a, b) => (a.id < b.id ? -1 : 1));
  const [min, max] = q.kind === "pick_one" ? [1, 1] : [q.min_picks ?? 1, q.max_picks ?? Infinity];
  if (picked.length !== value.length || picked.length < min || picked.length > max) return null;
  return { ...base, value: picked.map((o) => o.id), labels: picked.map((o) => o.label) };
}
