// Builds the signal map: which tags each card and answer drops (docs/06-matching.md).
// Run by hand, before launch and after the cards change. Never at runtime: sign-up only looks tags up.
// Gemma first (small, then large, twice), then Groq, then Gemini Flash, in small batches. It saves after every batch and skips cards it
// already has, so an interrupted run can simply be started again.
//
// Usage (from apps/web):
//   node --env-file=.env.local ../../scripts/build_signal_map.mjs          build or finish the map
//   node --env-file=.env.local ../../scripts/build_signal_map.mjs --fresh  start again from nothing
// Then load it with: node --env-file=.env.local ../../scripts/load_questions.mjs --apply
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { TAGS, LOVE_KINDS } from "../apps/web/lib/matching/tags.ts";

const require = createRequire(join(process.cwd(), "package.json"));
const { createClient } = require("@supabase/supabase-js");
const { GoogleGenAI } = require("@google/genai");
const { z } = require("zod");

export const MAP_VERSION = "m1";
const OUT = new URL("../supabase/questions/signal_map.json", import.meta.url);
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const bank = Object.fromEntries((await admin.from("question_bank").select("*")).data.map((q) => [q.id, q]));
const TAG_IDS = new Set(TAGS.map((t) => t.id));

const saved = !process.argv.includes("--fresh") && existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8")) : null;
const map = saved?.map_version === MAP_VERSION ? saved : { map_version: MAP_VERSION, tags: TAGS.map((t) => t.id), entries: [] };
const done = new Set(map.entries.map((e) => `${e.source}:${e.card_id}`));
const models = { gemma: 0, groq: 0, flash: 0, failed: 0 };
let dropped = 0;

const COMMON = `You help Brewmance, a dating app that sets up first dates at coffee shops, turn playful answers into personality signals.
Use ONLY these tags (id: meaning):
${TAGS.map((t) => `${t.id}: ${t.label}`).join("\n")}

For each answer, return 1 to 3 tags with a weight from -1 to 1 and a one-line reason (under 100 characters).
- A positive weight means the answer suggests the tag; a negative weight means it suggests the opposite.
- These are light hints from a game, not proof. Use 0.2 to 0.5 for a gentle hint and 0.6 to 0.9 only when the answer clearly says it. Never use exactly 0.
- Pick the tags that are most specific to this answer. Don't reach for warm, curious or adventurous unless the answer really points there.
- Never infer religion, politics, health, ethnicity, money level or anything about past relationships.
Return only JSON.`;

const SOURCES = {
  flag: {
    about: `Each card describes something a possible partner does. The person marked it a green flag (they'd like it in a partner) or a red flag (it would put them off).
Read the card and the verdict together: return the tags that say what kind of PARTNER this person values. Positive weight = they want a partner like this; negative = they want to avoid it.
Careful: some cards show a trait and some show its opposite. "They tell white lies to keep the peace" as a red flag means they value honesty (honest +), and as a green flag it means they value tact over bluntness (gentle_in_conflict +, direct -).
Give BOTH verdicts for every card.`,
    cards: () => bank.flags.options.map((c) => ({ id: c.id, text: c.label, trait: c.trait.replaceAll("_", " "), answers: ["green", "red"] })),
    batch: 20,
  },
  item: {
    about: `Each card is something the person chose to pack in a briefcase for a mystery trip. Return the tags that say what packing it suggests about THEM. The answer is always "".`,
    cards: () => bank.briefcase.options.items.map((i) => ({ id: i.id, text: i.label, answers: [""] })),
    batch: 40,
  },
  scene: {
    about: `Each card is a scene from the mystery trip. The person answers by using one thing they packed. These are the things they could have packed:
${bank.briefcase.options.items.map((i) => `${i.id}: ${i.label}`).join(", ")}
For each scene, pick the 3 to 6 items whose use in THIS scene says something specific about the person (beyond what packing it already says), and return tags for those only. Use the item id as the answer. Skip items that say nothing new here.`,
    cards: () => bank.briefcase.options.scenes.map((s) => ({ id: s.id, text: s.text, answers: "the item ids that matter" })),
    batch: 6,
  },
  phone: {
    about: `Each card is a notification that arrives at 9pm. The person opened it, snoozed it, dismissed it, or tapped one of its quick replies. Their extrovert or introvert lean and planned or spontaneous lean are scored elsewhere, so DON'T return social_butterfly, homebody, planner or go_with_the_flow. Return what else each action suggests (for example answering their mum straight away suggests family_first). Give every action listed.`,
    cards: () => bank.phone.options.map((n) => ({ id: n.id, text: `${n.from}: ${n.text}`, answers: ["open", "snooze", "dismiss", ...(n.replies ?? []).map((r) => `${r.id} (reply "${r.label}")`)] })),
    batch: 15,
  },
  jar: {
    about: `Each card is a jar describing something a partner could do for them. The person put love coins in the jars they'd most like to receive. Return the tags that describe a PARTNER who would naturally do this (positive weights). The answer is always "". The jar's kind is one of: ${LOVE_KINDS.join(", ")}.`,
    cards: () => bank.coins.options.map((j) => ({ id: j.id, text: j.label, kind: j.kind, answers: [""] })),
    batch: 50,
  },
  second_date: {
    about: `Each card is the person's pick for their perfect second date. Return what choosing it suggests about them. The answer is always "".`,
    cards: () => bank.second_date.options.choices.map((c) => ({ id: c.id, text: c.label, answers: [""] })),
    batch: 8,
  },
  plant: {
    about: `Each card is a stage of a coffee plant that stands for how long the person's longest relationship has lasted. It is only a loose hint about patience and staying power. Use only steady or loyal, with small positive weights (0.1 to 0.3), and nothing at all for the first two stages: a short relationship is never a bad sign. Return an empty list of tags where nothing fits. The answer is always "".`,
    cards: () => bank.plant.options.map((s) => ({ id: s.id, text: `${s.label} (${s.hint})`, answers: [""] })),
    batch: 5,
  },
};

