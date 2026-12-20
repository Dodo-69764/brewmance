// Tests the matching code in apps/web/lib/matching without a database or AI keys:
// rhythm, pooling, the score, the shortlist, the AI pick (with fake models) and the breakdown.
// Usage (from apps/web): node ../../scripts/e2e_matching.mjs
import assert from "node:assert/strict";
import { firstAnswer } from "../apps/web/lib/ai-chain.ts";
import { buildBreakdown } from "../apps/web/lib/matching/breakdown.ts";
import { aiPick, pickInput, validatePick } from "../apps/web/lib/matching/pick.ts";
import { revealInput, templateReveal } from "../apps/web/lib/matching/reveal.ts";
import { rhythmScore } from "../apps/web/lib/matching/rhythm.ts";
import { scorePair } from "../apps/web/lib/matching/score.ts";
import { shortlist } from "../apps/web/lib/matching/shortlist.ts";
import { indexMap, poolSignals, poolTags, refineSignals } from "../apps/web/lib/matching/signals.ts";

const step = async (name, fn) => {
  const t = Date.now();
  await fn();
  console.log(`ok  ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)`);
};
const drop = (game, tag, weight) => ({ game, source: game, card: `${game}-${tag}-${weight}`, answer: "", tag, weight });
const R = (capacity, drain, recharge_hours, social_desire, regularity) => ({ capacity, drain, recharge_hours, social_desire, regularity });

/** A whole person's signals, built from a few tags, for score tests. */
function person(id, tags, extra = {}) {
  const pooled = Object.fromEntries(Object.entries(tags).map(([t, s]) => [t, { s, against: 0, games: ["briefcase", "phone"], conf: 0.85 }]));
  return {
    id,
    embedding: null,
    signals: {
      map_version: "m1", tags: pooled, pooled, adjustments: [], wants: extra.wants ?? {}, love: { words: 0, surprise: 0, acts: 0, gifts: 0, time: 0, touch: 0, adventure: 0, family: 0, goals: 0, space: 0, ...extra.love },
      phone: null, rhythm: extra.rhythm ?? R(50, 3, 8, 0.5, 0.5), date: { pick: extra.date ?? "cooking", energy: null }, plant: null, drops: [],
    },
  };
}

await step("rhythm: the same pair always gets the same score, either way round", async () => {
  const a = { id: "a", rhythm: R(60, 5, 8, 0.85, 0.4) };
  const b = { id: "b", rhythm: R(45, 3, 8, 0.38, 0.5) };
  assert.equal(rhythmScore(a, b).score, rhythmScore(a, b).score);
  assert.equal(rhythmScore(a, b).score, rhythmScore(b, a).score);
  assert.deepEqual(rhythmScore(a, b).weeks[0], rhythmScore(b, a).weeks[1], "each person keeps their own week");
  assert.equal(rhythmScore(a, b).weeks[0].length, 28);
});

await step("rhythm: a fast-draining extrovert does better with a mild introvert than a big-battery extrovert (the PDF's example)", async () => {
  const fast = { id: "fast", rhythm: R(60, 5, 8, 0.85, 0.4) };
  const mild = { id: "mild", rhythm: R(45, 3, 8, 0.38, 0.5) };
  const big = { id: "big", rhythm: R(95, 1, 3, 0.95, 0.4) };
  const withMild = rhythmScore(fast, mild).score;
  const withBig = rhythmScore(fast, big).score;
  assert.ok(withMild > withBig, `${withMild} > ${withBig}`);
});

await step("pooling: two games agreeing beat one, weak signals stay, opposites partly cancel", async () => {
  const one = poolTags([drop("briefcase", "curious", 0.6)]);
  const two = poolTags([drop("briefcase", "curious", 0.6), drop("scenes", "curious", 0.6)]);
  assert.ok(two.curious.s > one.curious.s, `${two.curious.s} > ${one.curious.s}`);
  assert.equal(two.curious.games.length, 2);
  assert.ok(two.curious.conf > one.curious.conf);
  // The same game twice counts, with diminishing returns: more than once, less than two games.
  const sameTwice = poolTags([drop("briefcase", "curious", 0.6), { ...drop("briefcase", "curious", 0.6), card: "another" }]);
  assert.ok(sameTwice.curious.s > one.curious.s && sameTwice.curious.s < two.curious.s, `${one.curious.s} < ${sameTwice.curious.s} < ${two.curious.s}`);
  const weak = poolTags([drop("plant", "steady", 0.1)]);
  assert.ok(weak.steady && weak.steady.s > 0, "a weak signal is kept");
  const mixed = poolTags([drop("briefcase", "planner", 0.7), drop("scenes", "planner", -0.4)]);
  const plain = poolTags([drop("briefcase", "planner", 0.7)]);
  assert.ok(mixed.planner.s < plain.planner.s && mixed.planner.s > 0, "an opposite answer weakens it but doesn't wipe it out");
});

