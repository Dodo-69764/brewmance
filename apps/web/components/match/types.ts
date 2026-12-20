// What GET /api/match and the match-run steps return (lib/matching/run.ts). Types only: safe in the browser.
import type { Mood, Outcome } from "@/lib/matching/rhythm";
import type { Reveal } from "@/lib/matching/reveal";
import type { Enums } from "@/lib/supabase/types";

export type RunView = { run_id: string | null; step: "none" | "scored" | "picked" | "done" | "waiting" | "failed"; started_at: string | null; live: boolean; traits: string[]; candidates: number; match_id: string | null; note?: string };
export type Trait = { tag: string; label: string; s: number };

export type MatchState = {
  status: Enums["user_status_t"];
  cooldown_until: string | null;
  /** On a break that hasn't ended yet. */
  cooling: boolean;
  is_judge: boolean;
  run: RunView | null;
  match: null | {
    id: string;
    status: Enums["match_status_t"];
    created_at: string;
    mine: Enums["match_response_t"] | null;
    theirs: Enums["match_response_t"] | null;
    reveal: Reveal | null;
    other: { name: string; age: number; city: string; is_demo: boolean; verified: boolean; photos: string[]; title: string; order: string; summary: string; talking_points: string[]; notes: { topic: string; text: string }[] };
    rhythm: { mine: Trait[]; theirs: Trait[]; weeks: [Mood[], Mood[]] | null; outcomes: Outcome[] } | null;
    has_brain: boolean;
  };
};
