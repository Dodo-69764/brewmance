import "server-only";
// The plumbing of matching (docs/06-matching.md, "Run-matching procedure").
// One press of "Find my match" is split into three short steps the page calls one after another,
// so no request runs long on Vercel Hobby:
//   1. start:  gate (SQL) + signals + rhythm + fit + score + shortlist   (plain code, a second or two)
//   2. pick:   the AI picks from the shortlist, then create_match()         (Gemma 25 s, then Groq 15 s)
//   3. reveal: the AI writes the reveal once                               (Gemma 25 s, then Groq 15 s)
// Past 90 seconds every step finishes with code instead (the code's pick, the template reveal).
import { ApiError, must } from "../api";
import { type Note, type Option, type Question } from "../answers";
import { ageFromDob } from "../basics";
import { config } from "../config";
import { askJson } from "../llm";
import { listPhotos } from "../photos";
import type { Json } from "../supabase/types";
import { supabaseAdmin } from "../supabase/admin";
import { buildBreakdown, type Breakdown, type CardLabel } from "./breakdown.ts";
import type { Person } from "./fit.ts";
import { type AiBudget, aiPick, type Ask } from "./pick.ts";
import { type Reveal, writeReveal } from "./reveal.ts";
import { scorePair } from "./score.ts";
import { shortlist } from "./shortlist.ts";
import { type Signals, topTags } from "./signals.ts";
import { labelOf } from "./tags.ts";
import { STALE_VIBE } from "./messages.ts";
import { ALGO_VERSION, PICK_BUDGET, REVEAL_BUDGET, RUN_SOFT_LIMIT_MS } from "./weights.ts";

type Db = ReturnType<typeof supabaseAdmin>;
type Trigger = "signup" | "rejection" | "bad_date" | "cooldown_over" | "expired" | "manual";
type RunState = { shortlist: { id: string; score: number }[]; timings: Record<string, number>; traits: string[]; note?: string; pick_claim?: string; reveal_claim?: string };
type Run = NonNullable<Awaited<ReturnType<typeof loadRun>>>;
export type RunView = { run_id: string | null; step: string; started_at: string | null; /** Still going: picked up again after a refresh. */ live: boolean; traits: string[]; candidates: number; match_id: string | null; note?: string };

const ACTIVE = ["proposed", "accepted", "booked"] as const;
const ask: Ask = (schema, instructions, data, budget) => askJson(schema, instructions, data, budget);

/** Loads people the way matching sees them. */
async function people(db: Db, ids: string[]) {
  const [profiles, personalities] = await Promise.all([
    db.from("profiles").select("id, display_name, is_demo, is_judge, waiting_since").in("id", ids).then(must),
    db.from("personalities").select("user_id, summary, traits, signals, embedding").in("user_id", ids).then(must),
  ]);
  return new Map(
    personalities!.filter((p) => p.signals).map((p) => {
      const profile = profiles!.find((x) => x.id === p.user_id)!;
      const person: Person & { name: string; isDemo: boolean; waitingSince: string | null; summary: string } = {
        id: p.user_id,
        signals: p.signals as unknown as Signals,
        embedding: p.embedding ? (JSON.parse(p.embedding) as number[]) : null,
        name: profile.display_name,
        isDemo: profile.is_demo,
        waitingSince: profile.waiting_since,
        summary: p.summary,
      };
      return [p.user_id, person] as const;
    }),
  );
}

