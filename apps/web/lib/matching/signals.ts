// Turns someone's answers into signals (docs/06-matching.md, "Signals"). Plain code, no AI:
// every answer drops the tags the signal map gives it, then they're pooled.
//  - Different games strengthen each other (noisy-OR): three games agreeing make a strong signal.
//  - Several answers from the same game count with diminishing returns, so one game can't dominate.
//  - Answers pointing opposite ways partly cancel.
//  - Nothing is thrown away: a weak tag is kept, it just counts for less.
// The AI refines the pooled tags afterwards (refineSignals), in the same call as the vibe profile.
import type { Jar, Note, Question } from "../answers.ts";
import { batteryLean } from "../social.ts";
import { LOVE_KINDS, isTag, type LoveKind } from "./tags.ts";
import {
  CANCEL, CONFIDENCE, DATE_ENERGY, GAME_WEIGHT, MAP_VERSION, PLANT_MAX, REFINE_COUNT, REFINE_MAX, REGULARITY, SAME_GAME_DECAY, SOCIAL_DESIRE,
} from "./weights.ts";

export type MapRow = { source: string; card_id: string; answer: string; tag: string; weight: number; reason?: string };
/** One tag dropped by one answer. `card` is a card id, never its text, so private answers stay out of breakdowns. */
export type Drop = { game: string; source: string; card: string; answer: string; tag: string; weight: number };
/** A pooled tag. s and against run 0-100. games: which games backed it. conf: 0-1, from how many agreed. */
export type TagSignal = { s: number; against: number; games: string[]; conf: number };
export type Adjustment = { tag: string; change: number; reason: string };
export type Phone = { EI: number; SN: number; TF: number; JP: number; type: string; guess: string; override: boolean };
export type Rhythm = { capacity: number; drain: number; recharge_hours: number; social_desire: number; regularity: number };
export type Signals = {
  map_version: string;
  /** Their character, after the AI's refinement. */
  tags: Record<string, TagSignal>;
  /** The same before refinement, for the breakdown. */
  pooled: Record<string, TagSignal>;
  adjustments: Adjustment[];
  /** What they value in a partner (red and green flags, love jars), from -1 to 1. */
  wants: Record<string, number>;
  /** Share of their love coins in each kind, 0-1: what they'd like to receive. */
  love: Record<LoveKind, number>;
  phone: Phone | null;
  rhythm: Rhythm;
  date: { pick: string | null; energy: number | null };
  plant: string | null;
  drops: Drop[];
};

/** Clean answer values (lib/answers.ts cleanAnswer), keyed by question kind. */
export type AnswerSet = Partial<Record<string, unknown>>;
type Questions = Partial<Record<string, Question>>;

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const round = (n: number, places = 3) => Math.round(n * 10 ** places) / 10 ** places;
const keyOf = (source: string, card: string, answer: string) => `${source}|${card}|${answer}`;

/** Indexes the signal map for lookups. */
export function indexMap(rows: MapRow[]) {
  const index = new Map<string, MapRow[]>();
  for (const r of rows) {
    const k = keyOf(r.source, r.card_id, r.answer);
    index.set(k, [...(index.get(k) ?? []), r]);
  }
  return index;
}
export type MapIndex = ReturnType<typeof indexMap>;

/** The phone game's raw scores, from -1 to 1 for each scale (positive = E, S, T, J), plus whether they changed the game's type. */
export function phoneScores(q: Question, value: unknown): Phone | null {
  const v = value as { type?: string; guess?: string; actions?: [string, string, boolean][] } | undefined;
  if (!v?.actions || !v.type || !v.guess) return null;
  const notes = new Map((q.options as Note[]).map((n) => [n.id, n]));
  const totals: Record<string, [number, number]> = { E: [0, 0], S: [0, 0], T: [0, 0], J: [0, 0] };
  const sides: Record<string, string> = { I: "E", N: "S", F: "T", P: "J" };
  for (const [id, did, quick] of v.actions) {
    const note = notes.get(id);
    if (!note) continue;
    const point = note.replies?.find((r) => r.id === did)?.point ?? note.points[did as keyof Note["points"]];
    if (!point) continue;
    const axis = sides[point] ?? point;
    const w = quick ? 3 : 2;
    totals[axis][0] += (point === axis ? 1 : -1) * w;
    totals[axis][1] += 3; // the most this note could have added
  }
  const score = (axis: string) => round(totals[axis][1] ? totals[axis][0] / totals[axis][1] : 0);
  return { EI: score("E"), SN: score("S"), TF: score("T"), JP: score("J"), type: v.type, guess: v.guess, override: v.type !== v.guess };
}

