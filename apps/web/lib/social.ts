/** The three battery answers, as saved in `personalities.traits.battery`. */
export type Battery = { capacity: number; drain: number; recharge_hours: number };

/** Where the battery answers lean, from 0 (introvert) to 1 (extrovert). A big battery that drains slowly and refills fast leans out. Only 0.65 and up, or 0.4 and down, is a clear lean. */
export function batteryLean({ capacity, drain, recharge_hours }: Battery) {
  // 3 hours (a movie) counts as a full refill, a week away as none, on a log scale.
  const refill = 1 - Math.min(1, Math.max(0, Math.log(recharge_hours / 3) / Math.log(168 / 3)));
  return (0.5 * capacity) / 100 + (0.3 * (5 - drain)) / 4 + 0.2 * refill;
}

/** Kinds of introvert and extrovert. The list is the team's. "Anxious" is left out on purpose: it's close to a health guess, and a match can read this. */
export const SOCIAL_TYPES = {
  social_introvert: ["Social introvert", "You love your people in small circles, then you need time alone to recharge."],
  thinking_introvert: ["Thinking introvert", "You spend a lot of time in your own head, and think things through before you speak."],
  restrained_introvert: ["Restrained introvert", "You take your time to warm up, and you're worth the wait."],
  balanced: ["A bit of both", "Some days you want the party, some days the sofa."],
  sensory_extrovert: ["Sensory extrovert", "You come alive in busy rooms, doing things with your hands and feet."],
  ideas_extrovert: ["Ideas extrovert", "You think out loud, and bounce every idea off the people around you."],
} as const;
export type SocialType = keyof typeof SOCIAL_TYPES;
export const SOCIAL_TYPE_IDS = Object.keys(SOCIAL_TYPES) as [SocialType, ...SocialType[]];

/** Drops a type that contradicts the place on the line, so the profile never disagrees with itself. */
export function socialType(type: unknown, energy: number | null): SocialType | null {
  if (energy === null || !SOCIAL_TYPE_IDS.includes(type as SocialType)) return null;
  const t = type as SocialType;
  if (t.endsWith("introvert") ? energy > 50 : t.endsWith("extrovert") && energy < 50) return null;
  return t;
}

const PLAIN = {
  E: ["Extrovert", "People give you energy, and your battery keeps up with them."],
  I: ["Introvert", "You're at your best one to one, and quiet time is how you refill."],
  out: ["Social, but recharges alone", "You enjoy a busy room and often lead it, but your battery is small and you refill it on your own."],
  in: ["Quiet, but goes the distance", "You'd rather listen than lead, yet your battery is big and lasts longer than people expect."],
} as const;

/**
 * The headline on /me. Its side comes from the type shown next to it (the E or I), so the two can never disagree.
 * If the battery answers point the other way, it says both. The AI's finer kind is kept only when it's on the same side.
 */
export function socialLabel(type: string | null, battery: Battery | null, ai: SocialType | null): readonly [string, string] {
  const lean = battery && batteryLean(battery);
  const side = lean === null ? null : lean >= 0.65 ? "E" : lean <= 0.4 ? "I" : null;
  const letter = type?.[0] === "E" || type?.[0] === "I" ? type[0] : side;
  if (!letter) return SOCIAL_TYPES.balanced;
  if (side && side !== letter) return letter === "E" ? PLAIN.out : PLAIN.in;
  return ai && ai.endsWith(letter === "E" ? "extrovert" : "introvert") ? SOCIAL_TYPES[ai] : PLAIN[letter];
}