/** Public wording of a card for the breakdown: the game card, never anything the person wrote. */
async function cardLabels(db: Db): Promise<CardLabel> {
  const bank = Object.fromEntries(must(await db.from("question_bank").select("*"))!.map((q) => [q.kind, q as Question]));
  const find = <T extends { id: string }>(list: T[] | undefined, id: string) => list?.find((x) => x.id === id);
  const bc = bank.briefcase?.options as { items: Option[]; scenes: { id: string; text: string }[] } | undefined;
  const actions: Record<string, string> = { open: "opened it", snooze: "snoozed it", dismiss: "dismissed it" };
  return (source, card, answer) => {
    switch (source) {
      case "item": return `Packed: ${find(bc?.items, card)?.label ?? card}`;
      case "scene": { const s = find(bc?.scenes, card); return s ? `${s.text} → ${find(bc?.items, answer)?.label ?? answer}` : null; }
      case "flag": { const f = find(bank.flags?.options as Option[], card); return f ? `"${f.label}": ${answer} flag` : null; }
      case "phone": {
        const n = find(bank.phone?.options as Note[], card);
        return n ? `${n.from}: "${n.text}" → ${n.replies?.find((r) => r.id === answer)?.label ? `replied "${n.replies.find((r) => r.id === answer)!.label}"` : (actions[answer] ?? answer)}` : null;
      }
      case "jar": { const j = find(bank.coins?.options as Option[], card); return j ? `Love jar: ${j.label}` : null; }
      case "second_date": { const c = find((bank.pick_one?.options as { choices: Option[] } | undefined)?.choices, card); return c ? `Second date: ${c.label}` : null; }
      default: return null;
    }
  };
}

/** How a run is shown to the page. */
const view = (run: { id: string; step: string; started_at: string; state: Json; match_id: string | null } | null): RunView => {
  const state = (run?.state ?? {}) as RunState;
  const live = !!run && ["scored", "picked"].includes(run.step) && Date.now() - Date.parse(run.started_at) < 110_000;
  return { run_id: run?.id ?? null, step: run?.step ?? "none", started_at: run?.started_at ?? null, live, traits: state.traits ?? [], candidates: state.shortlist?.length ?? 0, match_id: run?.match_id ?? null, note: state.note };
};

async function triggerFor(db: Db, userId: string, from: string): Promise<Trigger> {
  if (from === "questions") return "signup";
  if (from === "on_cooldown") return "cooldown_over";
  const last = must(await db.from("matches").select("status, a_response, b_response, user_a").or(`user_a.eq.${userId},user_b.eq.${userId}`).order("created_at", { ascending: false }).limit(1).maybeSingle());
  if (!last) return "signup";
  if (last.status === "expired") return "expired";
  if (last.status === "completed_bad") return "bad_date";
  if (last.status === "rejected") return "rejection";
  return "manual";
}

/** Closes proposed matches nobody answered in time. Checked lazily, whenever either person opens /match. */
async function expireStale(db: Db, userId: string) {
  const cutoff = new Date(Date.now() - config.matchExpiryHours * 3600_000).toISOString();
  const stale = must(await db.from("matches").update({ status: "expired", closed_at: new Date().toISOString() })
    .eq("status", "proposed").lt("created_at", cutoff).or(`user_a.eq.${userId},user_b.eq.${userId}`).select("user_a, user_b"));
  for (const m of stale ?? []) must(await db.from("profiles").update({ status: "waiting" }).in("id", [m.user_a, m.user_b]).eq("status", "matched"));
}

