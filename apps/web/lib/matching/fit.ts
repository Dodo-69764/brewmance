// Signal fit: how well B suits A, worked out from A's side (docs/06-matching.md, "Signal fit").
// fit(A, B) and fit(B, A) differ, and the score keeps the lower one.
// Never scored: traits.title, traits.order, the topic tabs, the political tab or religion
// (religion only exists as a must-have in the gate).
import type { Signals, TagSignal } from "./signals.ts";
import { LOVE_KINDS } from "./tags.ts";
import { DATE_ENERGY, ENERGY_SPLIT, FIT, GIVES, OPPOSITES, RED_FLAG_PENALTY, SUMMARY_RANGE } from "./weights.ts";

export type Person = { id: string; signals: Signals; embedding: number[] | null };
export type FitParts = { shared: number; values: number; love: number; opposites: number; energy: number };
export type FitResult = { fit: number; parts: FitParts; /** What drove each part, for the breakdown. */ why: { shared: string[]; values: string[]; clashes: string[]; love: string[]; opposites: string[] } };

const clamp = (n: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, n));
const r3 = (n: number) => Math.round(n * 1000) / 1000;
/** A tag's weight in comparisons: strength times how many games backed it. */
const value = (t?: TagSignal) => (t ? (t.s / 100) * t.conf : 0);
const strength = (t?: TagSignal) => (t ? t.s / 100 : 0);

function cosine(a: number[], b: number[]) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] ** 2; nb += b[i] ** 2; }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/** Shared character: a weighted similarity of the two tag profiles. Strong shared tags count most. */
function shared(a: Signals, b: Signals) {
  const tags = [...new Set([...Object.keys(a.tags), ...Object.keys(b.tags)])];
  const va = tags.map((t) => value(a.tags[t]));
  const vb = tags.map((t) => value(b.tags[t]));
  const both = tags.map((t, i) => [t, Math.min(va[i], vb[i])] as const).filter(([, v]) => v > 0.15).sort((x, y) => y[1] - x[1]);
  return { score: clamp(cosine(va, vb)), why: both.slice(0, 5).map(([t]) => t) };
}

/** Values: what A gave green flags to (and filled love jars for) against what B shows, with a soft penalty for B's strong red-flag traits. */
function values(a: Signals, b: Signals) {
  const wants = Object.entries(a.wants);
  const liked = wants.filter(([, w]) => w > 0);
  const disliked = wants.filter(([, w]) => w < 0);
  if (!liked.length && !disliked.length) return { score: 0.5, why: [], clashes: [] };
  const total = liked.reduce((s, [, w]) => s + w, 0);
  // B only needs to show a trait fairly strongly to fully meet a want: 0.6 strength counts as met.
  const met = total ? liked.reduce((s, [t, w]) => s + w * clamp(strength(b.tags[t]) / 0.6), 0) / total : 0.5;
  const clashes = disliked.map(([t, w]) => [t, -w * clamp((strength(b.tags[t]) - 0.5) * 2)] as const).filter(([, p]) => p > 0);
  const penalty = clashes.reduce((s, [, p]) => s + p, 0) / Math.max(1, disliked.length);
  return {
    score: clamp(met - RED_FLAG_PENALTY * penalty),
    why: liked.filter(([t]) => strength(b.tags[t]) >= 0.3).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([t]) => t),
    clashes: clashes.sort((x, y) => y[1] - x[1]).slice(0, 3).map(([t]) => t),
  };
}

/** How much B tends to give each kind of love, from B's tags. The best two givers count. */
export function gives(b: Signals) {
  return Object.fromEntries(LOVE_KINDS.map((k) => {
    const top = GIVES[k].map((t) => strength(b.tags[t])).sort((x, y) => y - x);
    return [k, clamp(0.65 * (top[0] ?? 0) + 0.35 * (top[1] ?? 0))];
  })) as Record<string, number>;
}

/** Love: what A wants to receive (love coins) against what B tends to give. */
function love(a: Signals, b: Signals) {
  const g = gives(b);
  const wanted = LOVE_KINDS.filter((k) => a.love[k] > 0);
  const total = wanted.reduce((s, k) => s + a.love[k], 0);
  if (!total) return { score: 0.5, why: [] };
  // Giving at 0.6 strength counts as fully meeting a want.
  const score = wanted.reduce((s, k) => s + a.love[k] * clamp(g[k] / 0.6), 0) / total;
  return { score: clamp(score), why: wanted.filter((k) => g[k] >= 0.3).sort((x, y) => a.love[y] - a.love[x]).slice(0, 3) };
}

/** Good opposites: pairs that complement each other. Either way round counts. */
function opposites(a: Signals, b: Signals) {
  const found = OPPOSITES.flatMap(([x, y, w]) => [
    [`${x}+${y}`, w * Math.min(strength(a.tags[x]), strength(b.tags[y]))],
    [`${y}+${x}`, w * Math.min(strength(a.tags[y]), strength(b.tags[x]))],
  ] as [string, number][]).filter(([, v]) => v > 0.1).sort((x, y) => y[1] - x[1]);
  // One strong pair is plenty; a second adds a little.
  return { score: clamp((found[0]?.[1] ?? 0) / 0.6 + (found[1]?.[1] ?? 0) / 2), why: found.slice(0, 2).map(([p]) => p) };
}

/** Date energy (how lively their second dates are) and the vibe summaries' embeddings. */
function energy(a: Person, b: Person) {
  const ea = a.signals.date.energy ?? (a.signals.date.pick ? DATE_ENERGY[a.signals.date.pick] : null);
  const eb = b.signals.date.energy ?? (b.signals.date.pick ? DATE_ENERGY[b.signals.date.pick] : null);
  const date = ea === null || eb === null ? null : 1 - Math.abs(ea - eb);
  const sim = a.embedding && b.embedding ? clamp((cosine(a.embedding, b.embedding) - SUMMARY_RANGE[0]) / (SUMMARY_RANGE[1] - SUMMARY_RANGE[0])) : null;
  if (date === null && sim === null) return 0.5;
  if (date === null) return sim!;
  if (sim === null) return date;
  return ENERGY_SPLIT.date * date + ENERGY_SPLIT.summary * sim;
}

/** fit(A, B): how well B suits A, 0-1. */
export function fit(a: Person, b: Person): FitResult {
  const s = shared(a.signals, b.signals);
  const v = values(a.signals, b.signals);
  const l = love(a.signals, b.signals);
  const o = opposites(a.signals, b.signals);
  const parts: FitParts = { shared: r3(s.score), values: r3(v.score), love: r3(l.score), opposites: r3(o.score), energy: r3(energy(a, b)) };
  const total = (Object.keys(FIT) as (keyof FitParts)[]).reduce((sum, k) => sum + FIT[k] * parts[k], 0);
  return { fit: r3(total), parts, why: { shared: s.why, values: v.why, clashes: v.clashes, love: l.why, opposites: o.why } };
}
