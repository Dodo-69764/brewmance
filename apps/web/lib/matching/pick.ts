// The AI pick (docs/06-matching.md): the AI chooses the final match from the code's shortlist.
// It sees only anonymous tickets A to E: top signals as warm labels, rhythm and the score parts.
// No names, photos, ids, religion or political text. It may only pick from the five; anything
// else, or no answer in time, and the code's top candidate is the match ("picked by code").
import { z } from "zod";
import type { PairScore } from "./score.ts";
import type { Signals } from "./signals.ts";
import { topTags } from "./signals.ts";
import { labelOf } from "./tags.ts";
import { PICK_BUDGET } from "./weights.ts";

/** askJson from lib/llm.ts, passed in so this file stays testable. */
/** Milliseconds for each provider, in the order they are tried. */
export type AiBudget = { gemmaMs: number; groqMs: number; flashMs: number };
export type Ask = <T>(schema: z.ZodType<T>, instructions: string, data: unknown, budget: AiBudget) => Promise<{ data: T; model: string } | null>;
export type PickResult = { pick: string; reasons: string[]; runner_up: string | null; by: string };

const TICKETS = ["A", "B", "C", "D", "E", "F", "G", "H"];

const PROMPT = `You are the matchmaker at Brewmance, an app that sets up first dates at coffee shops.
The app's code has already scored and filtered everyone. You get one person and a shortlist of up to five candidates, each on a ticket (A, B, C...), best score first.
For each candidate you get their strongest traits, how well their social rhythms fit (0-1), and the parts of the fit score from both sides.
Choose the candidate you believe this person would most enjoy a first coffee with. The score is a strong guide, but you may pick a lower one when the traits suggest a better conversation, a kinder fit, or complementary strengths.
Only choose from the tickets given. Reasons: 1 to 3 short, warm sentences about why these two would click, no numbers, no scores, nothing negative about anyone.
Return only JSON: {"pick": "A", "reasons": [string], "runner_up": "B" or null}`;

const schema = z.object({
  pick: z.string().trim().max(3),
  reasons: z.array(z.string().trim().min(3).max(240)).min(1).max(3),
  runner_up: z.string().trim().max(3).nullable().catch(null),
});

const r2 = (n: number) => Math.round(n * 100) / 100;
const traits = (s: Signals) => topTags(s.tags, 6).map((t) => ({ trait: labelOf(t), strength: s.tags[t].s }));

/** What the AI is shown. Kept separate so tests can check nothing private gets in. */
export function pickInput(me: Signals, candidates: { id: string; signals: Signals; pair: PairScore }[]) {
  return {
    person: { traits: traits(me), wants_in_a_partner: Object.entries(me.wants).filter(([, w]) => w > 0.2).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => labelOf(t)) },
    shortlist: candidates.map((c, i) => ({
      ticket: TICKETS[i],
      traits: traits(c.signals),
      rhythm: r2(c.pair.rhythm.score),
      fit_for_person: c.pair.mine.fit.parts,
      fit_for_candidate: c.pair.theirs.fit.parts,
      score: r2(c.pair.score),
    })),
  };
}

export async function aiPick(ask: Ask | null, me: Signals, candidates: { id: string; signals: Signals; pair: PairScore }[], budget: AiBudget = PICK_BUDGET): Promise<PickResult> {
  const fallback: PickResult = { pick: candidates[0].id, reasons: [], runner_up: candidates[1]?.id ?? null, by: "code" };
  // With one ticket there is nothing to choose: no AI call, the reveal still explains the match.
  if (!ask || candidates.length <= 1) return fallback;
  const tickets = candidates.slice(0, TICKETS.length);
  const answer = await ask(schema, PROMPT, pickInput(me, tickets), budget);
  return validatePick(answer, tickets) ?? fallback;
}

/** Accepts the AI's answer only if it names one of the tickets. */
export function validatePick(answer: { data: z.infer<typeof schema>; model: string } | null, candidates: { id: string }[]): PickResult | null {
  if (!answer) return null;
  const at = (ticket: string | null) => (ticket ? TICKETS.indexOf(ticket.toUpperCase()) : -1);
  const i = at(answer.data.pick);
  if (i < 0 || i >= candidates.length) return null;
  const j = at(answer.data.runner_up);
  return { pick: candidates[i].id, reasons: answer.data.reasons, runner_up: j >= 0 && j < candidates.length && j !== i ? candidates[j].id : null, by: answer.model };
}
