# 06 · Matching

Docs version: v0.19.3 · Last updated: 2026-12-20

Matching algorithm **v1** (`algo_version = "v1"`, signal map `m1`). The design is the team's (Daniyal owns the algorithm). The numbers below are our first settings: they all live in `apps/web/lib/matching/weights.ts`, so they can be tuned without touching the logic.

## Principles (decided)
1. **One active match per person.** Enforced in the DB.
2. **Event-triggered, never on a timer.** Matching runs only when something happens:

| Trigger (`match_trigger_t`) | Who gets matched |
|---|---|
| `signup` | The new user, when they press **Find my match** after their vibe profile is ready |
| `rejection` | The person who **was rejected** goes straight back to the pool; their next visit to `/match` finds someone new |
| `cooldown_over` | The person who **rejected**, once their cooldown ends |
| `bad_date` | Both people, after either says the date didn't go well |
| `expired` | Both people, if nobody answered a proposed match within 48 h (checked lazily when either opens `/match`) |

3. **Waiting pool:** if nobody fits well enough, the person stays `waiting` (on the waiting list). `profiles.waiting_since` records since when, and breaks near-ties in the shortlist.
4. **Minimum score** (`MATCH_MIN_SCORE`): never propose a weak match. **For now it's 0.1**, so testers always find a demo profile. **Calibration (2026-12-20, map `m1`, 8 demo profiles):** the 15 possible pairs scored 0.445 to 0.726, with a median of about 0.58. Around 0.5 would turn away the weakest third; the team sets the real number before launch.
5. **Never re-match the same pair**, in either order, whatever happened last time.
6. **Cooldown:** the person who passes waits `MATCH_COOLDOWN_HOURS` (default 24) and picks a reason (buttons, plus optional text), stored in `match_feedback.reason_code` and `reason`.
7. **The score is plain code.** The AI only picks from candidates the code has already scored and filtered, and writes the reveal.
8. **No signal is thrown away**, and nothing pretends to precision. Quirky answers nudge the score; the battery and the phone game carry more weight.
9. **Never scored:** the vibe title, the coffee order, the three topic tabs and religion (religion is only ever a must-have).
10. **Privacy:** religion and the political tab never reach an AI model. The coffee plant may, only as its stage name, never the 0 to 100 number.
11. **Time:** a whole match run finishes within 90 seconds (110 at the very most).

## The pipeline

```mermaid
flowchart LR
  G["Gate (SQL)<br/>gate_candidates()"] --> S["Signals<br/>saved at sign-up"]
  S --> R["Rhythm<br/>50 simulated weeks"]
  S --> F["Fit<br/>both directions"]
  R --> SC["Score<br/>0.4 rhythm + 0.6 fit<br/>lower side kept"]
  F --> SC
  SC --> SL["Shortlist<br/>top 5 ≥ MATCH_MIN_SCORE"]
  SL --> P["AI pick<br/>Gemma 25 s → Groq 8 s → Flash 8 s → code"]
  P --> M["create_match()<br/>gate re-checked"]
  M --> W["AI reveal<br/>once per match"]
  W --> V["/match reveal"]
```

| Step | File | AI? |
|---|---|---|
| Gate | `supabase/migrations/0006_matching_v1.sql` (`gate_candidates`, `matchable`, `meets_must_haves`) | no |
| Signals | `lib/matching/tags.ts`, `signals.ts`, `map.ts`; refined in `lib/personality.ts` | refinement only, at sign-up |
| Rhythm | `lib/matching/rhythm.ts` | no |
| Fit | `lib/matching/fit.ts` | no |
| Score | `lib/matching/score.ts` | no |
| Shortlist | `lib/matching/shortlist.ts` | no |
| Pick | `lib/matching/pick.ts` | yes, with a code fallback |
| Reveal | `lib/matching/reveal.ts` | yes, with a template fallback |
| Plumbing | `lib/matching/run.ts`, `app/api/match/*` | |
| Breakdown | `lib/matching/breakdown.ts`, table `match_breakdowns` | no |

## 1. The gate (SQL, both directions)
`gate_candidates(p_user)` returns every id that passes **all** of these, checked from **both** sides:
- gender and seeking match both ways; each person's age is inside the other's range (inclusive), with ages worked out on the Pakistan date (`today_pk()`)
- same city, and the city is active
- both are `matchable()`: status `waiting`, a finished vibe profile (not the template) with an embedding and signals, cooldown over, 18+, no active match, and the Photo verified badge (demo profiles and judges are exempt). **The badge rule is off while testing:** `require_photo_badge()` returns false in the database and `REQUIRE_PHOTO_BADGE` is false in the app; turn both on together
- the pair never matched before, in either order, with any outcome
- every must-have holds both ways (`meets_must_haves`). A blank point never passes a must-have, and "prefer not to say" or "other" never counts as the same religion
- a demo never matches a demo; a judge matches only demo profiles

