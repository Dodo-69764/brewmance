import "server-only";

const num = (name: string, fallback: number) => {
  const raw = process.env[name]?.trim();
  const value = raw ? Number(raw) : fallback;
  if (!Number.isFinite(value)) throw new Error(`${name} must be a number`);
  return value;
};

export const config = {
  faceMatchThreshold: num("FACE_MATCH_THRESHOLD", 0.4),
  ageToleranceYears: num("AGE_TOLERANCE_YEARS", 5),
  matchMinScore: num("MATCH_MIN_SCORE", 0.1), // low for testing, so there is always someone to match. Raise once the algorithm is in
  matchCooldownHours: num("MATCH_COOLDOWN_HOURS", 24),
  /** Off while testing; must match require_photo_badge() in the database (migration 0006). */
  requirePhotoBadge: process.env.REQUIRE_PHOTO_BADGE === "true",
  matchExpiryHours: num("MATCH_EXPIRY_HOURS", 48),
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  gemmaModel: process.env.GEMMA_MODEL || "gemma-4-26b-a4b-it",
  /** Tried after the small Gemma, and again in the second round (lib/gemma.ts). */
  gemmaLargeModel: process.env.GEMMA_LARGE_MODEL || "gemma-4-31b-it",
  /** The last resort, after Groq, on the same Google key. */
  flashModel: process.env.GEMINI_FLASH_MODEL || "gemini-flash-latest",
  /** Chat replies only, after Gemini Flash, when OPENROUTER_API_KEY is set. Check the current free models on openrouter.ai. */
  openrouterModel: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
  promptVersion: process.env.PROMPT_VERSION || "p9",
};
