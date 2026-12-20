# 10 · Build plan

Docs version: v0.16.1 · Last updated: 2026-12-20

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

**Decided, to build later:** café map with flat PKR coupons (migration `0007`) and the safety check-in (migration `0008`).

**Before the demo:** deploy to Vercel, add its URL in Supabase, publish the Google app and change the judge code.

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