`create_match()` locks both profiles, **re-checks the gate inside the same transaction**, then inserts the match and its breakdown and sets both to `matched`. If the gate no longer allows it, it raises `no longer available` and the run tries the next person on the shortlist.

`find_candidates()` (the old placeholder) stays until nothing uses it. `scripts/e2e_gate.mjs` tests a pass and a fail for every rule, plus the edges.

**Holes the audit found and fixed in 0006:** ages used the UTC date; the searcher's own badge, status, cooldown and active match weren't checked in SQL; `waiting` could be out of step with an open match; two "prefer not to say" religions counted as the same; a searcher with no details passed every must-have; template and no-signal profiles were only partly excluded; inactive cities weren't checked; nothing re-checked the gate when creating the match; the app's own age check used UTC.

## 2. Signals
**Tags** (`tags.ts`): 47 positively framed tags in six groups (social, rhythm, heart, mind, drive, life), for example *Curious about everything*, *A great listener*, *Plans ahead*. Love-language kinds are separate (`words`, `surprise`, `acts`, `gifts`, `time`, `touch`, `adventure`, `family`, `goals`, `space`).

**The signal map** (`signal_map` table, checked in as `supabase/questions/signal_map.json`, version `m1`): built **once, before launch**, by `scripts/build_signal_map.mjs`, which sends every card to the AI (the same order as everywhere: Gemma small and large, twice, then Groq, then Gemini Flash): flag cards (both green and red), briefcase items, scenes with the item that matters, phone notes and replies, love jars, the eight second-date picks and the five plant stages. Each answer gets 1 to 3 tags, a weight from -1 to +1 and a one-line reason, validated with zod. Rebuilding is manual and only fills the gaps; `scripts/load_questions.mjs --apply` loads it. Sign-up only looks tags up. **Coverage of `m1`:** 4,294 rows; every card is mapped except 50 love jars and 2 plant stages, which the AI couldn't answer on the free tier that day. An unmapped card simply adds no signal.

**Pooling** (`signals.ts`), per tag:
- within one game, repeats give diminishing returns (each one counts 0.6 × the one before)
- across games, noisy-OR: two games agreeing beat one
- opposite answers partly cancel (by 0.7 of the weaker side)
- each game has a weight: phone scores and battery 1, phone 0.9, scenes 0.8, briefcase 0.7, second date 0.6, flags and jars 0.5, plant 0.4
- output per tag: strength 0 to 100, the games it came from, and a confidence (one game 0.6, two 0.85, three or more 1). **Weak tags are kept.**
- flags and jars describe **what the person wants** in someone else (`wants`), not who they are
- the battery and the phone game add *planner / go with the flow* and *homebody / social butterfly*; the phone game's raw E/I and J/P scores and whether the person overrode its guess are kept
- love coins become their own profile (shares of 100)
- the second-date pick gives a date energy and its tags
- the plant is a loose *steady / loyal* hint only, never negative, at most 30

**AI refinement:** in the **same** `buildPersonality` call that writes the vibe profile (prompt `p9`), the AI sees the pooled signals and may return up to 6 adjustments `{tag, change -20..+20, reason}` where the answers *together* say more than the code saw. They're validated, clamped and saved. Both the pooled and refined signals go in `personalities.signals` (never readable by a match partner), with `answers_hash` (which includes the map version) and `prompt_version`. They're recomputed only when the answers, the map version or the prompt version change.

## 3. Rhythm (`rhythm.ts`)
A simulated week of 28 slots (morning, afternoon, evening, night × 7 days), played **50 times**, seeded from the two ids, so the same pair always gets the same score.
- tank = 40 + 0.6 × battery size; start at 80% full
- going out costs 15 / 25 / 35 / 45 / 60 (drain 1 to 5); staying in refills tank ÷ (recharge hours ÷ 6) per slot
- below 25% of the tank: needs a night in. Otherwise wants out with chance social desire × slot weight (evenings and weekends pull more)
- planned people go out on the same slots each week, spontaneous people at random; regularity mixes the two
- slot points: both out +1.2, one out and the other happy to cover +1, out and easy +0.75, both easy +0.5, clash -1, crash -2; scaled between the lowest and highest possible totals
- both weeks (one run) and every slot's outcome are saved in the breakdown

Check: a fast-draining extrovert scores higher with a mild introvert (0.81) than with a big-battery extrovert (0.76).

## 4. Fit(A → B) (`fit.ts`)
How well B suits A:

| Part | Weight | What it measures |
|---|---|---|
| Shared character | 35% | cosine of the two tag vectors (strength × confidence) |
| Values | 25% | A's green flags against what B shows, minus a soft red-flag penalty (0.5) |
| Love | 20% | A's love-coin shares against what B tends to give |
| Good opposites | 10% | listener + talker, calm + playful, planner + go with the flow, practical + dreamer, head + heart, host + small circle |
| Energy | 10% | half the gap between date energies, half the stretched cosine of the two summary embeddings |

## 5. Score and pick
- `score(A, B) = 0.4 × rhythm + 0.6 × fit(A → B)`, worked out **both ways**; the **lower** one is kept.
- Keep candidates ≥ `MATCH_MIN_SCORE`. **Shortlist the top 5**; scores within 0.02 go to whoever waited longer.
- **AI pick** (`pick.ts`): the AI sees the shortlist as anonymous tickets A to E (top traits as warm labels, rhythm, the fit parts both ways, the score). No names, photos, ids, religion or political text. It returns `{pick, reasons, runner_up}`; a pick that isn't one of the tickets is rejected. **Gemma gets 25 s, Groq 8 s and Gemini Flash 8 s; if none answers, the code's top pick wins** ("picked by code"). With only one ticket there is nothing to choose, so the AI isn't asked at all.

## 6. The run (`run.ts`, split into short server steps)
| Route | Does | Time |
|---|---|---|
| `POST /api/match/start` | mock payment (`signup_paid`), status → `waiting`, gate, score, shortlist into `match_runs` | ~1-2 s |
| `POST /api/match/pick` | AI pick, then `create_match()` down the shortlist until one succeeds | ≤ 45 s |
| `POST /api/match/reveal` | the AI writes the reveal, once per match | ≤ 45 s |
| `GET /api/match` | status, the latest run, the match and its reveal; expires stale matches | no AI |
| `POST /api/match/respond` | Accept, or "Not for me" with a reason button | no AI |
| `GET /api/match/brain` | judges only: the breakdown; 404 for everyone else | no AI |

- Each AI step gets whatever is left of the 90 seconds; with under 8 seconds left it skips the AI (code pick, template reveal).
- A refresh mid-run picks the same run up again (runs under 110 s old are resumed, never restarted).
- **Clicks at the same moment** (a double-click, two tabs): every `start` follows the earliest run in progress, and the extra runs are deleted. The pick and the reveal are each **claimed** by one caller (a conditional update the database re-checks under its row lock); anyone else waits for that step and gets the same result. So the AI is asked once per step, and a late duplicate can't overwrite a match as "nobody fits". Found and checked by `scripts/stress.mjs`.
- Demo profiles accept straight away so judges can walk the whole flow.
- Passing: the passer goes `on_cooldown`; the other person goes back to `waiting`.
- Vercel Hobby with Fluid compute allows up to 300 s per function, but the steps keep every request short anyway.

## 7. The reveal (`reveal.ts`, `/match`)
Written by the AI **once per match**, in one call, saved in `matches.reveal` (and `why_text`, `icebreakers`):
- 3 to 5 horoscope-style cards (title, text, icon), "Why you two might click", and 3 icebreakers
- positive only. Never coins, jars, scores, numbers, religion, politics, relationships or the exact plant answer; a word filter rejects any of these and the template is used instead
- the template only repeats what the code found (shared traits, opposites, how the weeks fit)

The page shows: the match's card (with the demo tag), **how your weeks fit** as two waves with the easy coffee times lit, the cards, why you two might click, **things to ask them about** (their topic notes from `lib/intro.ts`; the political topic is a fixed note and never reaches an AI), the icebreakers, and **Accept / Not for me**. The Guard celebrates. Reduced motion shows everything still.

**The wait** (`components/match/departing.tsx`) is an event, after all that sign-up:
- a departures board flipping down from 1:30; past 90 seconds it reads *Delayed* and the code's pick is used
- the Guard changes what he's doing at each step (brewing, then out with his lantern while the AI chooses, then typing the card)
- the person's own traits arrive as luggage tags, then pack themselves together once the AI starts choosing
- a train rides along a route of four stations as the steps tick off (*Reading your signals*, *Checking your rhythm*, *Asking the AI to choose*, *Writing your match card*)
- a line that changes every ~22 seconds, with three lines for each step
- when a match lands: two trains meet, hearts fly, the Guard celebrates and "It's a match!" stamps in, then the doors open on the reveal

