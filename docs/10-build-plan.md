# 10 · Build plan

Docs version: v0.19.2 · Last updated: 2026-12-20

## Timeline
| When | Goal |
|---|---|
| **Saturday night (now)** | "Square one": repo, DB live, web scaffold with auth + onboarding screens, ML service running. Record proof-of-start clips |
| **Sunday (all day)** | Algorithm + quirky questions session (the part that sets us apart). Seed real demo profiles afterwards |
| **Sunday 10 p.m.** | ⏰ **Proof-of-start vlog video due to the judges** |
| Rest of the 72 h | Matching, booking, polish, deploy, pitch deck, final demo video |

## Square one: what Claude Code builds tonight
**Phase 0 · Repo** (15 min)
- Monorepo layout from `README.md`, `.gitignore`, `.env.example`, MIT `LICENSE`, first commit.

**Phase 1 · Database** (30 min)
- Apply `supabase/migrations/0001_init.sql` (Supabase CLI `supabase db push`, or paste it into the SQL editor).
- Generate TypeScript types (`supabase gen types typescript`) into `apps/web/lib/supabase/types.ts`.

**Phase 2 · Web app skeleton** (2–3 h)
- Next.js (App Router, TS, Tailwind, shadcn/ui) in `apps/web`, mobile-first, coffee-themed placeholder styling.
- Supabase SSR auth (Google + email), protected routes, `lib/supabase/{client,server,admin}.ts`.
- TanStack Query with a persisted cache.
- Screens as working stubs: landing, auth, judge, basics (fully working insert), photos (fully working resize + upload), selfie (camera preview working), questions (renders placeholder `question_bank`), match / booking / me (static stubs).

**Phase 3 · ML service** (2 h)
- FastAPI app in `services/ml` with `/health`, `/v1/faces/embed`, `/v1/verify`, `/v1/text/embed` and `X-Service-Key` auth.
- Dockerfile for a Hugging Face Docker Space (port 7860, models downloaded at build or first start).
- `scripts/calibrate_threshold.py`.

**Phase 4 · Wire verification** (stretch tonight)
- `/api/photos/register` and `/api/verify` end to end, result screen with badges, `/blocked` screen.

**Not tonight:** quirky question content, the scoring algorithm, real demo profiles, booking logic, Gemma prompts beyond a stub.

## Done since square one
- **AI vibe profiles** (placeholder prompt and questions).
- **Sign-in:** Google, email + password, reset password, judge pass and one routing helper (`12-auth.md`).

**Decided, to build later:** café map with flat PKR coupons (migration `0010`) and the safety check-in (migration `0011`). Chat and the café date are in `0007` and `0008` (`16-chat-and-dates.md`).

**Before the demo:** deploy to Vercel, add its URL in Supabase, publish the Google app and change the judge code.

## Production tests (2026-12-20)

Both run against any address (`APP_URL`, default `http://localhost:3000`), never call an AI model, and delete the test accounts they make.

- **`scripts/prod_check.mjs`** (15 checks): public pages; every private page redirects to sign-in; every private API answers 401 to a stranger; bad input gives a 400 with a message; the judges' brain view is a 404; no server secret appears in the page or its scripts; the browser can't give itself badges, status, a match or a vibe profile, can't read anyone else's rows (including chats, blocks and reports) or photos, and can't delete someone else's photo through the API.
- **`scripts/stress.mjs`** (`load`, `race` or `all`): steps from 10 to 100 people at once on the landing page, a script file, a database read, a signed-in API call and a signed-in page; then race tests (ten clicks at once by one person; several people racing for one free profile).

**Results on the production build, run locally** (the database is in Sydney, about 220 ms away from the test machine):

| What | 100 at once | Errors |
|---|---|---|
| Landing page | ~1,100 requests/s, p95 113 ms | 0% |
| A script file | ~2,200 requests/s, p95 54 ms | 0% |
| Cities API (one database read) | ~400 requests/s, p95 307 ms | 0% |
| Signed-in `/api/me` | ~360 requests/s, p95 356 ms | 0% |
| Signed-in `/me` page | ~820 requests/s, p95 145 ms | 0% |
| ML service, 20 selfie checks at once | all done in 6.5 s (one alone: 2.2 s) | 0% |

- Database calls take about 220 ms because of the distance, not the load: the time barely moves from 10 to 100 people. On Vercel the server sits next to the database (`syd1`).
- **Found and fixed:** ten clicks at once made ten runs, and duplicate picks could each ask the AI and then mark the run "nobody fits" (`06-matching.md`, "The run"). Now: one run, one match, one AI call; a race of seven people for one profile gives exactly one match and no errors.
**Results on the live site** (https://brewmanceapp.vercel.app, from Pakistan through Vercel's Singapore edge to `syd1`):

- `prod_check.mjs`: **15/15 passed**. Pages load in 0.4 to 0.5 s.
- Landing page: 10, 25 and 50 at once, 0% errors, p95 155 to 213 ms (about 350 requests/s at 50).
- After about 3,000 scripted requests in under a minute from one address, **Vercel's automatic DDoS protection** started answering that address's scripted requests with its Security Checkpoint (`403`, header `x-vercel-mitigated: challenge`). Browsers pass the checkpoint on their own, and the site kept loading normally in Chrome, but scripts can't. So the rest of the live load test and the live race tests were stopped by the checkpoint, not by the app. The race tests passed on the same build locally. To repeat a live load test, run it from a fresh address and keep it short.
- **Not stress-tested on purpose:** the AI. Its free tiers have per-minute and per-day caps, so a crowd finishing sign-up at once is the real limit; the fallback chain, the caching and the failure screens are what handle it.

## Team split (Team Cupid 2.0)
| Role | Owns |
|---|---|
| Frontend | `apps/web` screens, camera, resize, caching |
| Backend / DB | Supabase project, migration, route handlers, matching plumbing |
| ML | `services/ml`, HF Space deploy, threshold calibration, age check |
| AI + demo + pitch | Gemma prompts, quirky questions (Sunday), demo profiles, video, deck |

## Proof-of-start vlog checklist (2–3 min)
1. Intro: team name **Cupid 2.0**, app **Brewmance**, the one-liner, today's date on screen.
2. The problem in one sentence (gender imbalance) → our answer (one match at a time + coffee dates).
3. Screen-record `docs/diagrams.html`: architecture, onboarding flow, ER diagram.
4. Show the GitHub repo with **timestamped commits** from tonight.
5. Show the Supabase table editor with the tables created.
6. Show the app running: landing → basics → photo upload → camera preview.
7. Show the ML Space `/health` responding, or one face-match call.
8. Close: "Tomorrow we design the matching algorithm and quirky questions, the heart of Brewmance."
