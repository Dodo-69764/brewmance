// The shared vocabulary of matching (docs/06-matching.md). Every card and answer drops some of
// these tags (the signal map), and every person ends up with a strength for each.
// Labels are public: they're shown on the reveal and the judges' brain view, so each one is
// framed so it reads as a good thing ("Relaxed about the small stuff", never "messy").
// The list is a starting point: add, rename or regroup freely, then rebuild the signal map.

export type TagGroup = "social" | "rhythm" | "heart" | "mind" | "drive" | "life";

export const TAGS = [
  // How they are with people
  { id: "social_butterfly", label: "Lights up a busy room", group: "social" },
  { id: "homebody", label: "Happiest at home", group: "social" },
  { id: "small_circle", label: "A small circle, held close", group: "social" },
  { id: "good_listener", label: "A great listener", group: "social" },
  { id: "expressive", label: "Says what they feel", group: "social" },
  { id: "playful", label: "Playful", group: "social" },
  { id: "witty", label: "Quick with a joke", group: "social" },
  { id: "calm", label: "A calm presence", group: "social" },
  { id: "host", label: "Brings people together", group: "social" },
  // How they run their days
  { id: "planner", label: "Plans ahead", group: "rhythm" },
  { id: "go_with_the_flow", label: "Goes with the flow", group: "rhythm" },
  { id: "reliable", label: "Shows up when they say", group: "rhythm" },
  { id: "tidy", label: "Likes things in their place", group: "rhythm" },
  { id: "relaxed", label: "Relaxed about the small stuff", group: "rhythm" },
  { id: "prepared", label: "Ready for anything", group: "rhythm" },
  // Heart
  { id: "warm", label: "Warm", group: "heart" },
  { id: "nurturing", label: "Looks after people", group: "heart" },
  { id: "generous", label: "Generous", group: "heart" },
  { id: "romantic", label: "A romantic", group: "heart" },
  { id: "sentimental", label: "Keeps the little memories", group: "heart" },
  { id: "affectionate", label: "Affectionate", group: "heart" },
  { id: "attentive", label: "Notices the little things", group: "heart" },
  { id: "open_hearted", label: "Open-hearted", group: "heart" },
  { id: "loyal", label: "Loyal", group: "heart" },
  { id: "honest", label: "Honest", group: "heart" },
  { id: "direct", label: "Says it straight", group: "heart" },
  { id: "gentle_in_conflict", label: "Gentle in a disagreement", group: "heart" },
  // Mind
  { id: "curious", label: "Curious about everything", group: "mind" },
  { id: "creative", label: "Creative", group: "mind" },
  { id: "practical", label: "Practical", group: "mind" },
  { id: "dreamer", label: "A big dreamer", group: "mind" },
  { id: "thoughtful", label: "Thinks things through", group: "mind" },
  { id: "head_first", label: "Leads with their head", group: "mind" },
  { id: "heart_first", label: "Leads with their heart", group: "mind" },
  { id: "storyteller", label: "Loves a good story", group: "mind" },
  // Drive
  { id: "ambitious", label: "Ambitious", group: "drive" },
  { id: "independent", label: "Independent", group: "drive" },
  { id: "steady", label: "Steady and patient", group: "drive" },
  { id: "thoughtful_with_money", label: "Thoughtful with money", group: "drive" },
  { id: "resourceful", label: "Resourceful", group: "drive" },
  // Life
  { id: "adventurous", label: "Up for an adventure", group: "life" },
  { id: "outdoorsy", label: "Happiest outdoors", group: "life" },
  { id: "foodie", label: "Lives to eat", group: "life" },
  { id: "music_lover", label: "Always has a song on", group: "life" },
  { id: "sporty", label: "Never says no to a game", group: "life" },
  { id: "family_first", label: "Family comes first", group: "life" },
  { id: "chai_person", label: "Never far from a cup of chai", group: "life" },
] as const satisfies readonly { id: string; label: string; group: TagGroup }[];

export type TagId = (typeof TAGS)[number]["id"];
export const TAG_IDS = TAGS.map((t) => t.id) as [TagId, ...TagId[]];
const LABELS: Record<string, string> = Object.fromEntries(TAGS.map((t) => [t.id, t.label]));
export const labelOf = (tag: string) => LABELS[tag] ?? tag;
export const isTag = (tag: string): tag is TagId => tag in LABELS;

/** What someone wants to receive, from the love coins (traits.love). Kept apart from the character tags. */
export const LOVE_KINDS = ["words", "surprise", "acts", "gifts", "time", "touch", "adventure", "family", "goals", "space"] as const;
export type LoveKind = (typeof LOVE_KINDS)[number];
