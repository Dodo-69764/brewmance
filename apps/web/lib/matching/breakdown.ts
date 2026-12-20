// The breakdown (docs/06-matching.md): everything the reveal and the judges' brain view draw,
// saved once per match in match_breakdowns, so neither ever calls the AI or recomputes anything.
// Never religion, the political tab, topic text, the plant stage or any raw number from the plant.
import type { PairScore } from "./score.ts";
import type { Drop, Signals, TagSignal } from "./signals.ts";
import { topTags } from "./signals.ts";
import { labelOf } from "./tags.ts";
import { ALGO_VERSION, FIT, MAP_VERSION, SCORE } from "./weights.ts";

/** A card's public wording, e.g. "Packed: Camera". Null for anything private. */
export type CardLabel = (source: string, card: string, answer: string) => string | null;

export type CardBreakdown = { game: string; card: string; answer: string; label: string; tags: { tag: string; weight: number }[] };
export type PersonBreakdown = {
  /** Server use only (to tell the two sides apart). Never shown. */
  id: string;
  name: string;
  cards: CardBreakdown[];
  /** Pooled tags (before the AI) and how they were built. */
  merged: { tag: string; label: string; s: number; against: number; games: string[]; conf: number }[];
  adjustments: { tag: string; label: string; change: number; reason: string }[];
  /** Their strongest traits after refinement, warm labels. */
  traits: { tag: string; label: string; s: number }[];
  rhythm: Signals["rhythm"];
};
export type Breakdown = {
  algo_version: string;
  map_version: string;
  /** [the person who ran the match, their match] */
  people: [PersonBreakdown, PersonBreakdown];
  rhythm: Pick<PairScore["rhythm"], "score" | "weeks" | "outcomes" | "counts">;
  fit: { mine: PairScore["mine"]; theirs: PairScore["theirs"] };
  score: { mine: number; theirs: number; final: number; kept: "mine" | "theirs"; weights: { score: typeof SCORE; fit: typeof FIT }; min: number };
  shortlist: { ticket: string; name: string | null; score: number; rhythm: number; fit_mine: number; fit_theirs: number; picked: boolean }[];
  pick: { by: string; reasons: string[]; runner_up: string | null };
  timings: Record<string, number>;
};

const GAME_NAMES: Record<string, string> = {
  briefcase: "Briefcase", scenes: "Trip scenes", phone: "Phone at 9pm", phone_scores: "Phone at 9pm", battery: "Social battery",
  second_date: "Second date", plant: "Coffee plant", flags: "Red or green flag", jars: "Love coins", ai: "AI",
};
export const gameName = (g: string) => GAME_NAMES[g] ?? g;

function cards(drops: Drop[], label: CardLabel): CardBreakdown[] {
  const byCard = new Map<string, CardBreakdown>();
  for (const d of drops) {
    const k = `${d.game}|${d.card}|${d.answer}`;
    const text = d.source === "plant" ? "The coffee plant" : d.source === "battery" ? "Social battery" : d.source === "phone_scores" ? (d.card === "EI" ? "Phone at 9pm: going out or staying in" : "Phone at 9pm: planned or spontaneous") : label(d.source, d.card, d.answer);
    if (text === null) continue;
    const c = byCard.get(k) ?? { game: d.game, card: d.card, answer: d.source === "plant" ? "" : d.answer, label: text, tags: [] };
    c.tags.push({ tag: d.tag, weight: d.weight });
    byCard.set(k, c);
  }
  return [...byCard.values()];
}

const merged = (tags: Record<string, TagSignal>) =>
  Object.entries(tags).sort(([, a], [, b]) => b.s - a.s).map(([tag, t]) => ({ tag, label: labelOf(tag), ...t }));

export function personBreakdown(id: string, name: string, s: Signals, label: CardLabel): PersonBreakdown {
  return {
    id,
    name,
    cards: cards(s.drops, label),
    merged: merged(s.pooled),
    adjustments: s.adjustments.map((a) => ({ ...a, label: labelOf(a.tag) })),
    traits: topTags(s.tags, 8).map((t) => ({ tag: t, label: labelOf(t), s: s.tags[t].s })),
    rhythm: s.rhythm,
  };
}

export function buildBreakdown(args: {
  me: { id: string; name: string; signals: Signals };
  them: { id: string; name: string; signals: Signals };
  pair: PairScore;
  shortlist: { id: string; name: string | null; pair: PairScore }[];
  pick: { pick: string; by: string; reasons: string[]; runner_up: string | null };
  min: number;
  timings: Record<string, number>;
  label: CardLabel;
}): Breakdown {
  const { me, them, pair } = args;
  const ticket = (i: number) => "ABCDEFGH"[i];
  const runner = args.shortlist.findIndex((c) => c.id === args.pick.runner_up);
  return {
    algo_version: ALGO_VERSION,
    map_version: MAP_VERSION,
    people: [personBreakdown(me.id, me.name, me.signals, args.label), personBreakdown(them.id, them.name, them.signals, args.label)],
    rhythm: { score: pair.rhythm.score, weeks: pair.rhythm.weeks, outcomes: pair.rhythm.outcomes, counts: pair.rhythm.counts },
    fit: { mine: pair.mine, theirs: pair.theirs },
    score: { mine: pair.mine.score, theirs: pair.theirs.score, final: pair.score, kept: pair.kept, weights: { score: SCORE, fit: FIT }, min: args.min },
    shortlist: args.shortlist.map((c, i) => ({
      ticket: ticket(i), name: c.name, score: c.pair.score, rhythm: c.pair.rhythm.score, fit_mine: c.pair.mine.fit.fit, fit_theirs: c.pair.theirs.fit.fit, picked: c.id === args.pick.pick,
    })),
    pick: { by: args.pick.by, reasons: args.pick.reasons, runner_up: runner >= 0 ? ticket(runner) : null },
    timings: args.timings,
  };
}
