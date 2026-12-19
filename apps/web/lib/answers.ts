import type { Database, Json } from "./supabase/types";

export type Question = Database["public"]["Tables"]["question_bank"]["Row"];
export type Option = { id: string; label: string; emoji?: string; art?: string };
export type Scene = { id: string; text: string; min_items: number };
export type Tab = { id: string; label: string; hint: string };
export type Reply = { id: string; label: string; point: string };
/** A notification in the phone game. `points` says which side of a scale each action adds to. */
export type Note = { id: string; from: string; text: string; points: { open: string; snooze: string; dismiss: string }; replies?: Reply[] };
export type Flag = "red" | "green";
/** What they did with a notification: "open", "snooze", "dismiss" or a reply's id. */
export type Action = { did: string; quick: boolean };
export type CleanAnswer = { id: string; version: number; prompt: string; value: Json; /** What the AI is told. */ labels: string[] };

export const MAX_TEXT = 500;
/** Tabs we never send to an AI model: a match reads what it writes, and it can give away someone's politics. */
const PRIVATE_TABS = ["political"];
export const DRAIN = ["Hardly at all", "Slowly", "Steadily", "Quickly", "Almost at once"];

/** The two sides of each scale in the phone game. */
export const SCALES = [
  ["E", "Extrovert", "I", "Introvert"],
  ["S", "Here and now", "N", "Big picture"],
  ["T", "Head", "F", "Heart"],
  ["J", "Planned", "P", "Spontaneous"],
] as const;
const TYPE = /^[EI][SN][TF][JP]$/;
export const typeWords = (type: string) => SCALES.map(([a, aWord, , bWord], i) => (type[i] === a ? aWord : bWord));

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

/** The cards they've sorted so far. */
export const flagsOf = (q: Question, value?: Json) => {
  const saved = record(value);
  return Object.fromEntries((q.options as Option[]).flatMap(({ id }) => (saved[id] === "red" || saved[id] === "green" ? [[id, saved[id]]] : []))) as Record<string, Flag>;
};

const pointFor = (note: Note, did: string) =>
  note.replies?.find((r) => r.id === did)?.point ?? (did === "open" || did === "snooze" || did === "dismiss" ? note.points[did] : undefined);
export const phoneOf = (q: Question, value?: Json) => {
  const saved = record(record(value).actions);
  const actions: Record<string, Action> = {};
  for (const note of q.options as Note[]) {
    const { did, quick } = record(saved[note.id]);
    if (typeof did === "string" && pointFor(note, did)) actions[note.id] = { did, quick: quick === true };
  }
  const type = record(value).type;
  return { actions, type: typeof type === "string" && TYPE.test(type) ? type : null };
};
/** Adds up the phone game: 2 points for each action, 3 for a quick one. If a scale ties, the later action decides. */
export function guessType(q: Question, actions: Record<string, Action>) {
  return SCALES.map(([a, , b]) => {
    let total = 0;
    let latest: string = a;
    for (const note of q.options as Note[]) {
      const action = actions[note.id];
      const side = action && pointFor(note, action.did);
      if (side !== a && side !== b) continue;
      total += (side === a ? 1 : -1) * (action.quick ? 3 : 2);
      latest = side;
    }
    return total ? (total > 0 ? a : b) : latest;
  }).join("");
}
const DID: Record<string, string> = { open: "opened it", snooze: "snoozed it", dismiss: "swiped it away" };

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
    case "flags": {
      const cards = q.options as Option[];
      const flags = flagsOf(q, value);
      if (cards.some((c) => !flags[c.id])) return null;
      return { ...base, value: cards.map((c) => [c.id, flags[c.id]]), labels: cards.map((c) => `${c.label}: ${flags[c.id]} flag`) };
    }
    case "phone": {
      const notes = q.options as Note[];
      const { actions, type } = phoneOf(q, value);
      if (!type || notes.some((n) => !actions[n.id])) return null;
      const guess = guessType(q, actions);
      return {
        ...base,
        value: { type, guess, actions: notes.map((n) => [n.id, actions[n.id].did, actions[n.id].quick]) },
        labels: [
          ...notes.map((n) => {
            const { did, quick } = actions[n.id];
            const reply = n.replies?.find((r) => r.id === did);
            return `${n.from}, "${n.text}": ${reply ? `replied "${reply.label}"` : DID[did]}${quick ? ", quickly" : ""}`;
          }),
          `The game's guess: ${guess} (${typeWords(guess).join(", ")})`,
          `What they say they are: ${type} (${typeWords(type).join(", ")})`,
        ],
      };
    }
    default: {
      if (!Array.isArray(value)) return null;
      const picked = pick((q.options ?? []) as Option[], strings(value));
      return picked && picked.length === value.length ? { ...base, value: picked.map((o) => o.id), labels: picked.map((o) => o.label) } : null;
    }
  }
}
