import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError, must } from "./api";
import { cleanAnswer, loveTags } from "./answers";
import { config } from "./config";
import { INTRO_VERSION, type Note, retellTopics } from "./intro";
import { askJson } from "./llm";
import { signalMap } from "./matching/map";
import { indexMap, poolSignals, refineSignals, topTags, type Signals } from "./matching/signals.ts";
import { TAGS } from "./matching/tags.ts";
import { MAP_VERSION, REFINE_COUNT, REFINE_MAX } from "./matching/weights.ts";
import { embedText, MlUnavailable } from "./ml";
import { SOCIAL_TYPE_IDS, socialType } from "./social";
import { supabaseAdmin } from "./supabase/admin";

// The vibe profile and the AI's refinement of the person's signals, in one call to save quota
// (docs/06-matching.md, "AI refinement"). Bump PROMPT_VERSION whenever it changes.
const PROMPT = `You write "vibe profiles" for Brewmance, an app that sets up first dates at coffee shops.
You get one person's answers to playful questions: what they packed for a mystery trip and what they used in each scene, their perfect second date, how they spent 100 "love coins" on things a partner could do for them, what they call red and green flags, how they handle their phone at 9pm, their social battery (how big it is, how fast it drains around people, and how long they need to recharge), and a coffee plant whose stage stands for their longest relationship so far. Work out what their choices say about them, the way a perceptive friend would.

How to read the answers:
- Look at the picks as a set. What do they have in common? What kind of trip did this person imagine, and is it just for them or for a group?
- For example, headphones, a laptop and a power bank together suggest someone who enjoys their own company and likes being self-sufficient. Snacks for everyone, cards and a speaker suggest someone who brings people together.
- The scenes show how they act: who they think of first, and what they do when plans fall apart.
- Red and green flags show what they value in other people, and what they'd find hard. Each card names the trait it tests. Some cards show that trait and some show its opposite, so work out from the card and their verdict how much they value the trait.
- Love coins show how they like to be cared for. The fullest jars matter most, and an empty jar is a choice too. Say what it means for being with them, without listing the jars, mentioning coins or calling it a "love language".
- The phone game suggests a four-letter type, and the person may have changed it. Treat both as a soft hint and trust their own version more. Never write the letters, and never explain someone with them.
- The coffee plant is a loose hint about patience and staying power, nothing more. A young plant or a bean is never a bad sign. Never mention the plant, relationships, exes or anyone's past in what you write.
- If choices pull in different directions, that contrast is often the most interesting thing about them. Say it.
- These are light guesses from a game. Be confident but kind, never clinical. Present quieter traits as strengths: someone who likes time alone isn't lonely or antisocial.

Voice: a sharp, funny friend who notices things, not a horoscope. Write the way people talk: short sentences, everyday words, contractions, a little teasing, no dashes joining clauses. Make one observation, one gentle tease, and say what would be fun about sitting across from them. Say one thing they might not have noticed about themselves. Every person gets different cards, so react to what's unusual about this set. Never open with "You're the kind of person", "You're the type" or "You have a", and don't lean on the words adventure, cosy, balance, vibe or journey.

Write:
- "title": a playful nickname for them, 2 to 5 words, under 40 characters, specific enough that a friend would laugh and agree. For example "Captain of the Slow Morning" or "Unofficial Minister of Snacks". Never copy these examples, and never mock them.
- "order": the coffee shop order that suits their personality and why, in one line under 110 characters. For example "A cortado: small, strong and gone before anyone asks for a sip." Non-alcoholic, and never copy the example.
- "summary": 2 or 3 sentences in the second person ("You..."), under 400 characters. Describe the person, not their list: mention at most one item they picked, and only if it makes a point. Avoid lines that would suit anybody, such as "you know what you like" or "you're easy company".
- "social_energy": a whole number from 0 (very introverted) to 100 (very extroverted). Start from the social battery: a small one that drains quickly is introverted, a big one that hardly drains is extroverted, and needing a long getaway to recharge leans introverted. Let the other answers shift it a little.
- "social_type": the one that fits best, or null if you can't tell:
  "social_introvert": likes people and small circles, but gets drained and needs time alone.
  "thinking_introvert": spends lots of energy in their inner world, and thinks before speaking.
  "restrained_introvert": cautious, slower to warm up, takes a measured pace.
  "balanced": social_energy is between 40 and 60 and neither side is clear.
  "sensory_extrovert": loves busy rooms, hands-on experiences and physical activity.
  "ideas_extrovert": thrives on thinking out loud, debating and bouncing ideas off a group.
  An introvert type needs social_energy of 50 or less, an extrovert type 50 or more.
- "adjustments": the app's code has already turned each answer into signals (the last item of the input, tag: strength out of 100). Code reads one answer at a time, so it misses what only a combination shows, for example headphones, a journal and a green flag for "stays friends with their ex" together. Return up to ${REFINE_COUNT} adjustments where the answers TOGETHER say more or less than the code found: {"tag": one of the tag ids below, "change": a whole number from -${REFINE_MAX} to ${REFINE_MAX}, "reason": one short line}. Return an empty list if the signals already look right. Tag ids: ${TAGS.map((t) => t.id).join(", ")}.
- "talking_points": exactly 3 questions a date could ask them, each natural, short and under 90 characters. Each must lead somewhere new that fits their personality. Never repeat the questions they were asked, never ask what they packed or why, never ask for a favourite film, an opinion they'd defend or a "hill to die on", and don't just hand their topic back to them.

Rules:
- Use only what the answers suggest. Don't guess age, gender, religion, ethnicity, health, politics, job or income.
- Never state or hint at their political views or side, and never mention causes, activism or justice. A match may read this.
- Never guess about past relationships or how much experience they have.
- Leave out names, contact details and anything rude or sexual.
- Use plain, warm English.

Before you answer, check your draft:
- The summary names no more than one thing they picked or wrote about. If it names more, rewrite it around what those things have in common.
- It sounds like a friend talking, not a list of habits.
- No talking point mentions anything they picked or wrote about.
Return only JSON: {"title": string, "order": string, "summary": string, "social_energy": number, "social_type": string or null, "adjustments": [{"tag": string, "change": number, "reason": string}], "talking_points": [string, string, string]}`;