**Profiles from before signals existed** (or a placeholder made while every AI was busy): the match screen rebuilds the vibe profile from the saved answers first (`POST /api/answers/complete`, which people already in the pool may now call; it's cached, so it only calls the AI when something changed), then starts the run. The 90 seconds start after the refresh. If the AI still can't answer, the failure screen says so.

If anything fails, the run gets its own screen (*The match train hit a signal*) with **Try again** and **Back to my profile**; trying again resumes the same run, so nobody is matched twice. If nobody fits: *Nobody fits just yet*, the waiting list, and *Look again*.

**Sign-up's last step** works the same way: while the vibe profile brews, the line changes every 25 seconds, and if it fails the person gets *Your vibe didn't finish brewing* with **Try again** and **Back to my answers** (their answers are already saved), never a jump back to a question. This screen also shows when the answer comes back as a placeholder because every AI model was busy.

## 8. The breakdown and the judges' brain view
`match_breakdowns` (server-only, one row per match) holds: each person's cards that dropped tags, their tags, merges, AI adjustments and top traits; both weeks with per-slot outcomes and the rhythm score; the fit parts both ways; the final score; the shortlist with scores; the AI's pick, reasons and runner-up; who picked; and the timings. Never religion, the political tab, topic text or the plant stage.

`/match/brain` is for judges only. `proxy.ts` answers everyone else with a 404 before the page loads, and the API checks again. It reads only the breakdown and plays it in 8 steps with Play / Back / Next: cards drop tags → tags merge into orbs (size = strength, weak orbs stay) → AI sparks with reasons → orbs settle into traits → traits link (shared, opposites, clashes) → the weeks play → the score fills (40/60, both directions, the lower kept) → the shortlist tickets and the AI's stamp.

## AI calls (server only, cached)

| Call | When | Output (JSON, validated with zod) | Stored in | Regenerate when |
|---|---|---|---|---|
| Signal map | once, before launch (`scripts/build_signal_map.mjs`) | tags, weights and reasons per answer | `signal_map`, `signal_map.json` | manually, with a new map version |
| `buildPersonality` | answers completed | `{title, order, summary, social_energy, social_type, adjustments:[≤6], talking_points:[3]}` | `personalities` (`summary`, `traits`, `signals`) | `answers_hash` (incl. map version) or `PROMPT_VERSION` changes |
| `retellTopics` (`lib/intro.ts`) | answers completed | notes for the match (film, hot take). The political topic is never sent | `traits.intro` | the topics or `INTRO_VERSION` change |
| `aiPick` | a match run | `{pick, reasons, runner_up}` | `match_breakdowns` | never |
| `writeReveal` | a match is made | `{cards, why, icebreakers}` | `matches.reveal` | never (once per match) |

- **Always call `askJson` in `lib/llm.ts`.** The order, as the team decided:
  1. **Gemma** on `GEMINI_API_KEY`: the small model (`GEMMA_MODEL`, `gemma-4-26b-a4b-it`), then the large one (`GEMMA_LARGE_MODEL`, `gemma-4-31b-it`), then both once more
  2. **Groq** (`GROQ_MODEL`, `openai/gpt-oss-120b`), the backup
  3. **Gemini Flash** (`GEMINI_FLASH_MODEL`, `gemini-flash-latest`) on the same Google key, the last resort, with thinking off for speed
- **Why short retries:** measured on 2026-12-20, the free Gemma tier answers 503 (busy) within about a second and often answers the very next try, so the waits between tries grow from about 1 to 2 to 4 seconds (±30%) instead of a long fixed pause. The large model is slower (25 to 40 s when busy), so each try has its own limit (35 s small, 50 s large).
- `lib/ai-chain.ts` enforces each provider's time budget, even if it never answers. Each call sets its own budget (`askJson(..., { gemmaMs, groqMs, flashMs })`): by default 90, 24 and 30 seconds for the vibe profile and the topic notes (nobody is waiting on a match), and 25, 8 and 8 for the pick and the reveal.
- **Two Google keys.** `GEMINI_API_KEY` is used first. If Google refuses it (429 over its free quota, or 401/403), that key rests for 10 minutes and the same call goes straight to `GEMINI_API_KEY_2` (optional), for Gemma and Flash alike. A 503 (busy) doesn't switch keys: the model is busy for everyone. Added on 2026-12-20, after seeding the demo pool used up one key's daily quota.
- **Two Groq keys**, the same way: `GROQ_API_KEY` first, then `GROQ_API_KEY_2` (optional) when Groq refuses the first (429 over its limit, or 401/403). The refused key rests for 10 minutes.
- The signal-map build uses the same order.
- Our free Groq key allows **100 requests a day and 8,000 tokens a minute**.
- **Never invent insights.** If neither model answers, the vibe profile is a placeholder (`llm_model = 'template'`, no signals), which matching skips.
- **Never call the AI on page load**, only on the events above.