const shape = z.object({
  cards: z.array(z.object({
    id: z.string(),
    answers: z.array(z.object({
      answer: z.string(),
      tags: z.array(z.object({ tag: z.string(), weight: z.number().min(-1).max(1), reason: z.string().trim().min(1).max(200) })).max(4),
    })),
  })),
});

// The same order as the app (lib/llm.ts): Gemma small, large, small, large, then Groq, then Gemini Flash.
const google = process.env.GEMINI_API_KEY && new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms * (0.7 + Math.random() * 0.6)));
async function askGoogle(model, prompt, timeout, fast) {
  const res = await google.models.generateContent({
    model,
    contents: prompt,
    config: { responseMimeType: "application/json", abortSignal: AbortSignal.timeout(timeout), ...(fast ? { thinkingConfig: { thinkingBudget: 0 } } : {}) },
  });
  const text = (res.candidates?.[0]?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  const json = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""));
  return shape.parse(Array.isArray(json) ? json[0] : json);
}
async function ask(prompt) {
  const small = process.env.GEMMA_MODEL || "gemma-4-26b-a4b-it";
  const large = process.env.GEMMA_LARGE_MODEL || "gemma-4-31b-it";
  for (const [i, model] of (google ? [small, large, small, large] : []).entries()) {
    try {
      const out = await askGoogle(model, prompt, 120_000);
      models.gemma++;
      return out;
    } catch (e) {
      console.error(`  Gemma (${model}):`, e.status ?? e.name);
      await sleep([2000, 4000, 8000][Math.min(i, 2)]);
    }
  }
  for (let attempt = 0; process.env.GROQ_API_KEY && attempt < 2; attempt++) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({ model: process.env.GROQ_MODEL || "openai/gpt-oss-120b", messages: [{ role: "user", content: prompt }], response_format: { type: "json_object" }, max_completion_tokens: 8000 }),
        signal: AbortSignal.timeout(60_000),
      });
      if (!res.ok) throw Object.assign(new Error("groq"), { status: res.status });
      models.groq++;
      return shape.parse(JSON.parse((await res.json()).choices[0].message.content));
    } catch (e) {
      console.error("  Groq:", e.status ?? e.name);
      if (e.status === 429) break; // over the limit: go straight to Flash
    }
  }
  for (let attempt = 0; google && attempt < 2; attempt++) {
    try {
      const out = await askGoogle(process.env.GEMINI_FLASH_MODEL || "gemini-flash-latest", prompt, 90_000, true);
      models.flash = (models.flash ?? 0) + 1;
      return out;
    } catch (e) {
      console.error("  Gemini Flash:", e.status ?? e.name);
      await sleep(3000);
    }
  }
  models.failed++;
  return null;
}

function save() {
  map.entries.sort((a, b) => (a.source + a.card_id + a.answer + a.tag < b.source + b.card_id + b.answer + b.tag ? -1 : 1));
  map.built_at = new Date().toISOString();
  writeFileSync(OUT, JSON.stringify(map, null, 1) + "\n");
}

// Every batch of every source, run a few at a time (the free tiers allow a handful of requests a minute).
const jobs = Object.entries(SOURCES).flatMap(([source, def]) => {
  const todo = def.cards().filter((c) => !done.has(`${source}:${c.id}`));
  console.log(`${source}: ${todo.length} cards to map`);
  return Array.from({ length: Math.ceil(todo.length / def.batch) }, (_, i) => ({ source, def, batch: todo.slice(i * def.batch, (i + 1) * def.batch) }));
});
let finished = 0;
async function worker() {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { source, def, batch } = job;
    const prompt = `${COMMON}\n\n${def.about}\n\nShape: {"cards": [{"id": string, "answers": [{"answer": string, "tags": [{"tag": string, "weight": number, "reason": string}]}]}]}\n\nCARDS:\n${JSON.stringify(batch)}`;
    const out = await ask(prompt);
    if (!out) continue;
    for (const card of out.cards) {
      const mine = batch.find((c) => c.id === card.id);
      if (!mine) continue;
      for (const { answer, tags } of card.answers) {
        const a = answer.split(" ")[0]; // "yes (reply ...)" -> "yes"
        for (const t of tags) {
          if (!TAG_IDS.has(t.tag) || t.weight === 0) { dropped++; continue; }
          if (source === "phone" && ["social_butterfly", "homebody", "planner", "go_with_the_flow"].includes(t.tag)) { dropped++; continue; }
          map.entries.push({ source, card_id: card.id, answer: a, tag: t.tag, weight: Math.round(t.weight * 100) / 100, reason: t.reason });
        }
      }
      done.add(`${source}:${card.id}`);
    }
    save();
    console.log(`  ${source}: batch done (${++finished} batches, ${jobs.length} left)`);
  }
}
await Promise.all(Array.from({ length: Number(process.env.MAP_WORKERS ?? 3) }, worker));
map.models = models;
save();
console.log(`done: ${map.entries.length} entries, ${dropped} unknown tags dropped`, models);
