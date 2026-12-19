import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { ApiError, must } from "./api";
import { cleanAnswer, type CleanAnswer } from "./answers";
import { config } from "./config";
import { gemmaJson } from "./gemma";
import { embedText, MlUnavailable } from "./ml";
import { supabaseAdmin } from "./supabase/admin";

// Placeholder prompt. The team designs the real one, with a trait schema, in the
// algorithm session (docs/11). Bump PROMPT_VERSION whenever it changes.
const PROMPT = `You write short "vibe profiles" for Brewmance, an app that sets up first dates at coffee shops.
From one person's answers to playful questions, write how they come across.
Rules:
- "summary": 2 or 3 warm, specific sentences in the second person ("You..."), under 400 characters.
- "talking_points": exactly 3 things they would enjoy talking about, each under 60 characters.
- Use only what the answers suggest. Don't guess age, gender, religion, ethnicity, health, politics or income.
- Leave out names, contact details and anything rude or sexual.
Return only JSON: {"summary": string, "talking_points": [string, string, string]}`;

const vibe = z.object({
  summary: z.string().trim().min(20).max(700),
  talking_points: z.array(z.string().trim().min(1).max(120)).length(3),
});
type Vibe = z.infer<typeof vibe>;

const TEMPLATE = "template";

/** Used only when Gemma is unavailable. Replaced the next time the answers are submitted. */
function template(answers: CleanAnswer[]): Vibe {
  const picks = answers.filter((a) => Array.isArray(a.value)).flatMap((a) => a.labels);
  const seen = picks.length ? ` You'd bring ${picks.slice(0, 3).join(", ").toLowerCase()} along for the ride.` : "";
  return {
    summary: `You know what you like and you're happy to share it.${seen} You'd make easy company over a coffee.`,
    talking_points: ["What you'd pack for a mystery trip", "A topic you could talk about for an hour", "Your usual coffee order"],
  };
}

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
  if (!row || !fresh) {
    const made = await gemmaJson(vibe, PROMPT, answers.map((a) => ({ question: a.prompt, answer: a.labels })));
    const { summary, talking_points } = made ?? template(answers);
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

  if (!row.embedding) {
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
  return { summary: row.summary, traits: row.traits };
}