/** Step 1. Puts the person in the pool (mock payment), then gate, score and shortlist. */
export async function startRun(userId: string): Promise<RunView> {
  const db = supabaseAdmin();
  await expireStale(db, userId);
  const me = must(await db.from("profiles").select("status, cooldown_until, badge_photo_verified, is_demo, is_judge").eq("id", userId).maybeSingle());
  if (!me) throw new ApiError(409, "Finish signing up first");
  // The Photo verified badge isn't required while testing: see require_photo_badge() in migration 0006.
  if (config.requirePhotoBadge && !me.badge_photo_verified && !me.is_demo && !me.is_judge) throw new ApiError(409, "We only match people with the Photo verified badge. Take your selfie first.");

  // A run that's still going (a refresh, or a second tab) is picked up again, not restarted.
  const recent = must(await db.from("match_runs").select("*").eq("user_id", userId).order("started_at", { ascending: false }).limit(1).maybeSingle());
  if (recent && ["scored", "picked"].includes(recent.step) && Date.now() - Date.parse(recent.started_at) < 110_000) return view(recent);
  if (me.status === "matched") return view(recent);

  if (me.status === "questions") {
    const p = must(await db.from("personalities").select("llm_model, signals, embedding").eq("user_id", userId).maybeSingle());
    if (!p || p.llm_model === "template" || !p.signals || !p.embedding) throw new ApiError(409, STALE_VIBE);
  } else if (me.status === "on_cooldown") {
    if (me.cooldown_until && Date.parse(me.cooldown_until) > Date.now()) throw new ApiError(409, "You're on a short break before your next match.");
  } else if (me.status !== "waiting") {
    throw new ApiError(409, "You can't look for a match right now");
  }
  const trigger = await triggerFor(db, userId, me.status);
  // Payments are mocked (CLAUDE.md rule 12): joining the pool marks the sign-up as paid.
  if (me.status !== "waiting") must(await db.from("profiles").update({ status: "waiting", signup_paid: true, cooldown_until: null }).eq("id", userId).eq("status", me.status));

  const t0 = Date.now();
  const ids = must(await db.rpc("gate_candidates", { p_user: userId }))!.map((r) => r.candidate_id);
  const gateMs = Date.now() - t0;
  const all = await people(db, [userId, ...ids]);
  const mine = all.get(userId);
  if (!mine) throw new ApiError(409, STALE_VIBE);
  const t1 = Date.now();
  const scored = ids.flatMap((id) => {
    const them = all.get(id);
    return them ? [{ id, score: scorePair(mine, them).score, waitingSince: them.waitingSince }] : [];
  });
  const list = shortlist(scored, config.matchMinScore);
  const state: RunState = {
    shortlist: list.map(({ id, score }) => ({ id, score })),
    timings: { gate_ms: gateMs, score_ms: Date.now() - t1 },
    traits: topTags(mine.signals.tags, 6).map(labelOf),
  };
  const run = must(await db.from("match_runs").insert({
    user_id: userId, trigger, state: state as unknown as Json,
    step: list.length ? "scored" : "waiting", finished_at: list.length ? null : new Date().toISOString(),
  }).select("*").single())!;
  if (run.step !== "scored") return view(run);
  // Several clicks at the same moment each get this far. The earliest run in progress wins, and the rest
  // step aside, so every click follows the same run and the AI is asked once (found by scripts/stress.mjs).
  const since = new Date(Date.now() - 110_000).toISOString();
  const first = must(await db.from("match_runs").select("*").eq("user_id", userId).in("step", ["scored", "picked"]).gte("started_at", since)
    .order("started_at", { ascending: true }).order("id", { ascending: true }).limit(1).maybeSingle());
  if (first && first.id !== run.id) {
    must(await db.from("match_runs").delete().eq("id", run.id)); // never shown or kept: the latest run must be the real one
    return view(first);
  }
  return view(run);
}

/**
 * Lets exactly one caller do a step's work (the database re-checks the filter under the row lock).
 * Everyone else waits for that step to finish and gets the same result, so a double-click never asks the AI twice.
 */
async function claim(db: Db, run: Run, key: "pick_claim" | "reveal_claim"): Promise<boolean> {
  const state = run.state as unknown as RunState;
  const { data } = await db.from("match_runs").update({ state: { ...state, [key]: new Date().toISOString() } as unknown as Json })
    .eq("id", run.id).eq("step", run.step).is(`state->>${key}`, null).select("id");
  return !!data?.length;
}

async function waitPast(db: Db, userId: string, run: Run): Promise<RunView> {
  for (let i = 0; i < 75; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    const now = await loadRun(db, userId, run.id);
    if (now.step !== run.step) return view(now);
  }
  return view(await loadRun(db, userId, run.id));
}

