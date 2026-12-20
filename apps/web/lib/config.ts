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
  matchExpiryHours: num("MATCH_EXPIRY_HOURS", 48),
  groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
  gemmaModel: process.env.GEMMA_MODEL || "gemma-4-26b-a4b-it",
  promptVersion: process.env.PROMPT_VERSION || "p8",
};
