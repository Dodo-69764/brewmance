# CLAUDE.md: Brewmance (Team Cupid 2.0)

You're helping Team Cupid 2.0 build **Brewmance** ("AI matchmaking that sets up first dates at local coffee spots") for the **Banao Express** 72-hour competition. Read `README.md` and every file in `docs/` before writing code. Those docs are the source of truth. If code and docs disagree, ask.

## Non-negotiable rules
1. **Free tiers only.** Vercel Hobby, Supabase free, Hugging Face Spaces free CPU, Groq free key, Gemini API free key (Gemma 4), BigDataCloud client reverse geocode. Never add a paid service or anything that needs a card.
2. **No ML models in the Next.js app.** Face, age/gender and text-embedding models run only in `services/ml` (Hugging Face Gradio Space).
3. **Secrets:** never commit keys. `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `GROQ_API_KEY_2`, `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `OPENROUTER_API_KEY`, `ML_SERVICE_KEY` and `CRON_SECRET` are server-only (never `NEXT_PUBLIC_`). Keep `.env*` in `.gitignore`, except `.env.example`.
4. **Trust writes are server-only.** Badges, status, verifications, personalities, matches, bookings and payments are written by route handlers using the service-role client. The browser never sets them.
5. **Nothing is computed twice.** Store face embeddings, verification scores, AI output (with `answers_hash` + `prompt_version`) and match explanations the first time. Check before calling the ML service or Gemma.
6. **Never call the AI (Gemma, Groq or Gemini Flash) on page load.** Only on events (answers completed, a match run, match created, a message sent to a demo profile, whose replies are always labelled as AI).
7. **18+ only.** Under-18 estimated age → `blocked_age` + "CNIC verification coming soon" screen.
8. **Privacy:** store the city name only, never coordinates. Never store selfie images. Photos go in the private `photos` bucket under `{uid}/`. Religion and the political topic never reach an AI model. The coffee plant may, but only as its stage name, never the 0 to 100 number.
9. **One active match per person.** The DB enforces it; handle the error and try the next candidate.
10. **Demo profiles** (`is_demo`) always show a visible "Demo profile · created by Team Cupid 2.0" tag. Use illustrated avatars, never real people's photos.
11. **Don't invent the matching algorithm or new questions.** The algorithm is v1 in `docs/06-matching.md`, designed by the team. Its numbers live in `lib/matching/weights.ts`; bump `ALGO_VERSION` (and `MAP_VERSION` for a new signal map) when they change. The questions are in `docs/14-connection-points.md` and the `question_bank` table. The score is plain code: the AI only picks from the code's shortlist and writes the reveal.
12. **Payments are mocked.** No payment SDKs.
13. **Docs always match the app.** Any change to features, flows, schema, routes, env vars or decisions updates the docs **in the same commit**:
    - the relevant `docs/*.md` files and their Mermaid diagrams, then run `python scripts/build_diagrams.py . https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js docs/diagrams.html`
    - `README.md` and this file if the stack, setup steps or rules change, and `.env.example` if env vars change
    - `docs/CHANGELOG.md` and the docs version, as described in `CONTRIBUTING.md`
    - new SQL goes in a **new** migration file. Never edit one that has been applied

## Stack
- `apps/web`: Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, `@supabase/ssr`, `@supabase/supabase-js`, `@tanstack/react-query` (+ persister), `zod`, `@google/genai` (server only). Use the current stable versions.
- `services/ml`: Python 3.11, FastAPI, uvicorn, insightface + onnxruntime (CPU), opencv-python-headless, sentence-transformers (EmbeddingGemma), numpy. Runs on a free HF Gradio Space through `space.py` (Docker Spaces are paid).
- `supabase/`: SQL migrations. `0001_init.sql` is tested; don't edit it, add new migrations instead.

## Repo map
```
apps/web/app/            routes (see docs/07-api.md for the screen list)
apps/web/app/api/        route handlers
apps/web/lib/supabase/   client.ts (browser) · server.ts (SSR) · admin.ts (service role, server-only) · types.ts
apps/web/proxy.ts        session refresh + protected pages (Next.js 16's middleware)
apps/web/vercel.json     hosting: region syd1 (next to Supabase) and the daily keep-awake cron
.github/workflows/       ci.yml (lint, types, build, ML tests) · deploy.yml (push to production → Vercel CLI deploy)
apps/web/lib/auth/       next-step.ts (the only place that routes people) · sign-in messages
apps/web/lib/ml.ts       typed client for the ML service
apps/web/lib/llm.ts      the only way to call an AI model: Gemma (small, large, twice), then Groq, then Gemini Flash. Chat replies: Flash, OpenRouter, Gemma, Groq
apps/web/lib/deal.ts     deals each person random question cards · says.ts: the Guard's lines
supabase/questions/      the question cards, one per line. Load them with scripts/load_questions.mjs --apply
apps/web/lib/facts.ts    "Did you know?" notes, sources in docs/15-coffee-facts.md
apps/web/lib/gemma.ts    Gemma and Gemini Flash calls (JSON + zod, short growing retries within a time budget; null if unavailable)
apps/web/lib/matching/   weights.ts (every number) · tags · signals · rhythm · fit · score · shortlist · pick (AI) · reveal (AI) · breakdown · run (plumbing)
apps/web/lib/chat.ts     chat, unmatch, block, report, AI replies for demo profiles · booking.ts: the café date
apps/web/lib/images/     resize.ts (canvas → WebP 1080 + 320)
services/ml/app/         main.py · faces.py · text.py · auth.py
scripts/                 calibrate_threshold.py · seed_demo.mjs (demo profiles from scripts/demo/: 9 hand-made + 152 from demo/build_pool.mjs) · build_signal_map.mjs (once, before launch) · prod_check.mjs + stress.mjs (any APP_URL)
```

## Conventions
- Computers first (design for 1366 × 768, then check phones), in the "The Line" look (`docs/13-design.md`): use its colour names and the Guard's poses (`components/guard.tsx`). Keep button labels plain.
- Server code validates all input with zod. Return `{ error }` with the right HTTP status.
- Small commits with clear messages (`feat(web): photo upload with client resize`). The commit history is part of the judges' proof that work started inside the window.
- Config values (`FACE_MATCH_THRESHOLD`, `AGE_TOLERANCE_YEARS`, `MATCH_MIN_SCORE`, `MATCH_COOLDOWN_HOURS`, `GROQ_MODEL`, `GEMMA_MODEL`, `GEMMA_LARGE_MODEL`, `GEMINI_FLASH_MODEL`, `OPENROUTER_MODEL`, `PROMPT_VERSION`, `REQUIRE_PHOTO_BADGE`) come from env, with defaults in `lib/config.ts`.
- When you need something only a person can do (create a project, paste a key, accept a licence), stop and say exactly what's needed.