await step("pooling from real answers, and the plant never counts against anyone", async () => {
  const map = indexMap([
    { source: "item", card_id: "novel", answer: "", tag: "storyteller", weight: 0.7 },
    { source: "plant", card_id: "sprout", answer: "", tag: "steady", weight: -0.8 },
    { source: "plant", card_id: "full_harvest", answer: "", tag: "loyal", weight: 0.9 },
    { source: "flag", card_id: "f1", answer: "red", tag: "honest", weight: 0.8 },
    { source: "second_date", card_id: "stars", answer: "", tag: "romantic", weight: 0.6 },
  ]);
  const answers = { briefcase: { items: ["novel"], scenes: [] }, battery: [20, 5, 168], plant: "sprout", flags: [["f1", "red"]], pick_one: ["Pick", "stars"], coins: [] };
  const s = poolSignals(answers, {}, map);
  assert.ok(s.tags.storyteller.s > 0 && s.tags.romantic.s > 0);
  assert.ok(s.tags.homebody.s > 40, "a small battery that drains at once leans homebody");
  assert.equal(s.tags.steady, undefined, "a short relationship is never a negative signal");
  assert.ok(s.wants.honest > 0, "a red flag on white lies means they want honesty");
  assert.equal(s.tags.honest, undefined, "flags describe what they want, not who they are");
  const harvest = poolSignals({ ...answers, plant: "full_harvest" }, {}, map);
  assert.ok(harvest.tags.loyal.s > 0 && harvest.tags.loyal.s <= 30, "the plant is a loose hint only");
  const refined = refineSignals(s, [{ tag: "curious", change: 50, reason: "x" }, { tag: "made_up", change: 10, reason: "x" }], 20, [20, 5, 168]);
  assert.equal(refined.tags.curious.s, 20, "AI changes are clamped to 20");
  assert.equal(refined.adjustments.length, 1, "unknown tags are dropped");
  assert.deepEqual(refined.pooled, s.pooled, "the pooled signals are kept as they were");
});

await step("score: worked out from both sides, and the lower one is kept", async () => {
  const keen = person("k", { warm: 80, expressive: 70, playful: 60 }, { wants: { warm: 1, expressive: 0.8 } });
  const picky = person("p", { warm: 30, calm: 80 }, { wants: { ambitious: 1, planner: 1 } });
  const s = scorePair(keen, picky);
  assert.notEqual(s.mine.score, s.theirs.score);
  assert.equal(s.score, Math.min(s.mine.score, s.theirs.score));
  assert.equal(s.kept, s.mine.score <= s.theirs.score ? "mine" : "theirs");
});

await step("score: never reads the title, coffee order, topics or religion", async () => {
  const a = person("a", { warm: 80, curious: 60 });
  const b = person("b", { warm: 60, adventurous: 70 });
  const before = scorePair(a, b).score;
  const dressed = (p) => ({ ...p, title: "Captain Chaos", order: "A cortado", religion: "islam", topics: { political: "x" }, signals: { ...p.signals, title: "x", order: "y", religion: "z", topics: "w" } });
  assert.equal(scorePair(dressed(a), dressed(b)).score, before);
});

await step("shortlist: five at most, above the minimum, and whoever waited longer wins a near tie", async () => {
  const scored = [
    { id: "a", score: 0.7, waitingSince: "2026-12-20T10:00:00Z" },
    { id: "b", score: 0.71, waitingSince: "2026-12-20T12:00:00Z" },
    { id: "c", score: 0.3, waitingSince: null },
    { id: "d", score: 0.6, waitingSince: null }, { id: "e", score: 0.59, waitingSince: null }, { id: "f", score: 0.58, waitingSince: null }, { id: "g", score: 0.57, waitingSince: null },
  ];
  const list = shortlist(scored, 0.5);
  assert.equal(list.length, 5);
  assert.deepEqual(list.slice(0, 2).map((s) => s.id), ["a", "b"], "a waited longer and is within 0.02");
  assert.ok(!list.some((s) => s.id === "c"), "below the minimum");
  assert.deepEqual(shortlist(scored, 0.9), [], "nobody passes: they wait");
});

