import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { ZodError, type z } from "zod";
import { config } from "./config";

// The free tier is often overloaded for a few seconds, so keep trying within a time budget (docs/06).
const BUDGET_MS = 45_000; // Groq still has time to answer after this
const ATTEMPT_MS = 40_000;
const WAIT_MS = 5_000;
const INVALID_LIMIT = 2; // one retry on invalid output

/** Asks Gemma for JSON matching the schema, the first choice for every AI call. Returns null if it can't answer in time, so Groq can take over. */
export async function gemmaJson<T>(schema: z.ZodType<T>, instructions: string, input: string, budgetMs = BUDGET_MS): Promise<T | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const end = Date.now() + budgetMs;
  let invalid = 0;
  for (let attempt = 1; Date.now() < end; attempt++) {
    try {
      const res = await ai.models.generateContent({
        model: config.gemmaModel,
        contents: `${instructions}\n\n${input}`,
        config: { responseMimeType: "application/json", abortSignal: AbortSignal.timeout(Math.min(ATTEMPT_MS, end - Date.now())) },
      });
      // Gemma returns its reasoning as separate "thought" parts. Keep only the answer.
      const text = (res.candidates?.[0]?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? "")
        .join("");
      const json: unknown = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""));
      return schema.parse(Array.isArray(json) && json.length === 1 ? json[0] : json); // it sometimes wraps the answer in a list
    } catch (e) {
      // Log the kind of failure only: the output can contain personal answers.
      const status = e instanceof ApiError ? e.status : undefined;
      console.error(`Gemma attempt ${attempt} failed:`, e instanceof Error ? e.name : "unknown error", status ?? "");
      if (status && status !== 429 && status < 500) return null; // a bad key or request won't fix itself
      if (e instanceof SyntaxError || e instanceof ZodError) {
        if (++invalid >= INVALID_LIMIT) return null;
      } else if (Date.now() + WAIT_MS < end) {
        await new Promise((r) => setTimeout(r, WAIT_MS));
      } else return null;
    }
  }
  return null;
}