const vibe = z.object({
  title: z.string().trim().min(3).max(60),
  order: z.string().trim().min(5).max(160),
  summary: z.string().trim().min(20).max(700),
  social_energy: z.number().int().min(0).max(100).nullable(),
  social_type: z.enum(SOCIAL_TYPE_IDS).nullable().catch(null),
  talking_points: z.array(z.string().trim().min(1).max(120)).length(3),
  // Lenient: a bad adjustment list is dropped, never the whole profile. refineSignals checks and clamps each one.
  adjustments: z.array(z.object({ tag: z.string(), change: z.number(), reason: z.string().trim().min(1).max(200) })).max(12).catch([]),
});
type Vibe = z.infer<typeof vibe>;

const TEMPLATE = "template";

/** Saved when no AI model can answer. We say so instead of inventing insights, and the profile page offers a retry. */
const BREWING: Vibe = { title: "", order: "", summary: "Your vibe profile is still brewing.", social_energy: null, social_type: null, talking_points: [], adjustments: [] };

/** Builds or reuses a user's vibe profile. Calls the AI only if the answers or prompt changed. */
export async function buildPersonality(userId: string) {
  const db = supabaseAdmin();
  const [questions, rows, saved, map] = await Promise.all([
    db.from("question_bank").select("*").eq("active", true).order("id").then(must),
    db.from("answers").select("question_id, value").eq("user_id", userId).then(must),
    db.from("personalities").select("*").eq("user_id", userId).maybeSingle().then(must),
    signalMap().catch(() => indexMap([])),
  ]);
  const answers = questions!.map((q) => cleanAnswer(q, rows!.find((r) => r.question_id === q.id)?.value));
  if (!answers.length || !answers.every((a) => a !== null))
    throw new ApiError(400, "Please answer every question first");

  // Only what the AI reads. Moving the coffee plant slider shouldn't spend another AI call.
  const read = answers.filter((a) => a.labels.length);
  // The map version is part of the hash: a new signal map means new signals.
  const answers_hash = createHash("sha256")
    .update(JSON.stringify([MAP_VERSION, read.map(({ id, version, value }) => ({ id, version, value }))]))
    .digest("hex");
  const fresh =
    saved?.answers_hash === answers_hash &&
    saved.prompt_version === config.promptVersion &&
    saved.llm_model !== TEMPLATE &&
    saved.signals !== null;

  // Signals, pooled in code from the signal map. The AI refines them in the same call as the vibe profile.
  const byKind = Object.fromEntries(questions!.map((q, i) => [q.kind, answers[i]!.value]));
  const pooled = poolSignals(byKind, Object.fromEntries(questions!.map((q) => [q.kind, q])), map);
  const seen = topTags(pooled.tags, 14).map((t) => `${t}: ${pooled.tags[t].s}`);

  // The topic tabs are retold for their match, separately, so editing them never rebuilds the vibe profile.
  const topicsQ = questions!.find((q) => q.kind === "tabs");
  const topics = topicsQ ? ((answers[questions!.indexOf(topicsQ)]?.value ?? []) as [string, string, string][]) : [];
  const intro_hash = createHash("sha256").update(JSON.stringify([INTRO_VERSION, topics])).digest("hex");
  const old = (saved?.traits as { intro?: { hash: string; notes: Note[] } } | null)?.intro;
  const introFresh = old?.hash === intro_hash && old.notes.length > 0;

  let row = saved;
  const [made, notes] = await Promise.all([
    fresh ? null : askJson(vibe, PROMPT, [...read.map((a) => ({ question: a.prompt, answer: a.labels })), { question: "Signals the app's code found (tag: strength out of 100)", answer: seen }]),
    introFresh || !topics.length ? null : retellTopics(topics.map(([topic, question, answer]) => ({ topic, question, answer }))),
  ]);
  // A failed retelling is left empty and tried again next time, rather than showing an old one.
  const intro = introFresh ? old : notes ? { hash: intro_hash, notes } : null;
  // If only the prompt changed and the AI is down, the older real profile still fits these answers.
  const keep = fresh || (!made && saved?.answers_hash === answers_hash && saved.llm_model !== TEMPLATE);
  if (!row || !keep) {
    const { title, order, summary, social_energy, social_type, talking_points, adjustments } = made?.data ?? BREWING;
    // For the matching algorithm: the phone game's guess, and the type they settled on.
    const phone = answers[questions!.findIndex((q) => q.kind === "phone")]?.value as { type: string; guess: string } | undefined;
    const personality_type = phone ? { chosen: phone.type, guess: phone.guess } : null;
    const bat = answers[questions!.findIndex((q) => q.kind === "battery")]?.value as [number, number, number] | undefined;
    // For matching and the profile page: the three battery answers together.
    const battery = bat ? { capacity: bat[0], drain: bat[1], recharge_hours: bat[2] } : null;
    const coins = questions!.find((q) => q.kind === "coins");
    const love = coins ? loveTags(coins, rows!.find((r) => r.question_id === coins.id)?.value) : null;
    // No signals for the placeholder profile: matching skips it until the AI has answered.
    const signals: Signals | null = made ? refineSignals(pooled, adjustments, social_energy, bat) : null;
    // Saved before embedding, so a sleeping ML service never costs a second AI call.
    const fields = {
      user_id: userId,
      summary,
      traits: { title, order, social_energy, social_type: socialType(social_type, social_energy), personality_type, battery, love, talking_points, intro },
      embedding: null,
      signals,
      answers_hash,
      prompt_version: config.promptVersion,
      llm_model: made?.model ?? TEMPLATE,
      embed_model: "pending",
    };
    let saved = await db.from("personalities").upsert(fields).select("*").single();
    // If the database is behind the code (migration 0006 missing), never lose the profile over it.
    if (saved.error?.code === "PGRST204" && saved.error.message.includes("signals")) {
      console.error("personalities.signals is missing: apply supabase/migrations/0006_matching_v1.sql. Saving without signals.");
      saved = await db.from("personalities").upsert({ ...fields, signals: undefined }).select("*").single();
    }
    row = must(saved)!;
  } else if (JSON.stringify((row.traits as { intro?: unknown }).intro ?? null) !== JSON.stringify(intro)) {
    row = must(await db.from("personalities").update({ traits: { ...(row.traits as object), intro } }).eq("user_id", userId).select("*").single())!;
  }

  const ready = row.llm_model !== TEMPLATE;
  // Never embed the placeholder: matching would compare people on text that isn't about them.
  if (ready && !row.embedding) {
    try {
      const { embedding, model } = await embedText(row.summary);
      must(
        await db
          .from("personalities")
          .update({ embedding: JSON.stringify(embedding), embed_model: model })
          .eq("user_id", userId)
          .eq("answers_hash", answers_hash),
      );
    } catch (e) {
      // Only matching needs the embedding. The next call fills it in.
      if (!(e instanceof MlUnavailable)) throw e;
      console.error("ML service:", e.message);
    }
  }
  return { ready, summary: row.summary, traits: row.traits };
}