const me = person("me", { warm: 70, curious: 60 });
const five = ["c1", "c2", "c3", "c4", "c5"].map((id, i) => { const p = person(id, { warm: 70 - i * 5 }); return { id, signals: p.signals, pair: scorePair(me, p) }; });

await step("AI pick: a pick outside the five is rejected, and the code's pick takes over", async () => {
  const outside = async () => ({ data: { pick: "F", reasons: ["They'd get on"], runner_up: null }, model: "gemma" });
  assert.equal((await aiPick(outside, me.signals, five)).by, "code");
  assert.equal((await aiPick(outside, me.signals, five)).pick, "c1");
  const ok = async () => ({ data: { pick: "C", reasons: ["They'd get on"], runner_up: "A" }, model: "gemma" });
  let asked = false;
  const one = await aiPick(async () => { asked = true; return null; }, me.signals, five.slice(0, 1));
  assert.ok(!asked && one.by === "code" && one.pick === "c1", "one ticket: nothing to choose, so no AI call");
  const r = await aiPick(ok, me.signals, five);
  assert.deepEqual([r.pick, r.runner_up, r.by], ["c3", "c1", "gemma"]);
  assert.equal(validatePick({ data: { pick: "c3", reasons: ["x"], runner_up: null }, model: "g" }, five), null, "it can't name an id directly");
  const input = JSON.stringify(pickInput(me.signals, five));
  assert.ok(!/c1|c2|c3|religion|politic|name/.test(input), "no ids, names, religion or politics in the AI's input");
});

await step("AI chain: Gemma times out, then Groq answers; then Gemini Flash; all fail, then the code picks", async () => {
  const never = () => new Promise(() => {});
  const groq = async () => ({ pick: "B" });
  const t = Date.now();
  const r = await firstAnswer([{ model: "gemma", budgetMs: 300, run: never }, { model: "groq", budgetMs: 300, run: groq }]);
  assert.deepEqual(r, { data: { pick: "B" }, model: "groq" });
  assert.ok(Date.now() - t < 2000, "Gemma's time limit is enforced even if it never answers");
  const flash = await firstAnswer([{ model: "gemma", budgetMs: 100, run: never }, { model: "groq", budgetMs: 100, run: async () => null }, { model: "gemini-flash-latest", budgetMs: 300, run: async () => ({ pick: "A" }) }]);
  assert.deepEqual(flash, { data: { pick: "A" }, model: "gemini-flash-latest" }, "Gemini Flash is the last resort");
  assert.equal(await firstAnswer([{ model: "gemma", budgetMs: 100, run: never }, { model: "groq", budgetMs: 100, run: async () => { throw new Error("down"); } }, { model: "flash", budgetMs: 100, run: async () => null }]), null);
  const fake = async () => null; // what askJson returns when both models fail
  const picked = await aiPick(fake, me.signals, five);
  assert.deepEqual([picked.pick, picked.by], ["c1", "code"]);
});

await step("breakdown and reveal: complete, and nothing private", async () => {
  const them = person("c1", { warm: 70 });
  const pair = scorePair(me, them);
  const b = buildBreakdown({
    me: { id: "me", name: "Judge", signals: { ...me.signals, plant: "sprout" } }, them: { id: "c1", name: "Hira", signals: them.signals }, pair,
    shortlist: five.map((c) => ({ ...c, name: null })), pick: { pick: "c1", by: "gemma", reasons: ["Warm hearts"], runner_up: "c2" }, min: 0.5, timings: { gate_ms: 5 }, label: () => "card",
  });
  for (const key of ["people", "rhythm", "fit", "score", "shortlist", "pick", "timings"]) assert.ok(b[key], key);
  assert.equal(b.rhythm.weeks[0].length, 28);
  assert.equal(b.shortlist.filter((s) => s.picked).length, 1);
  assert.equal(b.pick.runner_up, "B");
  assert.ok(!/sprout|religion|politic/i.test(JSON.stringify(b)), "no plant stage, religion or politics");
  const t = templateReveal(me.signals, them.signals, pair);
  assert.ok(t.cards.length >= 3 && t.icebreakers.length === 3 && !/\d/.test(JSON.stringify(t.cards)));
  assert.ok(!/sprout|relationship/i.test(JSON.stringify(revealInput({ signals: { ...me.signals, plant: "sprout" }, summary: "s" }, { signals: them.signals, summary: "t" }, pair))));
});

console.log("ALL PASSED");
