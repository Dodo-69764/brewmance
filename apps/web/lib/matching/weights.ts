// Every weight and constant in matching, in one place (docs/06-matching.md).
// ALL OF THESE ARE STARTING GUESSES. Tune them against the demo profiles and real feedback,
// and note each change and why in docs/06 and docs/CHANGELOG.md. Bump ALGO_VERSION when the
// scoring changes, so old breakdowns can be told apart.

export const ALGO_VERSION = "v1";
export const MAP_VERSION = "m1";

// ---- Pooling signals (signals.ts) --------------------------------------------------------
/** Within one game, each further answer for the same tag counts this much less than the one before. */
export const SAME_GAME_DECAY = 0.6;
/** How much the opposite direction cancels: 1 = fully, 0 = not at all. */
export const CANCEL = 0.7;
/** How sure we are of a tag, by how many games backed it. One game alone is a weak but real signal. */
export const CONFIDENCE = [0, 0.6, 0.85, 1] as const;
/** The battery and phone game are answered directly, so they count for more than quirky picks. */
export const GAME_WEIGHT: Record<string, number> = {
  briefcase: 0.7,
  scenes: 0.8,
  phone: 0.9,
  phone_scores: 1,
  battery: 1,
  second_date: 0.6,
  plant: 0.4,
  flags: 0.5,
  jars: 0.5,
};
/** The plant is a loose hint only: never negative, never strong. */
export const PLANT_MAX = 0.3;
/** The AI's refinement may move a tag by at most this much (0-100 scale), and make at most this many changes. */
export const REFINE_MAX = 20;
export const REFINE_COUNT = 6;

// ---- Rhythm (rhythm.ts) ------------------------------------------------------------------
export const RUNS = 50;
export const TANK_BASE = 40;
export const TANK_PER_CAPACITY = 0.6;
/** Energy one outing costs, by drain speed 1 to 5. */
export const DRAIN_COST = [15, 25, 35, 45, 60] as const;
/** Below this share of the tank, they need a night in. */
export const NEED_IN_BELOW = 0.25;
export const START_FULLNESS = 0.8;
/** How much each part of the day pulls people out: morning, afternoon, evening, night. Weekends pull more. */
export const SLOT_WEIGHT = [0.3, 0.5, 0.9, 0.6] as const;
export const WEEKEND_BOOST = 1.3;
export const WEEKEND_DAYS = [5, 6] as const; // Saturday and Sunday, counting Monday as 0
/** Points for each slot of the shared week. */
export const SLOT_POINTS = {
  both_out: 1.2,
  cover: 1, // one needs a night in, the other is easy either way
  out_easy: 0.75,
  both_easy: 0.5,
  clash: -1, // one needs in, the other wants out
  crash: -2, // both need in
} as const;
/** How the inputs blend. Missing parts are left out and the rest scaled up. */
export const SOCIAL_DESIRE = { phone: 0.5, battery: 0.3, ai: 0.2 } as const;
export const REGULARITY = { phone: 0.6, signals: 0.4 } as const;

// ---- Fit (fit.ts) ------------------------------------------------------------------------
export const FIT = { shared: 0.35, values: 0.25, love: 0.2, opposites: 0.1, energy: 0.1 } as const;
/** In "values", how hard a strong red-flag trait counts against them. */
export const RED_FLAG_PENALTY = 0.5;
/** Who tends to give each kind of love (the love coins), from their tags. */
export const GIVES: Record<string, string[]> = {
  words: ["expressive", "romantic", "warm"],
  surprise: ["playful", "romantic", "go_with_the_flow"],
  acts: ["nurturing", "practical", "attentive", "resourceful"],
  gifts: ["generous", "sentimental", "attentive"],
  time: ["good_listener", "loyal", "homebody", "attentive"],
  touch: ["affectionate", "warm"],
  adventure: ["adventurous", "outdoorsy", "curious"],
  family: ["family_first", "nurturing", "host"],
  goals: ["ambitious", "planner", "reliable"],
  space: ["independent", "calm", "relaxed"],
};
/** Good opposites: pairs that complement each other, and how much. Short and easy to edit. */
export const OPPOSITES: [string, string, number][] = [
  ["good_listener", "expressive", 1],
  ["calm", "playful", 0.7],
  ["planner", "go_with_the_flow", 0.5],
  ["practical", "dreamer", 0.6],
  ["head_first", "heart_first", 0.5],
  ["host", "small_circle", 0.4],
];
/** How lively each second date is, from 0 (calm) to 1 (lively). */
export const DATE_ENERGY: Record<string, number> = {
  sunset: 0.15, stars: 0.2, movie: 0.3, cooking: 0.45, drive: 0.5, boat: 0.6, beach: 0.7, street_food: 0.85,
};
/** In the energy part: how much is the second date, and how much the vibe summaries' embeddings. */
export const ENERGY_SPLIT = { date: 0.5, summary: 0.5 } as const;
/** Summary embeddings of two people sit roughly in this range; it's stretched to 0-1. */
export const SUMMARY_RANGE = [0.45, 0.9] as const;

// ---- Score and shortlist (score.ts, shortlist.ts) ------------------------------------------
export const SCORE = { rhythm: 0.4, fit: 0.6 } as const;
export const SHORTLIST = 5;
/** Two scores this close count as a tie, and whoever waited longer goes first. */
export const TIE = 0.02;

// ---- Time limits (run.ts, pick.ts, reveal.ts) ---------------------------------------------
// Gemma, then Groq, then Gemini Flash. Both steps together stay inside the 90 seconds.
export const PICK_BUDGET = { gemmaMs: 25_000, groqMs: 8_000, flashMs: 8_000 };
export const REVEAL_BUDGET = { gemmaMs: 25_000, groqMs: 8_000, flashMs: 8_000 };
/** After this, the run finishes with the code's pick and template reveal. */
export const RUN_SOFT_LIMIT_MS = 90_000;
