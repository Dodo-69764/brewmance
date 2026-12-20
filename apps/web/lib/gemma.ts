import "server-only";
import { ApiError, GoogleGenAI } from "@google/genai";
import { ZodError, type z } from "zod";
import { config } from "./config";

// Google's models on the free Gemini API key (docs/06-matching.md, "AI calls"):
// Gemma first, in the order the team chose: small, large, small, large. The free tier answers
// 503 (busy) within a second when it's overloaded and often answers the very next try, so the
// waits between tries are short and grow (about 1, 2 and 4 s) instead of a long fixed pause.
// Gemini Flash is the last resort in lib/llm.ts, after Groq.

const SMALL_TRY_MS = 35_000; // one try of the small model; it usually answers in 3-15 s
const LARGE_TRY_MS = 50_000; // the large one is slower (25-40 s when busy)
const BACKOFF_MS = [1_000, 2_000, 4_000];
const MIN_TRY_MS = 4_000; // not worth starting a try with less time than this

type Outcome<T> = { ok: true; data: T } | { ok: false; fatal: boolean; invalid: boolean };

// Two Google AI Studio keys: GEMINI_API_KEY first, GEMINI_API_KEY_2 (optional) as the backup.
// When Google refuses a key (429 over its quota, or 401/403), that key rests for a while and the
// same call goes straight to the other one. A 503 means the model is busy for everyone, so it
// doesn't switch keys. The resting state lives in memory, per server instance.
const KEY_REST_MS = 10 * 60_000;
const keyRestUntil = new Map<string, number>();
function geminiKeys() {
  const keys = [process.env.GEMINI_API_KEY, process.env.GEMINI_API_KEY_2].filter((k): k is string => !!k);
  const ready = keys.filter((k) => (keyRestUntil.get(k) ?? 0) < Date.now());
  return ready.length ? ready : keys; // every key resting: try them anyway
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** ±30% so many requests don't all retry at the same moment. */
const jitter = (ms: number) => Math.round(ms * (0.7 + Math.random() * 0.6));

/** One call to one model. Never throws: says whether it worked, and whether trying again could help. */
async function once<T>(model: string, schema: z.ZodType<T>, prompt: string, timeoutMs: number, label: string, fast = false): Promise<Outcome<T>> {
  const end = Date.now() + timeoutMs;
  const keys = geminiKeys();
  let last: Outcome<T> = { ok: false, invalid: false, fatal: true };
  for (const [i, key] of keys.entries()) {
    const left = end - Date.now();
    if (i > 0 && left < MIN_TRY_MS) break;
    const r = await onceWithKey(key, model, schema, prompt, left, keys.length > 1 ? `${label} [key ${i + 1}]` : label, fast);
    if (r.ok || !r.keyRefused) return r.ok ? r : { ok: false, invalid: r.invalid, fatal: r.fatal };
    keyRestUntil.set(key, Date.now() + KEY_REST_MS);
    last = { ok: false, invalid: r.invalid, fatal: r.fatal };
  }
  return last;
}

async function onceWithKey<T>(apiKey: string, model: string, schema: z.ZodType<T>, prompt: string, timeoutMs: number, label: string, fast: boolean): Promise<Outcome<T> & { keyRefused?: boolean }> {
  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        abortSignal: AbortSignal.timeout(timeoutMs),
        // Flash can skip its thinking step: these are short, well-defined JSON jobs.
        ...(fast ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
      },
    });
    // Gemma returns its reasoning as separate "thought" parts. Keep only the answer.
    const text = (res.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("");
    const json: unknown = JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""));
    return { ok: true, data: schema.parse(Array.isArray(json) && json.length === 1 ? json[0] : json) }; // it sometimes wraps the answer in a list
  } catch (e) {
    // Log the kind of failure only: the output can contain personal answers.
    const status = e instanceof ApiError ? e.status : undefined;
    console.error(`${label} failed:`, e instanceof Error ? e.name : "unknown error", status ?? "");
    const invalid = e instanceof SyntaxError || e instanceof ZodError;
    // A bad key or a bad request won't fix itself. Busy (503), over the limit (429) and timeouts might.
    return { ok: false, invalid, fatal: !!status && status !== 429 && status < 500, keyRefused: status === 429 || status === 401 || status === 403 };
  }
}

/** Asks Gemma for JSON matching the schema: small, large, small, large, within the budget. Null if none answered. */
/** `answered` hears which of the two Gemma models answered, so the stored row names the real model. */
export async function gemmaJson<T>(schema: z.ZodType<T>, instructions: string, input: string, budgetMs: number, answered?: (model: string) => void): Promise<T | null> {
  const end = Date.now() + budgetMs;
  const prompt = `${instructions}\n\n${input}`;
  const plan = [config.gemmaModel, config.gemmaLargeModel, config.gemmaModel, config.gemmaLargeModel];
  let invalid = 0;
  for (const [i, model] of plan.entries()) {
    const left = end - Date.now();
    if (left < MIN_TRY_MS) break;
    const r = await once(model, schema, prompt, Math.min(left, model === config.gemmaModel ? SMALL_TRY_MS : LARGE_TRY_MS), `Gemma try ${i + 1} (${model})`);
    if (r.ok) {
      answered?.(model);
      return r.data;
    }
    if (r.fatal) return null;
    if (r.invalid && ++invalid >= 2) return null; // the prompt itself is the problem: let the next provider try
    if (i < plan.length - 1) {
      const wait = jitter(BACKOFF_MS[Math.min(i, BACKOFF_MS.length - 1)]);
      if (end - Date.now() - wait < MIN_TRY_MS) break;
      await sleep(wait);
    }
  }
  return null;
}

/** The last resort, after Gemma and Groq: Gemini Flash on the same key. Two tries at most. */
export async function flashJson<T>(schema: z.ZodType<T>, instructions: string, input: string, budgetMs: number): Promise<T | null> {
  const end = Date.now() + budgetMs;
  const prompt = `${instructions}\n\n${input}`;
  for (let i = 1; i <= 2; i++) {
    const left = end - Date.now();
    if (left < MIN_TRY_MS) break;
    const r = await once(config.flashModel, schema, prompt, left, `Gemini Flash try ${i} (${config.flashModel})`, true);
    if (r.ok) return r.data;
    if (r.fatal) return null;
    if (i === 1) await sleep(jitter(1_500));
  }
  return null;
}
