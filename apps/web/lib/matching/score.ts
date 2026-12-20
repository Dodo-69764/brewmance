// The score of a pair (docs/06-matching.md, "The score"). Plain code, fast and repeatable.
// score(A, B) = 0.4 × rhythm + 0.6 × fit(A, B), worked out from both sides, and the LOWER one is
// kept, so nobody gets a match that only works for the other person.
import { fit, type FitResult, type Person } from "./fit.ts";
import { rhythmScore, type RhythmResult } from "./rhythm.ts";
import { SCORE } from "./weights.ts";

export type PairScore = {
  score: number;
  rhythm: RhythmResult;
  /** From the user's side (how well the candidate suits them) and from the candidate's. */
  mine: { score: number; fit: FitResult };
  theirs: { score: number; fit: FitResult };
  kept: "mine" | "theirs";
};

const r3 = (n: number) => Math.round(n * 1000) / 1000;

export function scorePair(me: Person, them: Person): PairScore {
  const rhythm = rhythmScore({ id: me.id, rhythm: me.signals.rhythm }, { id: them.id, rhythm: them.signals.rhythm });
  const a = fit(me, them);
  const b = fit(them, me);
  const mine = r3(SCORE.rhythm * rhythm.score + SCORE.fit * a.fit);
  const theirs = r3(SCORE.rhythm * rhythm.score + SCORE.fit * b.fit);
  return { score: Math.min(mine, theirs), rhythm, mine: { score: mine, fit: a }, theirs: { score: theirs, fit: b }, kept: mine <= theirs ? "mine" : "theirs" };
}
