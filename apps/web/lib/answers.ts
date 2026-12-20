import type { Database, Json } from "./supabase/types";

export type Question = Database["public"]["Tables"]["question_bank"]["Row"];
export type Item = { id: string; label: string };
export type Option = Item & { emoji?: string; art?: string };
export type Scene = { id: string; text: string };
export type Tab = { id: string; label: string; hint: string; asks: string[] };
export type Reply = { id: string; label: string; point: string };
/** A notification in the phone game. `points` says which side of a scale each action adds to. */
export type Note = { id: string; axis: string; from: string; text: string; points: { open: string; snooze: string; dismiss: string }; replies?: Reply[] };
/** A stop on the coffee plant's way from bean to harvest. */
export type Stage = Item & { hint: string };
/** One thing a partner could do. `tags` are for the matching algorithm. */
export type Jar = Item & { kind: string; tags: string[] };
export type Flag = "red" | "green";
/** A red-or-green card. Every card in a trait gives the AI the same kind of signal (supabase/questions/flags.txt). */
export type FlagCard = Item & { trait: string };
/** What question_bank holds for each kind: far more than one person sees (docs/14). */
type Pools = { briefcase: { asks: string[]; items: Item[]; scenes: Scene[] }; pick_one: { asks: string[]; choices: Option[] }; tabs: Tab[] };
/** What they did with a notification: "open", "snooze", "dismiss" or a reply's id. */
export type Action = { did: string; quick: boolean };
export type CleanAnswer = { id: string; version: number; prompt: string; value: Json; /** What the AI is told. */ labels: string[] };

export const MAX_TEXT = 500;
/** Each topic tab. Short on purpose: it's retold to their match, not read out. */
export const MAX_TOPIC = 280;
/** How many things are offered for the briefcase, and the most scenes anyone plays. */
export const SHOWN_ITEMS = 20;
export const SCENES = 4;
export const COINS = 100;
export const PER_DROP = 10;
export const DRAIN = ["Hardly at all", "Slowly", "Steadily", "Quickly", "Almost at once"];
/** How long they need to recharge, saved in hours so matching can compare it. */
export const RECHARGE = [[3, "Watching a movie"], [8, "A good night's sleep"], [48, "A short drive or small trip"], [168, "A proper getaway"]] as const;
export const hoursWords = (h: number) => (h < 24 ? `about ${h} hours` : h < 168 ? `about ${h / 24} days` : "about a week");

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

export const valueIn = record;
export function optionsOf<K extends keyof Pools>(q: Question, kind: K): Pools[K] {
  if (q.kind !== kind) throw new Error(`${q.id} isn't a ${kind} question`);
  return q.options as unknown as Pools[K];
}
export const briefcaseOf = (q: Question) => optionsOf(q, "briefcase");
export const dealOf = (value?: Json) => strings(record(value).deal);
export const withDeal = (value: Json, deal: string[]): Json => ({ ...record(value), deal });

/** The question as this person sees it: only the cards they were dealt, in that order. Safe to apply twice. */
export function narrow(q: Question, deal: string[]): Question {
  const hand = [...new Set(deal)];
  const mine = <T extends { id: string }>(list: T[]) => hand.flatMap((id) => list.find((x) => x.id === id) ?? []);
  const ask = (asks: string[]) => hand.filter((x) => asks.includes(x)).slice(0, 1);
  const as = (options: unknown, prompt = q.prompt): Question => ({ ...q, prompt, options: options as Json });
  switch (q.kind) {
    case "briefcase": {
      const { asks, items, scenes } = briefcaseOf(q);
      return as({ asks: ask(asks), items: mine(items), scenes: mine(scenes) }, ask(asks)[0]);
    }
    case "pick_one": {
      const { asks, choices } = optionsOf(q, "pick_one");
      return as({ asks: ask(asks), choices }, ask(asks)[0]);
    }
    case "tabs":
      return as(optionsOf(q, "tabs").map((t) => ({ ...t, asks: ask(t.asks), hint: ask(t.asks)[0] ?? t.hint })));
    case "flags":
    case "phone":
    case "coins":
      return as(mine(q.options as Item[]));
    default:
      return q;
  }
}