async function loadRun(db: Db, userId: string, runId: string) {
  const run = must(await db.from("match_runs").select("*").eq("id", runId).eq("user_id", userId).maybeSingle());
  if (!run) throw new ApiError(404, "Not found");
  return run;
}

/** How much AI time is left in the 90 seconds, keeping `reserve` for later steps. Null: use code. */
function budget(startedAt: string, wanted: AiBudget, reserve: number): AiBudget | null {
  const left = RUN_SOFT_LIMIT_MS - (Date.now() - Date.parse(startedAt)) - reserve;
  if (left < 8_000) return null;
  const scale = Math.min(1, left / (wanted.gemmaMs + wanted.groqMs + wanted.flashMs));
  return { gemmaMs: Math.round(wanted.gemmaMs * scale), groqMs: Math.round(wanted.groqMs * scale), flashMs: Math.round(wanted.flashMs * scale) };
}

/** Step 2. The AI picks from the shortlist; the match is created only if the gate still allows it. */
export async function pickStep(userId: string, runId: string): Promise<RunView> {
  const db = supabaseAdmin();
  const run = await loadRun(db, userId, runId);
  if (run.step !== "scored") return view(run);
  if (!(await claim(db, run, "pick_claim"))) return waitPast(db, userId, run);
  const state = run.state as unknown as RunState;
  const all = await people(db, [userId, ...state.shortlist.map((c) => c.id)]);
  const me = all.get(userId)!;
  const candidates = state.shortlist.flatMap(({ id }) => {
    const them = all.get(id);
    return them ? [{ id, name: them.isDemo ? them.name : null, signals: them.signals, pair: scorePair(me, them), person: them }] : [];
  });

  const t0 = Date.now();
  const time = budget(run.started_at, PICK_BUDGET, 12_000);
  const pick = await aiPick(time ? ask : null, me.signals, candidates, time ?? PICK_BUDGET);
  const pickMs = Date.now() - t0;
  const label = await cardLabels(db);
  // The AI's pick first, then the rest of the shortlist in order, in case someone was taken a second ago.
  const order = [...candidates].sort((a, b) => (a.id === pick.pick ? -1 : b.id === pick.pick ? 1 : 0));
  for (const c of order) {
    const chosen = c.id === pick.pick ? pick : { pick: c.id, reasons: [], runner_up: null, by: "code" };
    const breakdown = buildBreakdown({
      me: { id: userId, name: me.name, signals: me.signals }, them: { id: c.id, name: c.person.name, signals: c.signals }, pair: c.pair,
      shortlist: candidates, pick: chosen, min: config.matchMinScore,
      timings: { ...state.timings, pick_ms: pickMs }, label,
    });
    const created = await db.rpc("create_match", {
      p_user: userId, p_other: c.id, p_score: c.pair.score, p_trigger: run.trigger, p_algo: ALGO_VERSION, p_breakdown: breakdown as unknown as Json,
    });
    if (created.error) {
      console.error("create_match:", created.error.message); // taken a second ago, or now outside the gate: try the next
      continue;
    }
    const matchId = created.data!;
    // Demo profiles say yes straight away, so judges can walk the whole flow.
    if (c.person.isDemo) {
      must(await db.from("matches").update(c.id < userId ? { a_response: "accept" } : { b_response: "accept" }).eq("id", matchId));
    }
    const next = must(await db.from("match_runs").update({ step: "picked", match_id: matchId, state: { ...state, timings: { ...state.timings, pick_ms: pickMs }, note: chosen.by === "code" && !time ? "slow" : undefined } as unknown as Json }).eq("id", run.id).select("*").single());
    return view(next);
  }
  const done = must(await db.from("match_runs").update({ step: "waiting", finished_at: new Date().toISOString() }).eq("id", run.id).select("*").single());
  return view(done);
}

