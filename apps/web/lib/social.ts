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
