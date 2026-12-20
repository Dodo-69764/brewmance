// The shortlist: everyone at or above MATCH_MIN_SCORE, best first, the top five kept.
// Fairness rule for now: if two scores are within TIE of each other, whoever has waited longer goes first.
import { SHORTLIST, TIE } from "./weights.ts";

export type Scored = { id: string; score: number; waitingSince: string | null };

export function shortlist<T extends Scored>(scored: T[], minScore: number, size = SHORTLIST): T[] {
  const waited = (s: Scored) => (s.waitingSince ? Date.parse(s.waitingSince) : Infinity);
  const list = scored.filter((s) => s.score >= minScore).sort((a, b) => b.score - a.score || waited(a) - waited(b) || (a.id < b.id ? -1 : 1));
  // Move someone up past anyone they're tied with who arrived after them. Stable and repeatable.
  for (let i = 1; i < list.length; i++) {
    for (let j = i; j > 0 && list[j - 1].score - list[j].score <= TIE && waited(list[j]) < waited(list[j - 1]); j--) {
      [list[j - 1], list[j]] = [list[j], list[j - 1]];
    }
  }
  return list.slice(0, size);
}
