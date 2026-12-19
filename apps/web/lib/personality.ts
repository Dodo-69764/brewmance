import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError, must } from "./api";
import { cleanAnswer } from "./answers";
import { config } from "./config";
import { gemmaJson } from "./gemma";
import { embedText, MlUnavailable } from "./ml";
import { supabaseAdmin } from "./supabase/admin";

// Placeholder prompt. The team designs the real one, with a trait schema, in the
// algorithm session (docs/11). Bump PROMPT_VERSION whenever it changes.
const PROMPT = `You write "vibe profiles" for Brewmance, an app that sets up first dates at coffee shops.
You get one person's answers to playful questions. Work out what their choices say about them, the way a perceptive friend would.

How to read the answers:
- Look at the picks as a set. What do they have in common? What kind of trip did this person imagine, and is it just for them or for a group?
- For example, headphones, a laptop and a power bank together suggest someone who enjoys their own company and likes being self-sufficient. Snacks for everyone, cards and a speaker suggest someone who brings people together.
- If choices pull in different directions, that contrast is often the most interesting thing about them. Say it.
- These are light guesses from a game. Be confident but kind, never clinical. Present quieter traits as strengths: someone who likes time alone isn't lonely or antisocial.

Write:
- "summary": 2 or 3 sentences in the second person ("You..."), under 400 characters. Describe the person, not their list: mention at most one item they picked, and only if it makes a point. Avoid lines that would suit anybody, such as "you know what you like" or "you're easy company".
- "talking_points": exactly 3 questions a date could ask them, each natural, short and under 90 characters. Each must lead somewhere new that fits their personality. Never repeat the questions they were asked, never ask what they packed or why, and don't just hand their topic back to them.

Rules:
- Use only what the answers suggest. Don't guess age, gender, religion, ethnicity, health, politics, job or income.
- Leave out names, contact details and anything rude or sexual.
- Use plain, warm English.
Return only JSON: {"summary": string, "talking_points": [string, string, string]}`;

const vibe = z.object({
  summary: z.string().trim().min(20).max(700),
  talking_points: z.array(z.string().trim().min(1).max(120)).length(3),
});
type Vibe = z.infer<typeof vibe>;

const TEMPLATE = "template";

/** Saved when Gemma is unavailable. We say so instead of inventing insights, and the profile page offers a retry. */
const BREWING: Vibe = { summary: "Your vibe profile is still brewing.", talking_points: [] };

/** Builds or reuses a user's vibe profile. Calls Gemma only if the answers or prompt changed. */
export async function buildPersonality(userId: string) {
  const db = supabaseAdmin();
  const [questions, rows, saved] = await Promise.all([
    db.from("question_bank").select("*").eq("active", true).order("id").then(must),
    db.from("answers").select("question_id, value").eq("user_id", userId).then(must),
    db.from("personalities").select("*").eq("user_id", userId).maybeSingle().then(must),
  ]);
  const answers = questions!.map((q) => cleanAnswer(q, rows!.find((r) => r.question_id === q.id)?.value));
  if (!answers.length || !answers.every((a) => a !== null))
    throw new ApiError(400, "Please answer every question first");

  const answers_hash = createHash("sha256")
    .update(JSON.stringify(answers.map(({ id, version, value }) => ({ id, version, value }))))
    .digest("hex");
  const fresh =
    saved?.answers_hash === answers_hash &&
    saved.prompt_version === config.promptVersion &&
    saved.llm_model !== TEMPLATE;

  let row = saved;
  let made: Vibe | null = null;
  if (!fresh) made = await gemmaJson(vibe, PROMPT, answers.map((a) => ({ question: a.prompt, answer: a.labels })));
  // If only the prompt changed and Gemma is down, the older real profile still fits these answers.
  const keep = fresh || (!made && saved?.answers_hash === answers_hash && saved.llm_model !== TEMPLATE);
  if (!row || !keep) {
    const { summary, talking_points } = made ?? BREWING;
    // Saved before embedding, so a sleeping ML service never costs a second Gemma call.
    row = must(
      await db
        .from("personalities")
        .upsert({
          user_id: userId,
          summary,
          traits: { talking_points },
          embedding: null,
          answers_hash,
          prompt_version: config.promptVersion,
          llm_model: made ? config.gemmaModel : TEMPLATE,
          embed_model: "pending",
        })
        .select("*")
        .single(),
    )!;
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