/** How strongly the person leans one way on a scale, blending the game's raw score with the type they chose (they know themselves better). */
function lean(phone: Phone, axis: "EI" | "JP") {
  const letter = axis === "EI" ? "E" : "J";
  const chosen = phone.type.includes(letter) ? 0.6 : -0.6;
  return clamp(phone.override ? 0.4 * phone[axis] + 0.6 * chosen : 0.7 * phone[axis] + 0.3 * chosen, -1, 1);
}

/** Every tag every answer drops: from the signal map, plus the battery and phone game, which are scored in code. */
export function dropsFor(answers: AnswerSet, questions: Questions, map: MapIndex) {
  const own: Drop[] = [];
  const wants: Drop[] = [];
  const add = (into: Drop[], game: string, source: string, card: string, answer = "", scale = 1) => {
    for (const r of map.get(keyOf(source, card, answer)) ?? []) {
      if (!isTag(r.tag)) continue;
      let weight = r.weight * scale;
      if (source === "plant") weight = clamp(weight, 0, PLANT_MAX); // a short relationship is never a bad sign
      if (weight) into.push({ game, source, card, answer, tag: r.tag, weight: round(weight) });
    }
  };

  const bc = answers.briefcase as { items?: string[]; scenes?: [string, string][] } | undefined;
  for (const item of bc?.items ?? []) add(own, "briefcase", "item", item);
  for (const [scene, item] of bc?.scenes ?? []) add(own, "scenes", "scene", scene, item);

  const phone = questions.phone && answers.phone ? phoneScores(questions.phone, answers.phone) : null;
  for (const [id, did] of (answers.phone as { actions?: [string, string, boolean][] } | undefined)?.actions ?? []) add(own, "phone", "phone", id, did);
  if (phone) {
    const ei = lean(phone, "EI");
    const jp = lean(phone, "JP");
    own.push({ game: "phone_scores", source: "phone_scores", card: "EI", answer: "", tag: ei >= 0 ? "social_butterfly" : "homebody", weight: round(Math.abs(ei) * 0.8) });
    own.push({ game: "phone_scores", source: "phone_scores", card: "JP", answer: "", tag: jp >= 0 ? "planner" : "go_with_the_flow", weight: round(Math.abs(jp) * 0.8) });
  }

  const battery = answers.battery as [number, number, number] | undefined;
  if (battery) {
    const d = (batteryLean({ capacity: battery[0], drain: battery[1], recharge_hours: battery[2] }) - 0.5) * 2;
    own.push({ game: "battery", source: "battery", card: "lean", answer: "", tag: d >= 0 ? "social_butterfly" : "homebody", weight: round(clamp(Math.abs(d))) });
  }

  const date = (answers.pick_one as string[] | undefined)?.[1] ?? null;
  if (date) add(own, "second_date", "second_date", date);
  const plant = typeof answers.plant === "string" ? answers.plant : null;
  if (plant) add(own, "plant", "plant", plant);

  for (const [card, verdict] of (answers.flags as [string, string][] | undefined) ?? []) add(wants, "flags", "flag", card, verdict);
  const coins = (answers.coins as [string, number][] | undefined) ?? [];
  // A full jar says more than a near-empty one; an empty jar adds nothing to "wants" (it still counts in love).
  for (const [jar, n] of coins) if (n > 0) add(wants, "jars", "jar", jar, "", Math.min(1, (n / 100) * 3));

  return { own, wants, phone, battery, date, plant, coins };
}

/** Diminishing returns within one game: the strongest answer counts fully, the next SAME_GAME_DECAY as much, and so on. */
const sameGame = (weights: number[]) => 1 - weights.sort((a, b) => b - a).reduce((left, w, i) => left * (1 - clamp(w) * SAME_GAME_DECAY ** i), 1);

/** Pools drops into one signal per tag. */
export function poolTags(drops: Drop[]): Record<string, TagSignal> {
  const byTag = new Map<string, Map<string, { pos: number[]; neg: number[] }>>();
  for (const d of drops) {
    const games = byTag.get(d.tag) ?? new Map();
    const g = games.get(d.game) ?? { pos: [], neg: [] };
    const w = d.weight * (GAME_WEIGHT[d.game] ?? 0.5);
    (w >= 0 ? g.pos : g.neg).push(Math.abs(w));
    games.set(d.game, g);
    byTag.set(d.tag, games);
  }
  const out: Record<string, TagSignal> = {};
  for (const [tag, games] of byTag) {
    let notP = 1;
    let notN = 1;
    const backers: string[] = [];
    for (const [game, { pos, neg }] of games) {
      const p = sameGame(pos);
      const n = sameGame(neg);
      notP *= 1 - p; // noisy-OR across games
      notN *= 1 - n;
      if (p > n) backers.push(game);
    }
    const P = 1 - notP;
    const N = 1 - notN;
    out[tag] = {
      s: Math.round(clamp(P - CANCEL * N) * 100),
      against: Math.round(clamp(N - CANCEL * P) * 100),
      games: backers.sort(),
      conf: CONFIDENCE[Math.min(3, backers.length)],
    };
  }
  return out;
}

