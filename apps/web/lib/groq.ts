import "server-only";
import { ZodError, type z } from "zod";
import { config } from "./config";

const ATTEMPT_MS = 12_000;
const ATTEMPTS = 2; // one retry, for invalid output only

/** Asks Groq for JSON matching the schema. Returns null straight away if it's busy or over its limit, so Gemma can take over. */
export async function groqJson<T>(schema: z.ZodType<T>, instructions: string, input: string): Promise<T | null> {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
        body: JSON.stringify({
          model: config.groqModel,
          messages: [{ role: "system", content: instructions }, { role: "user", content: input }],
          response_format: { type: "json_object" },
          max_completion_tokens: 3000,
        }),
        signal: AbortSignal.timeout(ATTEMPT_MS),
      });
      if (!res.ok) {
        console.error(`Groq attempt ${attempt} failed:`, res.status);
        if (res.status === 400) continue; // Groq answers 400 when the model wrote broken JSON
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
