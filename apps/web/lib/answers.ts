import type { Database, Json } from "./supabase/types";

export type Question = Database["public"]["Tables"]["question_bank"]["Row"];
export type Option = { id: string; label: string; emoji?: string; art?: string };
export type Scene = { id: string; text: string; min_items: number };
export type Tab = { id: string; label: string; hint: string };
export type CleanAnswer = { id: string; version: number; prompt: string; value: Json; /** What the AI is told. */ labels: string[] };

export const MAX_TEXT = 500;
/** Tabs we never send to an AI model: a match reads what it writes, and it can give away someone's politics. */
const PRIVATE_TABS = ["political"];
export const DRAIN = ["Hardly at all", "Slowly", "Steadily", "Quickly", "Almost at once"];

const record = (v?: Json) => (v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Record<string, Json | undefined>;
const strings = (v?: Json) => (Array.isArray(v) ? v.filter((x) => typeof x === "string") : []);
const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);

export const briefcaseOf = (q: Question) => record(q.options) as unknown as { items: Option[]; scenes: Scene[] };
/** A plain list is an answer from before scenes existed. */
export const packedItems = (value?: Json) => strings(Array.isArray(value) ? value : record(value).items);
export const sceneChoice = (value: Json | undefined, scene: string) => {
  const choice = record(record(value).scenes)[scene];
  return typeof choice === "string" && packedItems(value).includes(choice) ? choice : null;
};
/** The more they pack, the more scenes they see. */
export const scenesFor = (q: Question, value?: Json) => briefcaseOf(q).scenes.filter((s) => s.min_items <= packedItems(value).length);
export const limits = (q: Question): [number, number] => (q.kind === "pick_one" ? [1, 1] : [q.min_picks ?? 1, q.max_picks ?? Infinity]);
export const textOf = (value: Json | undefined, key = "text") => {
  const text = record(value)[key];
  return typeof text === "string" ? text : "";
};
export const batteryOf = (value?: Json) => {
  const { capacity, drain } = record(value);
  return { capacity: typeof capacity === "number" ? capacity : 50, drain: typeof drain === "number" ? drain : null };
};

/** Browsers write answers directly, so check every one against its question. Null means missing or invalid. */
export function cleanAnswer(q: Question, value: Json | undefined): CleanAnswer | null {
  const base = { id: q.id, version: q.version, prompt: q.prompt };
  const pick = (options: Option[], chosen: string[]) => {
    const picked = options.filter((o) => chosen.includes(o.id)).sort(byId);
    const [min, max] = limits(q);
    return picked.length === chosen.length && picked.length >= min && picked.length <= max ? picked : null;
  };
  switch (q.kind) {
    case "free_text": {
      const text = textOf(value).trim();
      return text && text.length <= MAX_TEXT ? { ...base, value: text, labels: [text] } : null;
    }
    case "briefcase": {
      const items = pick(briefcaseOf(q).items, packedItems(value));
      if (!items) return null;
      const scenes = scenesFor(q, value).map((s) => ({ ...s, item: items.find((i) => i.id === sceneChoice(value, s.id)) }));
      if (scenes.some((s) => !s.item)) return null;
      return {
        ...base,
        value: { items: items.map((i) => i.id), scenes: scenes.map((s) => [s.id, s.item!.id]) },
        labels: [`Packed: ${items.map((i) => i.label).join(", ")}`, ...scenes.map((s) => `${s.text} → ${s.item!.label}`)],
      };
    }
    case "tabs": {
      const filled = (q.options as Tab[]).map((t) => ({ ...t, text: textOf(value, t.id).trim() })).filter((t) => t.text);
      if (filled.length < limits(q)[0] || filled.some((t) => t.text.length > MAX_TEXT)) return null;
      return { ...base, value: filled.map((t) => [t.id, t.text]), labels: filled.filter((t) => !PRIVATE_TABS.includes(t.id)).map((t) => `${t.hint}: ${t.text}`) };
    }
    case "battery": {
      const { capacity, drain } = batteryOf(value);
      if (!drain || !DRAIN[drain - 1] || !Number.isInteger(capacity) || capacity < 0 || capacity > 100) return null;
      return {
        ...base,
        value: [capacity, drain],
        labels: [`Battery size: ${capacity} out of 100`, `Drains around people: ${DRAIN[drain - 1].toLowerCase()} (${drain} out of 5, 5 is fastest)`],
      };
    }
    default: {
      if (!Array.isArray(value)) return null;
      const picked = pick((q.options ?? []) as Option[], strings(value));
      return picked && picked.length === value.length ? { ...base, value: picked.map((o) => o.id), labels: picked.map((o) => o.label) } : null;
    }
  }
}
