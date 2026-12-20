// The match reveal's words (docs/06-matching.md): 3-5 horoscope-style cards, "why you two might
// click" and three icebreakers, written by the AI once per match and stored in matches.reveal.
// Positive traits only. Never coins, jars, scores, numbers, religion, politics or the exact plant answer.
// If no model answers in time, a template built from the shared traits is used instead: it only
// repeats what the code found, so nothing is invented.
import { z } from "zod";
import type { Ask } from "./pick.ts";
import type { PairScore } from "./score.ts";
import type { Signals } from "./signals.ts";
import { topTags } from "./signals.ts";
import { labelOf } from "./tags.ts";
import { REVEAL_BUDGET } from "./weights.ts";

export const ICONS = ["cup", "train", "heart", "star", "sun", "moon", "plant", "note", "book", "map"] as const;
export type RevealCard = { title: string; text: string; icon: (typeof ICONS)[number] };
export type Reveal = { cards: RevealCard[]; why: string; icebreakers: string[]; by: string };

const LOVE_WORDS: Record<string, string> = {
  words: "kind words said out loud", surprise: "little surprises", acts: "help without being asked", gifts: "thoughtful little gifts",
  time: "unhurried time together", touch: "warmth and closeness", adventure: "trying new things together", family: "family",
  goals: "growing together", space: "room to breathe",
};

// Words that must never appear: the reveal is read by both people.
const BANNED = /\d|%|\bcoins?\b|\bjars?\b|\bscores?\b|\bpoints?\b|religio|\bfaith\b|politic|\bexes\b|\bex\b|relationship|algorithm|\bsignals?\b|\btags?\b/i;
const clean = (max: number) => z.string().trim().min(3).max(max).refine((s) => !BANNED.test(s), "banned word");
const schema = z.object({
  cards: z.array(z.object({ title: clean(48), text: clean(220), icon: z.enum(ICONS).catch("cup") })).min(3).max(5),
  why: clean(320),
  icebreakers: z.array(clean(120)).length(3),
});

const PROMPT = `You write the match reveal for Brewmance, an app that sets up first dates at coffee shops. Two people have just been matched, and both will read what you write.
You get each person's strongest traits, what they share, how they complement each other, how their social rhythms fit across a week, and their vibe summaries.
Write, in a warm, playful, coffee-and-trains voice, like a horoscope written by a friend:
- "cards": 3 to 5 horoscope-style cards about the two of them together. Each has a short "title" (under 40 characters), a "text" of one or two sentences (under 200 characters) and an "icon" from: ${ICONS.join(", ")}. Positive and specific: build each card on a real shared trait, a good opposite or how their weeks fit. Talk to them as "you two" or "you both".
- "why": "Why you two might click", 2 or 3 sentences, under 300 characters.
- "icebreakers": exactly 3 easy first-coffee questions, under 110 characters each, that either could ask.
Rules: only good things. Never mention numbers, scores, coins, jars, points, algorithms, signals, religion, politics, exes or relationships. Don't guess age, job, money, health or looks. Plain everyday English, no dashes joining clauses.
Return only JSON: {"cards": [{"title": string, "text": string, "icon": string}], "why": string, "icebreakers": [string, string, string]}`;

/** What the AI is shown. No names, ids, religion or political text. */
export function revealInput(a: { signals: Signals; summary: string }, b: { signals: Signals; summary: string }, pair: PairScore) {
  const both = [...pair.mine.fit.why.shared, ...pair.theirs.fit.why.shared];
  const sync = pair.rhythm.outcomes.filter((o) => o === "both_out" || o === "cover").length;
  const steady = (s: Signals) => s.plant === "bearing_fruit" || s.plant === "full_harvest";
  return {
    person_one: { traits: topTags(a.signals.tags, 5).map(labelOf), summary: a.summary },
    person_two: { traits: topTags(b.signals.tags, 5).map(labelOf), summary: b.summary },
    shared_traits: [...new Set(both)].map(labelOf),
    good_opposites: [...new Set([...pair.mine.fit.why.opposites, ...pair.theirs.fit.why.opposites].map((p) => p.split("+").sort().join("+")))].map((p) => p.split("+").map(labelOf).join(" with ")),
    care_they_would_enjoy: [...new Set([...pair.mine.fit.why.love, ...pair.theirs.fit.why.love])].map((k) => LOVE_WORDS[k] ?? k),
    rhythm: sync >= 12 ? "their weeks fit very easily: they go out together or one is happy to stay in while the other recharges" : sync >= 7 ? "their weeks fit well, with a few evenings to plan around" : "their weeks are different, so planning ahead will help",
    staying_power: steady(a.signals) && steady(b.signals) ? "both have shown real patience with things that matter" : null,
  };
}

/** The template used when no model answers: only what the code found, warmly phrased. */
export function templateReveal(a: Signals, b: Signals, pair: PairScore): Reveal {
  const shared = [...new Set([...pair.mine.fit.why.shared, ...pair.theirs.fit.why.shared])].slice(0, 3);
  const cards: RevealCard[] = shared.map((t, i) => ({ title: labelOf(t), text: `You both bring this to the table. It's a good place for a first conversation to start.`, icon: ICONS[i % ICONS.length] }));
  const pairs = [...pair.mine.fit.why.opposites, ...pair.theirs.fit.why.opposites];
  if (pairs[0]) {
    const [x, y] = pairs[0].split("+").map(labelOf);
    cards.push({ title: "Two halves of a good pair", text: `${x} meets ${y.toLowerCase()}. You'll each bring what the other is glad to have.`, icon: "heart" });
  }
  const sync = pair.rhythm.outcomes.filter((o) => o === "both_out" || o === "cover").length;
  cards.push({ title: "Your weeks line up", text: sync >= 7 ? "Your weeks fit together well: plenty of evenings when you're both up for a coffee." : "Your weeks run differently, so pick your coffee time early.", icon: "train" });
  while (cards.length < 3) {
    const t = topTags(cards.length % 2 ? b.tags : a.tags, 3)[cards.length - 1] ?? "warm";
    cards.push({ title: labelOf(t), text: "One of you brings this, and the other will enjoy it.", icon: "star" });
  }
  return {
    cards: cards.slice(0, 5),
    why: shared.length ? `You share a lot: ${shared.map((t) => labelOf(t).toLowerCase()).join(", ")}. That's a good start for a first coffee.` : "You bring different things to the table, which makes for a good first conversation.",
    icebreakers: ["What's the best coffee you've ever had, and where?", "What does a perfect slow Sunday look like for you?", "What's something you've got into lately?"],
    by: "template",
  };
}

export async function writeReveal(ask: Ask | null, a: { signals: Signals; summary: string }, b: { signals: Signals; summary: string }, pair: PairScore, budget: { gemmaMs: number; groqMs: number } = REVEAL_BUDGET): Promise<Reveal> {
  const answer = ask ? await ask(schema, PROMPT, revealInput(a, b, pair), budget) : null;
  return answer ? { ...answer.data, by: answer.model } : templateReveal(a.signals, b.signals, pair);
}