/** What they value in a partner, from -1 (push away) to 1 (want). */
function poolWants(drops: Drop[]) {
  const pooled = poolTags(drops);
  return Object.fromEntries(Object.entries(pooled).map(([tag, t]) => [tag, round((t.s - t.against) / 100, 2)]));
}

function loveShares(coins: [string, number][], q?: Question) {
  const kinds = new Map(((q?.options ?? []) as Jar[]).map((j) => [j.id, j.kind]));
  const love = Object.fromEntries(LOVE_KINDS.map((k) => [k, 0])) as Record<LoveKind, number>;
  for (const [jar, n] of coins) {
    const kind = kinds.get(jar) as LoveKind | undefined;
    if (kind) love[kind] = round(love[kind] + n / 100, 2);
  }
  return love;
}

/** Signals before the AI: what the code can work out alone. */
export function poolSignals(answers: AnswerSet, questions: Questions, map: MapIndex): Signals {
  const d = dropsFor(answers, questions, map);
  const tags = poolTags(d.own);
  return {
    map_version: MAP_VERSION,
    tags,
    pooled: tags,
    adjustments: [],
    wants: poolWants(d.wants),
    love: loveShares(d.coins, questions.coins),
    phone: d.phone,
    rhythm: rhythmInputs(d.battery, d.phone, tags, null),
    date: { pick: d.date, energy: d.date ? (DATE_ENERGY[d.date] ?? 0.5) : null },
    plant: d.plant,
    drops: [...d.own, ...d.wants],
  };
}

/** Blends what's there; a missing part is left out and the rest scaled up. */
const blend = (parts: [number | null, number][]) => {
  const have = parts.filter(([v]) => v !== null) as [number, number][];
  const total = have.reduce((a, [, w]) => a + w, 0);
  return total ? round(have.reduce((a, [v, w]) => a + v * w, 0) / total) : 0.5;
};

/** The inputs of the simulated week (rhythm.ts). */
export function rhythmInputs(battery: [number, number, number] | undefined, phone: Phone | null, tags: Record<string, TagSignal>, socialEnergy: number | null): Rhythm {
  const [capacity, drain, recharge_hours] = battery ?? [50, 3, 8];
  const flow = tags.planner || tags.go_with_the_flow ? 0.5 + ((tags.planner?.s ?? 0) - (tags.go_with_the_flow?.s ?? 0)) / 200 : null;
  return {
    capacity, drain, recharge_hours,
    social_desire: blend([
      [phone ? (lean(phone, "EI") + 1) / 2 : null, SOCIAL_DESIRE.phone],
      [battery ? batteryLean({ capacity, drain, recharge_hours }) : null, SOCIAL_DESIRE.battery],
      [socialEnergy === null ? null : socialEnergy / 100, SOCIAL_DESIRE.ai],
    ]),
    regularity: blend([
      [phone ? (lean(phone, "JP") + 1) / 2 : null, REGULARITY.phone],
      [flow, REGULARITY.signals],
    ]),
  };
}

/** Applies the AI's adjustments (validated and clamped) and its social energy. Only known tags, at most REFINE_COUNT. */
export function refineSignals(pooled: Signals, adjustments: Adjustment[], socialEnergy: number | null, battery?: [number, number, number]): Signals {
  const kept = adjustments.filter((a) => isTag(a.tag)).slice(0, REFINE_COUNT)
    .map((a) => ({ tag: a.tag, change: Math.round(clamp(a.change, -REFINE_MAX, REFINE_MAX)), reason: a.reason.slice(0, 160) }));
  const tags: Record<string, TagSignal> = structuredClone(pooled.pooled);
  for (const a of kept) {
    const t = tags[a.tag] ?? { s: 0, against: 0, games: [], conf: CONFIDENCE[1] };
    tags[a.tag] = { ...t, s: Math.round(clamp(t.s + a.change, 0, 100)), games: [...new Set([...t.games, "ai"])].sort() };
  }
  return { ...pooled, tags, adjustments: kept, rhythm: rhythmInputs(battery, pooled.phone, tags, socialEnergy) };
}

/** The strongest tags, strongest first: strength times confidence, so a tag several games agree on ranks higher. */
export const topTags = (tags: Record<string, TagSignal>, n = 6) =>
  Object.entries(tags).filter(([, t]) => t.s > 0).sort(([, a], [, b]) => b.s * b.conf - a.s * a.conf).slice(0, n).map(([tag]) => tag);
