import { dealOf, type FlagCard, type Jar, type Note, optionsOf, type Question, SCALES, SCENES, SHOWN_ITEMS, validHand, withDeal } from "./answers";
import { storage } from "./cache";
import type { Json } from "./supabase/types";

const SEEN_KEY = "brewmance-seen";
type Seen = Record<string, string[]>;

/** What this browser has already shown. It outlives signing out, so a second account gets different cards too. */
const readSeen = (): Seen => {
  try {
    const seen = JSON.parse(storage.getItem(SEEN_KEY) ?? "{}");
    return seen && typeof seen === "object" ? seen : {};
  } catch {
    return {};
  }
};

export function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Takes `n` random cards this browser hasn't shown. Starts again only once the whole pile has been used. */
export function draw(pile: string, ids: string[], n: number): string[] {
  const all = readSeen();
  let seen = (Array.isArray(all[pile]) ? all[pile] : []).filter((id) => ids.includes(id));
  let left = shuffle(ids.filter((id) => !seen.includes(id)));
  if (left.length < n) {
    left = [...left, ...shuffle(seen)];
    seen = [];
  }
  const got = left.slice(0, n);
  storage.setItem(SEEN_KEY, JSON.stringify({ ...all, [pile]: [...seen, ...got] }));
  return got;
}

/** A fresh hand for one question. Saved with the answer, so a reload shows the same cards and the server can check them. */
export function deal(q: Question): string[] {
  const ids = (list: { id: string }[]) => list.map((x) => x.id);
  switch (q.kind) {
    case "briefcase": {
      const { asks, items, scenes } = optionsOf(q, "briefcase");
      return [...draw("trips", asks, 1), ...shuffle(ids(items)).slice(0, SHOWN_ITEMS), ...draw("scenes", ids(scenes), SCENES)];
    }
    case "tabs":
      return optionsOf(q, "tabs").flatMap((t) => draw(t.id, t.asks, 1));
    case "pick_one":
      return draw("dates", optionsOf(q, "pick_one").asks, 1);
    case "flags":
    {
      // Six different traits, then one card from each, so friends see different cards that ask the same things.
      const cards = q.options as FlagCard[];
      const traits = draw("flag-traits", [...new Set(cards.map((c) => c.trait))], q.max_picks ?? 6);
      return traits.flatMap((t) => draw(`flag-${t}`, ids(cards.filter((c) => c.trait === t)), 1));
    }
    case "coins": {
      const jars = q.options as Jar[];
      return shuffle([...new Set(jars.map((j) => j.kind))].flatMap((kind) => draw(`jar-${kind}`, ids(jars.filter((j) => j.kind === kind)), 1)));
    }
    case "phone":
      return shuffle(SCALES.flatMap(([axis]) => draw(`phone-${axis}`, ids((q.options as Note[]).filter((n) => n.axis === axis)), (q.max_picks ?? 8) / SCALES.length)));
    default:
      return [];
  }
}

/** Swaps the question on one tab and keeps the others. */
export function dealTab(q: Question, hand: string[], tab: string): string[] {
  const asks = optionsOf(q, "tabs").find((t) => t.id === tab)!.asks;
  return [...hand.filter((x) => !asks.includes(x)), ...draw(tab, asks, 1)];
}

/** Keeps a saved answer with the cards it was given for. Anything else starts with a new hand. */
export const keepOrDeal = (q: Question, saved?: Json): Json => (dealOf(saved).length && validHand(q, dealOf(saved)) ? saved! : withDeal({}, deal(q)));
