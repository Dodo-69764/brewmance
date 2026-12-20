// Rhythm: do two social batteries live well together? (docs/06-matching.md, "Rhythm")
// Plays a simulated week of 28 slots (morning, afternoon, evening and night for 7 days) for both
// people, 50 times, and scores each slot. Plain code; the random numbers are seeded from the two
// user ids, so the same pair always gets the same score.
import type { Rhythm } from "./signals.ts";
import {
  DRAIN_COST, NEED_IN_BELOW, RUNS, SLOT_POINTS, SLOT_WEIGHT, START_FULLNESS, TANK_BASE, TANK_PER_CAPACITY, WEEKEND_BOOST, WEEKEND_DAYS,
} from "./weights.ts";

export type Mood = "out" | "easy" | "in"; // wants out, easy either way, needs a night in
export type Outcome = keyof typeof SLOT_POINTS;
export const SLOTS = 28;
export const PARTS = ["morning", "afternoon", "evening", "night"] as const;

/** How much a slot pulls people out, 0-1. Evenings and weekends pull more. */
export const slotWeight = (slot: number) => {
  const day = Math.floor(slot / 4);
  const w = SLOT_WEIGHT[slot % 4] * ((WEEKEND_DAYS as readonly number[]).includes(day) ? WEEKEND_BOOST : 1);
  return Math.min(1, w);
};

/** A small, fast seeded random number generator (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** The slots a planned person keeps for going out every week: their most social slots, with a personal twist so two planners don't land on the same ones by default. */
function plannedSlots(r: Rhythm, id: string) {
  const own = rng(hash(`plan:${id}`));
  const ranked = Array.from({ length: SLOTS }, (_, s) => ({ s, w: slotWeight(s) * (0.85 + 0.3 * own()) })).sort((a, b) => b.w - a.w);
  const outings = Math.round(r.social_desire * ranked.reduce((a, x) => a + slotWeight(x.s), 0));
  return new Set(ranked.slice(0, outings).map((x) => x.s));
}

/** One simulated week for one person. `random` decides the spontaneous moments. */
function week(r: Rhythm, planned: Set<number>, random: () => number): Mood[] {
  const tank = TANK_BASE + TANK_PER_CAPACITY * r.capacity;
  const cost = DRAIN_COST[Math.min(5, Math.max(1, Math.round(r.drain))) - 1];
  const refill = tank / Math.max(0.5, r.recharge_hours / 6);
  let level = tank * START_FULLNESS;
  const moods: Mood[] = [];
  for (let s = 0; s < SLOTS; s++) {
    let mood: Mood;
    if (level < tank * NEED_IN_BELOW) mood = "in";
    else {
      // Planned people go out on their usual slots; spontaneous people when the mood strikes. Mixed by regularity.
      const wantsOut = random() < r.regularity ? planned.has(s) : random() < r.social_desire * slotWeight(s);
      mood = wantsOut ? "out" : "easy";
    }
    moods.push(mood);
    level = mood === "out" ? Math.max(0, level - cost) : Math.min(tank, level + refill);
  }
  return moods;
}

export function outcome(a: Mood, b: Mood): Outcome {
  if (a === "in" && b === "in") return "crash";
  if (a === "in" || b === "in") return a === "out" || b === "out" ? "clash" : "cover";
  if (a === "out" && b === "out") return "both_out";
  if (a === "out" || b === "out") return "out_easy";
  return "both_easy";
}

const MIN = SLOTS * Math.min(...Object.values(SLOT_POINTS));
const MAX = SLOTS * Math.max(...Object.values(SLOT_POINTS));

export type RhythmResult = {
  score: number;
  /** A representative week (the run closest to the average), for the reveal and the brain view. */
  weeks: [Mood[], Mood[]];
  outcomes: Outcome[];
  /** How often each outcome came up across all runs, per week. */
  counts: Partial<Record<Outcome, number>>;
};

/** The rhythm score of a pair, 0-1. Symmetric, and the same every time for the same two people. */
export function rhythmScore(a: { id: string; rhythm: Rhythm }, b: { id: string; rhythm: Rhythm }): RhythmResult {
  const [x, y] = a.id < b.id ? [a, b] : [b, a];
  const random = rng(hash(`${x.id}|${y.id}`));
  const plans = [plannedSlots(x.rhythm, x.id), plannedSlots(y.rhythm, y.id)];
  const runs: { total: number; weeks: [Mood[], Mood[]] }[] = [];
  const counts: Partial<Record<Outcome, number>> = {};
  for (let i = 0; i < RUNS; i++) {
    const weeks: [Mood[], Mood[]] = [week(x.rhythm, plans[0], random), week(y.rhythm, plans[1], random)];
    let total = 0;
    for (let s = 0; s < SLOTS; s++) {
      const o = outcome(weeks[0][s], weeks[1][s]);
      total += SLOT_POINTS[o];
      counts[o] = (counts[o] ?? 0) + 1 / RUNS;
    }
    runs.push({ total, weeks });
  }
  const mean = runs.reduce((s, r) => s + r.total, 0) / RUNS;
  const typical = runs.reduce((best, r) => (Math.abs(r.total - mean) < Math.abs(best.total - mean) ? r : best));
  // Back in the caller's order, so a's week is first.
  const weeks: [Mood[], Mood[]] = x === a ? typical.weeks : [typical.weeks[1], typical.weeks[0]];
  return {
    score: Math.round(((mean - MIN) / (MAX - MIN)) * 1000) / 1000,
    weeks,
    outcomes: weeks[0].map((m, s) => outcome(m, weeks[1][s])),
    counts: Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, Math.round(v! * 10) / 10])),
  };
}
