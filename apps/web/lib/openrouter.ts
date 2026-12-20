import "server-only";
import { ZodError, type z } from "zod";
import { config } from "./config";

/** OpenRouter's free models, through its OpenAI-style API. Only used when OPENROUTER_API_KEY is set. Null if busy, over its limit or out of time. */
export async function openrouterJson<T>(schema: z.ZodType<T>, instructions: string, input: string, budgetMs: number): Promise<T | null> {
  const end = Date.now() + budgetMs;
  for (let attempt = 1; attempt <= 2 && Date.now() < end - 1000; attempt++) {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, "content-type": "application/json", "x-title": "Brewmance" },
        body: JSON.stringify({
          model: config.openrouterModel,
          messages: [{ role: "system", content: instructions }, { role: "user", content: input }],
          response_format: { type: "json_object" },
          max_tokens: 800,
        }),
        signal: AbortSignal.timeout(end - Date.now()),
      });
      if (!res.ok) {
        console.error(`OpenRouter attempt ${attempt} failed:`, res.status);
        return null;
      }
      const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const text = (body.choices?.[0]?.message?.content ?? "").replace(/^```(?:json)?\s*|\s*```$/g, "");
      return schema.parse(JSON.parse(text));
    } catch (e) {
      // Log the kind of failure only: the output can contain personal answers.
      console.error(`OpenRouter attempt ${attempt} failed:`, e instanceof Error ? e.name : "unknown error");
      if (!(e instanceof SyntaxError || e instanceof ZodError)) return null;
    }
  }
  return null;
}