/** Step 3. The AI writes the reveal once per match; past the time limit, the template. */
export async function revealStep(userId: string, runId: string): Promise<RunView> {
  const db = supabaseAdmin();
  const run = await loadRun(db, userId, runId);
  if (run.step !== "picked" || !run.match_id) return view(run);
  if (!(await claim(db, run, "reveal_claim"))) return waitPast(db, userId, run);
  const match = must(await db.from("matches").select("*").eq("id", run.match_id).single())!;
  if (!match.reveal) {
    const other = match.user_a === userId ? match.user_b : match.user_a;
    const all = await people(db, [userId, other]);
    const me = all.get(userId)!;
    const them = all.get(other)!;
    const pair = scorePair(me, them);
    const t0 = Date.now();
    const time = budget(run.started_at, REVEAL_BUDGET, 0);
    const reveal: Reveal = await writeReveal(time ? ask : null, me, them, pair, time ?? REVEAL_BUDGET);
    const revealMs = Date.now() - t0;
    must(await db.from("matches").update({ reveal: reveal as unknown as Json, why_text: reveal.why, icebreakers: reveal.icebreakers }).eq("id", match.id).is("reveal", null));
    const saved = must(await db.from("match_breakdowns").select("breakdown").eq("match_id", match.id).single())!;
    const breakdown = saved.breakdown as unknown as Breakdown;
    breakdown.timings = { ...breakdown.timings, reveal_ms: revealMs, total_ms: Date.now() - Date.parse(run.started_at), reveal_by: reveal.by === "template" ? 0 : 1 };
    must(await db.from("match_breakdowns").update({ breakdown: breakdown as unknown as Json }).eq("match_id", match.id));
  }
  const done = must(await db.from("match_runs").update({ step: "done", finished_at: new Date().toISOString() }).eq("id", run.id).select("*").single());
  return view(done);
}

/** Everything /match shows. Never the breakdown itself: only what the reveal draws from it. */
export async function currentMatch(userId: string) {
  const db = supabaseAdmin();
  await expireStale(db, userId);
  const me = must(await db.from("profiles").select("status, cooldown_until, is_judge").eq("id", userId).maybeSingle());
  if (!me) throw new ApiError(409, "Finish signing up first");
  const run = must(await db.from("match_runs").select("*").eq("user_id", userId).order("started_at", { ascending: false }).limit(1).maybeSingle());
  const match = must(await db.from("matches").select("*").or(`user_a.eq.${userId},user_b.eq.${userId}`).in("status", ACTIVE).maybeSingle());
  const cooling = me.status === "on_cooldown" && !!me.cooldown_until && Date.parse(me.cooldown_until) > Date.now();
  const base = { status: me.status, cooldown_until: me.cooldown_until, cooling, is_judge: me.is_judge, run: run ? view(run) : null };
  if (!match) return { ...base, match: null };

  const otherId = match.user_a === userId ? match.user_b : match.user_a;
  const [other, vibe, photos, breakdown] = await Promise.all([
    db.from("profiles").select("display_name, claimed_dob, city_id, is_demo, badge_photo_verified").eq("id", otherId).single().then(must),
    db.from("personalities").select("summary, traits").eq("user_id", otherId).single().then(must),
    listPhotos(otherId),
    db.from("match_breakdowns").select("breakdown").eq("match_id", match.id).maybeSingle().then(must),
  ]);
  const city = must(await db.from("cities").select("name").eq("id", other!.city_id).single())!;
  const traits = vibe!.traits as { title?: string; order?: string; talking_points?: string[]; intro?: { notes: { topic: string; text: string }[] } };
  const b = breakdown?.breakdown as unknown as Breakdown | undefined;
  // The breakdown's people are [who ran the match, their match]; flip them for the other person.
  const iRan = !b || b.people[0].id === userId;
  const [mine, theirs] = b ? (iRan ? [b.people[0], b.people[1]] : [b.people[1], b.people[0]]) : [null, null];
  const weeks = b ? (iRan ? b.rhythm.weeks : [b.rhythm.weeks[1], b.rhythm.weeks[0]]) : null;
  const isA = match.user_a === userId;
  return {
    ...base,
    match: {
      id: match.id,
      status: match.status,
      created_at: match.created_at,
      mine: isA ? match.a_response : match.b_response,
      theirs: isA ? match.b_response : match.a_response,
      reveal: match.reveal as unknown as Reveal | null,
      other: {
        name: other!.display_name, age: ageFromDob(other!.claimed_dob), city: city.name, is_demo: other!.is_demo, verified: other!.badge_photo_verified,
        photos: photos.map((p) => p.url), title: traits.title ?? "", order: traits.order ?? "", summary: vibe!.summary,
        talking_points: traits.talking_points ?? [], notes: traits.intro?.notes ?? [],
      },
      // For the rhythm waves: both people's strongest traits (warm labels) and the shared week.
      rhythm: b && mine && theirs ? { mine: mine.traits, theirs: theirs.traits, weeks, outcomes: b.rhythm.outcomes } : null,
      has_brain: !!b && me.is_judge,
    },
  };
}

