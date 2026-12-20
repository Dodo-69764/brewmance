# ☕ Brewmance

**AI matchmaking that sets up first dates at local coffee spots.**

Built by **Team Cupid 2.0** for the **Banao Express** 72-hour coding competition.

Brewmance gives each user **one match at a time**. Matches come from AI-read personality answers, not from swiping. When both people accept, they pick a time slot at a partner café and meet for coffee in a safe, public place, with a coupon for money off.

> **Why one match at a time?** In Pakistan, apps like Bumble and Muzz have far more men than women. Women get flooded and men get ignored. Giving everyone one match at a time removes that imbalance.

---

## Status

| Area | Status |
|---|---|
| Product decisions, architecture, DB schema | ✅ Decided (see `docs/`) |
| Repo scaffold, DB, verification service | ✅ Built |
| Sign-in, AI vibe profiles | ✅ Built (placeholder prompt) |
| Matching flow: the wait, the reveal, Accept / Not for me | ✅ Built (needs migration `0006`) |
| Café booking, chat, date feedback | 🚧 Next |
| Connection points and questions | ✅ Built (wording is a placeholder, see `docs/14-connection-points.md`) |
| Matching algorithm v1 and the judges' brain view | ✅ Built (see `docs/06-matching.md`) |
| CNIC appeal, real payments, liveness | 🗺️ Roadmap (not in the 72-hour build) |

---

## Stack (all free tiers)

| Layer | Choice | Free-tier notes |
|---|---|---|
| Frontend | Next.js (App Router, TypeScript) mobile-first PWA | Hosted on **Vercel Hobby** |
| Database, auth, storage | **Supabase** (Postgres + pgvector + Auth + Storage) | Free project. Photos go in a private bucket |
| LLM | **Gemma 4** (Gemini API, small then large model, twice), then **GPT-OSS 120B** through **Groq**, then **Gemini Flash** on the same Google key | The team chose Gemma as the main model. The free tier is often busy for a second or two, so it retries quickly and switches model before handing over. All free tiers have limits, so cache every result |
| Face match + age/gender + text embeddings | Python **FastAPI** "ML service": InsightFace `buffalo_sc` (~16 MB), `genderage.onnx` (~1.3 MB), **EmbeddingGemma** | Hosted as a free **Hugging Face Gradio Space** (Docker Spaces are now paid). Render's free tier is too small for this |
| City check | Browser geolocation + BigDataCloud client-side reverse geocode | No key and no server |
| Payments | **Mocked** wallet (PKR 300 sign-up, PKR 50 per match) | Real JazzCash/Easypaisa is roadmap |

---

## Repo layout

```
brewmance/
├── CLAUDE.md                  # Rules and context for Claude Code (read first)
├── PROMPT_FOR_CLAUDE_CODE.md  # Kickoff prompt to paste into Claude Code
├── README.md
├── .env.example
├── docs/
│   ├── 01-product.md          # Concept, features, scope (now / next / roadmap)
│   ├── 02-architecture.md     # System diagram, hosting, free-tier limits
│   ├── 03-user-flows.md       # Onboarding, verification, match lifecycle, booking
│   ├── 04-database.md         # ER diagram and table-by-table notes
│   ├── 05-verification.md     # Face match, age badge, city check, under-18 block
│   ├── 06-matching.md         # Algorithm v1: gate, signals, rhythm, fit, AI pick, reveal
│   ├── 07-api.md              # Next.js routes and ML service endpoints
│   ├── 08-caching-and-images.md
│   ├── 09-demo-and-judges.md  # Demo profiles and judge pass
│   ├── 10-build-plan.md       # Tonight's tasks, team split, proof-of-start video
│   ├── 11-open-questions.md   # To settle in the algorithm/questions session
│   ├── 12-auth.md             # Sign-in, routing and dashboard settings
│   ├── 13-design.md           # The Line look and the Guard mascot
│   ├── 14-connection-points.md # What we ask people, must-haves and the questions
│   ├── 15-coffee-facts.md     # "Did you know?" notes and their sources
│   ├── 16-chat-and-dates.md   # Chat, unmatch/block/report, AI replies for demos, the café date
│   ├── brand/                 # Logo, app icon and mascot images
│   ├── CHANGELOG.md           # What changed in each docs version
│   └── diagrams.html          # Every diagram rendered in one page (open in a browser)
├── supabase/
│   ├── migrations/            # 0001_init.sql, then follow-ups
│   └── questions/             # Every question card, one per line. Load with scripts/load_questions.mjs
├── apps/web/                  # Next.js app
├── services/ml/               # FastAPI ML service for the HF Space
└── scripts/                   # Seeding and calibration scripts
```

---

## Before you start (people do these, not Claude Code)

1. **GitHub:** create the repo `brewmance` and push this folder as the first commit.
2. **Supabase:** create a free project. Copy the project URL, the anon key and the service-role key. After the migrations, load the question cards (`docs/14-connection-points.md`, "Changing the cards").
3. **Google AI Studio** (main AI): create an API key and check which Gemma 4 models and rate limits your key has. **Groq** (backup): create a free API key at console.groq.com.
4. **Hugging Face:** create an account. Accept the **EmbeddingGemma** licence on its model page. Create a read token, a write token and a new **Gradio Space** called `brewmance-ml` on free ZeroGPU.
5. **Google sign-in:** in Google Cloud, set up Google Auth Platform (External), create a **Web application** client with the redirect URI `https://<project>.supabase.co/auth/v1/callback`, and paste its ID and secret into Supabase. All settings are in `docs/12-auth.md`.
6. **Vercel:** create a Vercel token (Account Settings → Tokens) and save it as the GitHub repo secret `VERCEL_TOKEN`. Every push to `production` then runs `.github/workflows/deploy.yml`, which deploys `apps/web` to the Vercel project `brewmanceapp` (created on the first run). In that project's Settings → Environment Variables, add every variable from `.env.example` (server-only ones stay server-only), then rerun the workflow. The region and the daily keep-awake job come from `apps/web/vercel.json`. Details: `docs/02-architecture.md`, "Hosting".
7. Copy `.env.example` to `.env.local` (web) and fill in the values. **Never commit real keys.**

Then open Claude Code in this folder and paste the prompt from `PROMPT_FOR_CLAUDE_CODE.md`.