/** A full hand from today's pool. Cards that were edited or removed since make it invalid, and the person gets a new one. */
export function validHand(q: Question, deal: string[]): boolean {
  const mine = narrow(q, deal);
  switch (q.kind) {
    case "briefcase": {
      const { asks, items, scenes } = briefcaseOf(mine);
      return asks.length === 1 && items.length === SHOWN_ITEMS && scenes.length === SCENES;
    }
    case "pick_one":
      return optionsOf(mine, "pick_one").asks.length === 1;
    case "tabs":
      return optionsOf(mine, "tabs").every((t) => t.asks.length === 1);
    case "flags": {
      // One card from each of six different traits.
      const cards = mine.options as FlagCard[];
      return cards.length === q.max_picks && new Set(cards.map((c) => c.trait)).size === cards.length;
    }
    case "coins": {
      const jars = mine.options as Jar[];
      return jars.length === q.max_picks && new Set(jars.map((j) => j.kind)).size === jars.length;
    }
    case "phone": {
      // The same number for each pair of letters, so nobody can send a lopsided phone.
      const notes = mine.options as Note[];
      return notes.length === q.max_picks && SCALES.every(([axis]) => notes.filter((n) => n.axis === axis).length === notes.length / SCALES.length);
    }
    default:
      return true;
  }
}

export const pickedOf = (value?: Json) => strings(record(value).picked);
export const packedItems = (value?: Json) => strings(record(value).items);
export const sceneChoice = (value: Json | undefined, scene: string) => {
  const choice = record(record(value).scenes)[scene];
  return typeof choice === "string" && packedItems(value).includes(choice) ? choice : null;
};
/** The more they pack, the more scenes they see: 2 with five things, 4 with nine. */
export const scenesFor = (q: Question, value?: Json) => briefcaseOf(q).scenes.slice(0, Math.max(0, Math.floor((packedItems(value).length - 1) / 2)));
export const limits = (q: Question): [number, number] => (q.kind === "pick_one" ? [1, 1] : [q.min_picks ?? 1, q.max_picks ?? Infinity]);
export const textOf = (value: Json | undefined, key = "text") => {
  const text = record(value)[key];
  return typeof text === "string" ? text : "";
};
export const batteryOf = (value?: Json) => {
  const { capacity, drain, recharge_hours } = record(value);
  const num = (n?: Json) => (typeof n === "number" ? n : null);
  return { capacity: num(capacity), drain: num(drain), recharge_hours: num(recharge_hours) };
};

/** `growth` runs from 0 (a bean) to 100 (full harvest). Null until they've touched it. Old answers may hold `brewing`, which is ignored. */
export const plantOf = (value?: Json) => {
  const { growth } = record(value);
  return { growth: typeof growth === "number" ? growth : null };
};
export const stageAt = <T>(stages: T[], growth: number) => stages[Math.round((growth / 100) * (stages.length - 1))];

/** Coins in each jar this person was given. */
export const coinsOf = (q: Question, value?: Json) => {
  const saved = record(record(value).coins);
  return Object.fromEntries((q.options as Jar[]).map(({ id }) => [id, typeof saved[id] === "number" ? (saved[id] as number) : 0]));
};
/** How many coins went to each tag, out of 100. Empty jars count too: a 0 says as much as a 50. */
export function loveTags(full: Question, value?: Json): Record<string, number> {
  const q = narrow(full, dealOf(value));
  const coins = coinsOf(q, value);
  return Object.fromEntries((q.options as Jar[]).flatMap((j) => j.tags.map((tag) => [tag, coins[j.id]])).sort());
}