export const DECLINE_REASONS = ["no_click", "too_different", "not_my_type", "schedule", "other"] as const;

/** Accept or "Not for me". Declining starts a cooldown for the decliner and puts the other person back in the pool. */
export async function respond(userId: string, accept: boolean, reasonCode?: (typeof DECLINE_REASONS)[number], reason?: string) {
  const db = supabaseAdmin();
  const match = must(await db.from("matches").select("*").or(`user_a.eq.${userId},user_b.eq.${userId}`).eq("status", "proposed").maybeSingle());
  if (!match) throw new ApiError(409, "There's no match waiting for an answer");
  const isA = match.user_a === userId;
  const other = isA ? match.user_b : match.user_a;
  const now = new Date().toISOString();
  if (accept) {
    const theirs = isA ? match.b_response : match.a_response;
    const both = theirs === "accept" ? { status: "accepted" as const, responded_at: now } : {};
    must(await db.from("matches").update(isA ? { a_response: "accept", ...both } : { b_response: "accept", ...both }).eq("id", match.id));
    return { status: theirs === "accept" ? "accepted" : "proposed" };
  }
  const closed = { status: "rejected" as const, responded_at: now, closed_at: now };
  must(await db.from("matches").update(isA ? { a_response: "reject", ...closed } : { b_response: "reject", ...closed }).eq("id", match.id));
  must(await db.from("profiles").update({ status: "on_cooldown", cooldown_until: new Date(Date.now() + config.matchCooldownHours * 3600_000).toISOString() }).eq("id", userId));
  // The other person goes straight back to the pool; their next visit to /match finds them someone new (trigger "rejection").
  must(await db.from("profiles").update({ status: "waiting" }).eq("id", other).eq("status", "matched"));
  must(await db.from("match_feedback").insert({ match_id: match.id, user_id: userId, stage: "rejection", reason_code: reasonCode ?? null, reason: reason?.trim() || null }));
  return { status: "rejected" };
}

/** Judges only: the saved breakdown of their latest match. Everyone else gets a 404. */
export async function brainFor(userId: string): Promise<{ breakdown: Breakdown; reveal: Reveal | null }> {
  const db = supabaseAdmin();
  const me = must(await db.from("profiles").select("is_judge").eq("id", userId).maybeSingle());
  if (!me?.is_judge) throw new ApiError(404, "Not found");
  const match = must(await db.from("matches").select("id, reveal").or(`user_a.eq.${userId},user_b.eq.${userId}`).order("created_at", { ascending: false }).limit(1).maybeSingle());
  const saved = match && must(await db.from("match_breakdowns").select("breakdown").eq("match_id", match.id).maybeSingle());
  if (!match || !saved) throw new ApiError(404, "Not found");
  return { breakdown: saved.breakdown as unknown as Breakdown, reveal: match.reveal as unknown as Reveal | null };
}
