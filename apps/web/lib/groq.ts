import "server-only";
import { ZodError, type z } from "zod";
import { config } from "./config";

const BUDGET_MS = 24_000;
const ATTEMPTS = 2; // one retry, for invalid output only

// Two Groq keys: GROQ_API_KEY first, GROQ_API_KEY_2 (optional) as the backup. When Groq refuses a
// key (429 over its limit, or 401/403), that key rests for a while and the same call goes straight
// to the other one. The resting state lives in memory, per server instance.
const KEY_REST_MS = 10 * 60_000;
const keyRestUntil = new Map<string, number>();
function groqKeys() {
  const keys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2].filter((k): k is string => !!k);
  const ready = keys.filter((k) => (keyRestUntil.get(k) ?? 0) < Date.now());
  return ready.length ? ready : keys; // every key resting: try them anyway
}

/** The backup model. Asks Groq for JSON matching the schema, and returns null if it's busy, over its limit or out of time. */
export async function groqJson<T>(schema: z.ZodType<T>, instructions: string, input: string, budgetMs = BUDGET_MS): Promise<T | null> {
  const end = Date.now() + budgetMs;
  const keys = groqKeys();
  let k = 0;
  for (let attempt = 1; attempt <= ATTEMPTS && Date.now() < end - 1000; attempt++) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${keys[k]}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: config.groqModel,
          messages: [{ role: "system", content: instructions }, { role: "user", content: input }],
          response_format: { type: "json_object" },
          max_completion_tokens: 3000,
        }),
        signal: AbortSignal.timeout(end - Date.now()),
      });
      if (!res.ok) {
        console.error(`Groq attempt ${attempt} failed:`, res.status);
        if (res.status === 400) continue; // Groq answers 400 when the model wrote broken JSON
        if ((res.status === 429 || res.status === 401 || res.status === 403) && k + 1 < keys.length) {
          keyRestUntil.set(keys[k], Date.now() + KEY_REST_MS);
          k++;
          attempt--; // switching keys isn't a retry
          continue;
        }
        return null;
      }
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      return schema.parse(JSON.parse(body.choices?.[0]?.message?.content ?? ""));
    } catch (e) {
      // Log the kind of failure only: the output can contain personal answers.
      console.error(`Groq attempt ${attempt} failed:`, e instanceof Error ? e.name : "unknown error");
      if (!(e instanceof SyntaxError || e instanceof ZodError)) return null;
    }
  }
  return null;
}
