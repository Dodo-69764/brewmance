# Kickoff prompt for Claude Code

Open Claude Code in the root of this folder and paste everything inside the box below.

---

```text
You're joining Team Cupid 2.0 to build Brewmance, an AI matchmaking app that sets up
first dates at local coffee spots, for the Banao Express 72-hour competition.

FIRST: read CLAUDE.md, README.md and every file in docs/ (01 to 11), plus
supabase/migrations/0001_init.sql. Those are the source of truth. Then give me a short
plan (max 15 bullets) for tonight's "square one" scope and wait for my "go".

Tonight's scope is docs/10-build-plan.md, phases 0 to 4. We are NOT designing the
matching algorithm or the quirky question content tonight. Use the placeholder scoring
(cosine) and the two placeholder questions already seeded, behind clean interfaces so
we can swap them tomorrow.

Work in phases. After each phase: run it, fix errors, make a small git commit with a
clear message, and give me a 3-line status. Stop and ask me whenever you need something
only a person can do (Supabase keys, Gemini key, HF token, accepting a licence,
creating the HF Space).

PHASE 0 — Repo
- git init (if needed), monorepo layout exactly as in README.md, .gitignore (node, python,
  .env*, except .env.example), MIT LICENSE. Commit: "chore: project scaffold and docs".

PHASE 1 — Database
- Apply supabase/migrations/0001_init.sql to my Supabase project (Supabase CLI link +
  db push, or tell me to paste it into the SQL editor if the CLI isn't available).
- Enable anonymous sign-ins and Google auth in Supabase. Give me the dashboard steps.
- Generate TS types into apps/web/lib/supabase/types.ts.

PHASE 2 — Web app (apps/web)
- Next.js App Router + TypeScript + Tailwind + shadcn/ui, mobile-first, warm coffee
  palette, app name "Brewmance" with a ☕ wordmark.
- @supabase/ssr auth (Google + email). lib/supabase/client.ts, server.ts, admin.ts
  (service role, import "server-only"). Middleware protecting /onboarding, /match,
  /booking, /me.
- TanStack Query with a localStorage persister (docs/08).
- lib/config.ts reading the env values with defaults (see .env.example).
- Screens (docs/07 screen list). Fully working tonight: landing, auth, /judge (redeem
  route), /onboarding/basics (insert profile, 18+ check, city dropdown from `cities`,
  warning that DOB/gender/city can't be changed), /onboarding/photos (2–6 photos,
  lib/images/resize.ts → 1080 + 320 WebP, upload to photos/{uid}/, then call
  /api/photos/register), /onboarding/selfie (front camera preview via getUserMedia,
  capture, geolocation → BigDataCloud reverse-geocode-client → city name only),
  /onboarding/questions (render question_bank generically: pick_many / pick_one /
  free_text, save to answers). Stubs for: /blocked, /match, /booking, /me,
  /date/feedback, /match/feedback.
- Every demo profile card component must show the "Demo profile · created by Team
  Cupid 2.0" tag when is_demo is true.

PHASE 3 — ML service (services/ml)
- FastAPI app with GET /health, POST /v1/faces/embed, POST /v1/verify,
  POST /v1/text/embed, exactly as in docs/05. Require the X-Service-Key header.
- InsightFace FaceAnalysis(name="buffalo_sc", providers=["CPUExecutionProvider"]) for
  detection + 512-d embeddings; load genderage.onnx (from the buffalo_l pack) separately
  for age + gender; sentence-transformers "google/embeddinggemma-300m" (needs HF_TOKEN)
  for 768-d text embeddings. Load models once at startup. Stateless: never store images.
- Dockerfile for a Hugging Face Docker Space (python:3.11-slim, port 7860, non-root user,
  models cached in the image or downloaded on first start). Include a README section
  with the exact steps to create and push the Space.
- scripts/calibrate_threshold.py: given folders of photos per person, print same-person
  and different-person similarity distributions and a suggested FACE_MATCH_THRESHOLD.
- Test locally with uvicorn and two sample images of the same person.

PHASE 4 — Wire verification (stretch)
- apps/web/lib/ml.ts typed client. /api/photos/register (embed once, refuse 0 or >1
  faces, store embedding + 7-day signed URL). /api/verify (rules in docs/05: photo badge
  = ≥2 matches, age badge = within ±5 and ≥18, under-18 → blocked_age, gender flag
  recorded, city match), insert into verifications, update profile, show a result screen
  with the blue/green badges. Never store the selfie.
- Wake the ML Space with GET /health when the selfie screen opens.

Rules: follow CLAUDE.md. Free tiers only. No secrets in git. No ML in the Next.js app.
Don't modify 0001_init.sql; add new migrations if the schema needs to change.
When everything for tonight is done, write a short CHANGELOG.md entry and print a
checklist of what to show in our proof-of-start video (docs/10).
```

---

## Follow-up prompts (use as needed)

**If it stalls on setup:**
> Skip anything that needs keys I haven't given you yet. Stub it behind an interface and carry on with the next item. Tell me what's stubbed.

**Before recording the video:**
> Seed 8 placeholder demo profiles (4 male, 4 female, mixed cities) with DiceBear avatar images and answers to the placeholder questions, all with is_demo = true. Then run the app locally and give me the click path to show on video.

**Tomorrow, after the algorithm session:**
> Here is our final quirky question set and scoring design: [paste]. Update question_bank with a new migration, implement lib/matching/score.ts and the Gemma buildPersonality prompt (bump PROMPT_VERSION), then re-seed ~30 demo profiles per gender.