/** Where each packed thing lies in the case, in percent. Only for drawing it again, so the server ignores it. */
export const spotsOf = (value?: Json) =>
  Object.fromEntries(Object.entries(record(record(value).spots)).flatMap(([id, at]) => (Array.isArray(at) && typeof at[0] === "number" && typeof at[1] === "number" ? [[id, [at[0], at[1]] as [number, number]]] : [])));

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
const DID: Record<string, string> = { open: "opened it", snooze: "snoozed it", dismiss: "dismissed it" };

/** Browsers write answers directly, so check every one against its question. Null means missing or invalid. */
export function cleanAnswer(full: Question, value: Json | undefined): CleanAnswer | null {
  if (!validHand(full, dealOf(value))) return null;
  const q = narrow(full, dealOf(value));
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
        value: { asked: q.prompt, items: items.map((i) => i.id), scenes: scenes.map((s) => [s.id, s.item!.id]) },
        labels: [`Packed: ${items.map((i) => i.label).join(", ")}`, ...scenes.map((s) => `${s.text} → ${s.item!.label}`)],
      };
    }
    case "tabs": {
      const filled = (q.options as Tab[]).map((t) => ({ ...t, text: textOf(value, t.id).trim() })).filter((t) => t.text);
      if (filled.length < limits(q)[0] || filled.some((t) => t.text.length > MAX_TOPIC)) return null;
      // No labels: the topics aren't part of the vibe profile or matching. They're retold for the match instead (lib/intro.ts).
      return { ...base, value: filled.map((t) => [t.id, t.hint, t.text]), labels: [] };
    }
    case "battery": {
      const { capacity, drain, recharge_hours } = batteryOf(value);
      const recharge = RECHARGE.find(([h]) => h === recharge_hours);
      if (capacity === null || !drain || !DRAIN[drain - 1] || !recharge || !Number.isInteger(capacity) || capacity < 0 || capacity > 100) return null;
      return {
        ...base,
        value: [capacity, drain, recharge[0]],
        labels: [
          `Battery size: ${capacity} out of 100`,
          `Drains around people: ${DRAIN[drain - 1].toLowerCase()} (${drain} out of 5, 5 is fastest)`,
          `Recharges with: ${recharge[1].toLowerCase()} (${hoursWords(recharge[0])})`,
        ],
      };
    }
    case "flags": {
      const cards = q.options as FlagCard[];
      const flags = flagsOf(q, value);
      if (cards.some((c) => !flags[c.id])) return null;
      return { ...base, value: cards.map((c) => [c.id, flags[c.id]]), labels: cards.map((c) => `${c.label} (tests: ${c.trait.replaceAll("_", " ")}): ${flags[c.id]} flag`) };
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
    case "plant": {
      const { growth } = plantOf(value);
      if (growth === null || !Number.isInteger(growth) || growth < 0 || growth > 100) return null;
      // Only the stage is kept and shown to the AI, never the exact number, so nudging the slider within a stage changes nothing.
      const stage = stageAt(q.options as Stage[], growth);
      return { ...base, value: stage.id, labels: [`Longest relationship, drawn as a coffee plant: ${stage.label.toLowerCase()}`] };
    }
    case "coins": {
      const jars = q.options as Jar[];
      const coins = coinsOf(q, value);
      const amounts = Object.values(coins);
      if (amounts.some((n) => n < 0 || n % PER_DROP) || amounts.reduce((a, b) => a + b, 0) !== COINS) return null;
      return { ...base, value: jars.map((j) => [j.id, coins[j.id]]), labels: jars.map((j) => `${j.label}: ${coins[j.id]} of ${COINS} coins`) };
    }
    default: {
      const chosen = pickedOf(value);
      const picked = pick(q.kind === "pick_one" ? optionsOf(q, "pick_one").choices : ((q.options ?? []) as Option[]), chosen);
      return picked && { ...base, value: [q.prompt, ...picked.map((o) => o.id)], labels: picked.map((o) => o.label) };
    }
  }
}
