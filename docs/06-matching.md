# 06 · Matching

Docs version: v0.14.0 · Last updated: 2026-12-20

> ⏳ **The scoring algorithm is deliberately NOT designed yet.** It sets Brewmance apart and gets a full session of its own. The questions and must-haves are in `14-connection-points.md`. This doc fixes the **plumbing**: triggers, waiting pool, rules and data. Build the plumbing with placeholder scoring so the algorithm can be swapped in later.

## Principles (decided)
1. **One active match per person.** Enforced in the DB.
2. **Event-triggered, never on a timer.** Matching runs only when something happens:

| Trigger (`match_trigger_t`) | Who gets matched |
|---|---|
| `signup` | The new user, after their vibe profile is ready |
| `rejection` | The person who **was rejected** goes straight back to the pool and is re-matched immediately |
| `cooldown_over` | The person who **rejected**, once their cooldown ends and they tap "Find my next match" |
| `bad_date` | Both people, after either says the date didn't go well |
| `expired` | Both people, if nobody answered a proposed match within 48 h (checked lazily when either opens the app) |

3. **Waiting pool:** if nobody suitable is free, the user's status becomes `waiting`. Every new trigger searches the pool, so people waiting get picked up when someone who fits arrives.
4. **Minimum score** (`MATCH_MIN_SCORE`): never propose a weak match. A bad match costs the user PKR 50 and trust. **For now it's 0.1**, so testers always find a demo profile. Raise it when the real algorithm is in.
5. **Never re-match the same pair.**
6. **Cooldown:** the person who rejects waits `MATCH_COOLDOWN_HOURS` (default 24) before their next match, and is asked *"Why didn't you like them?"* The answer is stored in `match_feedback` and will feed the algorithm.

## Run-matching procedure (server: `lib/matching/run.ts`)

```text
runMatching(userId, trigger):
  me = load profile + personality
  if me.status not in ('waiting') → return            # already matched / blocked / cooling down
  candidates = rpc find_candidates(userId, limit = 5)   # hard filters + must-haves + placeholder cosine score
  best = first candidate with score >= MATCH_MIN_SCORE
  if none: set me.status = 'waiting'; return { waiting: true }
  in one transaction:
     insert matches (user_a = least, user_b = greatest, score, trigger, algo_version)
     set both profiles.status = 'matched'
  then (outside the transaction): AI → why_text + icebreakers → update match   # once per match
  if the candidate is a demo profile: auto-accept on their side
  notify both via Supabase Realtime (matches table)
```

**Race safety:** the DB trigger refuses a second active match. If the insert fails, retry with the next candidate.

## Accept / reject
- Each side sets `a_response` / `b_response`.
- Both `accept` → `status = accepted` → booking screen.
- Either `reject` → `status = rejected`. The rejecter gets `on_cooldown` + `cooldown_until` and the feedback form. The other person goes back to `waiting` and `runMatching(other, 'rejection')` runs.

## Placeholder scoring (v0)
`score = 1 − cosine_distance(personality_A.embedding, personality_B.embedding)` with EmbeddingGemma vectors of the AI's summary text.

**To be designed next session** (see `11-open-questions.md`):
- what the quirky questions are and what each one measures
- how answers become traits (AI prompt + schema)
- similarity vs complementarity, weighting, fairness in the pool
- how rejection reasons change future matches
- the threshold value for `MATCH_MIN_SCORE`

## AI calls (server only, cached)

| Call | Input | Output (JSON, validated with zod) | Stored in | Regenerate when |
|---|---|---|---|---|
| `buildPersonality` ✅ built | canonical answers JSON | `{title, order, summary, social_energy, social_type, talking_points:[3]}`, saved as `summary` and `traits` (with `personality_type`, `battery` and `love`, which the app works out itself, plus `intro`: the topics retold for their match by `lib/intro.ts`, which matching doesn't use). The trait schema comes with the algorithm | `personalities` | `answers_hash` or `PROMPT_VERSION` changes |
| `explainMatch` | both summaries | `{why_text, icebreakers:[3]}` | `matches` | never (once per match) |

- **Always call `askJson` in `lib/llm.ts`.** The team made **Gemma the main model** (`GEMMA_MODEL`, e.g. `gemma-4-26b-a4b-it`, through the Google Gen AI SDK with `GEMINI_API_KEY`). Groq (`GROQ_MODEL`, `openai/gpt-oss-120b`) is the backup and takes over when Gemma is busy, over its limit, out of time or unavailable. `llm_model` records which one answered.
- Each call can set its own time budget (`askJson(..., { gemmaMs, groqMs })`). The defaults are 45 seconds for Gemma and 24 for Groq. The match pick uses 25 and 15 (see below).
- Our free Groq key allows **100 requests a day and 8,000 tokens a minute**.
- Without `GROQ_API_KEY` the app uses only Gemma, and without `GEMINI_API_KEY` only Groq.
- Gemma often wraps its answer in a one-item list. `lib/gemma.ts` unwraps it.
- Ask for **JSON only**, validate with zod, and retry once on invalid output.
- Gemma's free tier is often overloaded (503) or rate-limited (429) for a few seconds. It keeps retrying every 5 seconds within its budget, then hands over to Groq.
- **Never invent insights.** If neither can answer, save a placeholder row (`llm_model = 'template'`, no embedding) and show "Your vibe profile is still brewing" with a **Try again** button. Matching must skip people without an embedding.
- **The vibe prompt (`PROMPT_VERSION` p8) reads the choices as a set.** For example, headphones + laptop + power bank suggest someone who enjoys their own company. It describes the person without listing their picks, and the talking points are new questions a date could ask, never the onboarding questions again. It also gives a playful nickname (`title`) and the coffee that suits them (`order`), and is told to avoid lines that would suit anybody. It's still a placeholder until the algorithm session.
- The free tier is rate-limited: **never call the AI on page load**, only on the events above.
