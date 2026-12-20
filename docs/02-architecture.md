# 02 · Architecture

Docs version: v0.19.3 · Last updated: 2026-12-20

## System diagram

```mermaid
flowchart LR
    subgraph Phone["User's phone (browser / PWA)"]
        UI["Next.js UI<br/>TanStack Query cache"]
        CAM["Camera<br/>(live selfie)"]
        GEO["Geolocation"]
        RESIZE["Canvas resize<br/>1080px WebP + thumb"]
    end

    subgraph Vercel["Vercel (Hobby) · brewmanceapp.vercel.app · syd1"]
        API["Next.js route handlers<br/>(server only)"]
        CRON["Daily cron<br/>/api/cron/keep-awake<br/>+ deletes old chats"]
    end

    subgraph Supabase["Supabase (free)"]
        AUTH["Auth<br/>Google · email · judge pass"]
        DB[("Postgres + pgvector")]
        ST[("Storage<br/>private 'photos' bucket")]
    end

    subgraph HF["Hugging Face Space (Gradio, free ZeroGPU)"]
        ML["FastAPI ML service<br/>buffalo_sc face embed<br/>genderage age/gender<br/>EmbeddingGemma text embed"]
    end

    GOOGLE["Google OAuth"]
    GEMMA["Gemini API<br/>Gemma 4: small, large, twice (main AI)"]
    GROQ["Groq API<br/>GPT-OSS 120B (backup AI)"]
    FLASH["Gemini API<br/>Gemini Flash (last resort)"]
    BDC["BigDataCloud<br/>reverse geocode (client)"]
    GHA["GitHub Actions<br/>deploy.yml on push to production"]

    UI --> AUTH
    AUTH --> GOOGLE
    UI -- "read own data (RLS)" --> DB
    RESIZE -- "upload" --> ST
    GEO --> BDC
    CAM -- "selfie (not stored)" --> API
    UI --> API
    API -- "service-role" --> DB
    API -- "signed URLs" --> ST
    API -- "X-Service-Key" --> ML
    API --> GEMMA
    API -. if Gemma fails .-> GROQ
    API -. if Groq fails .-> FLASH
    CRON -. "once a day" .-> ML
    CRON -. "once a day" .-> DB
    GHA -. "Vercel CLI deploy" .-> Vercel
```

## Sign-in
Supabase Auth handles Google, email + password and anonymous judge sessions. Sessions live in cookies through `@supabase/ssr`. `proxy.ts` refreshes them and protects signed-in pages, and `lib/auth/next-step.ts` decides where each person resumes. Details and dashboard settings: `12-auth.md`.

## Who does what

| Component | Responsibility | Never does |
|---|---|---|
| **Browser** | UI, camera, resizing photos, uploading photos to Storage, geolocation + reverse geocode, caching | Hold the service-role key, Gemini key or ML key |
| **Next.js server (Vercel)** | Auth checks, calling the ML service, calling the AI, running matching, writing results with the service role | Run ML models |
| **Supabase** | Users, all stored results, photos, row-level security, matching SQL helper (`find_candidates`) | — |
| **ML service (HF Space)** | Face detection + 512-d face embeddings, age/gender estimate, 768-d text embeddings | Store anything. It's stateless |
| **Gemini API (Gemma), then Groq, then Gemini Flash** | Vibe profile and signal refinement from answers, the match pick from a shortlist, the match reveal | Get called twice for the same input (results are cached in the DB) |

## Why this hosting split
- **Render free** (~0.1 CPU, 512 MB RAM) can't run the face models reliably.
- **A free Hugging Face Gradio Space** (ZeroGPU hardware; our models use only its CPU) runs `buffalo_sc` (~16 MB), `genderage.onnx` (~1.3 MB) and EmbeddingGemma comfortably.
- A Space **sleeps after inactivity**, so the first call after a long idle is slow. **Open the Space before any demo** to wake it.
- The Next.js server never runs models, so Vercel's free functions are enough.

## Hosting (decided 2026-12-20)

- **Website and API: Vercel Hobby**, live at **https://brewmanceapp.vercel.app**, deployed from the `production` branch. Project root: `apps/web`.
- **How it deploys:** the repo belongs to the GitHub account Dodo-69764, while the Vercel project lives in a teammate's Vercel account, so the Vercel GitHub app can't be linked. Instead `.github/workflows/deploy.yml` runs on every push to `production` (or by hand from the Actions tab): it uploads `apps/web` with the Vercel CLI, and Vercel builds it with the env vars stored in the project. The first run creates the project. It needs one repo secret, `VERCEL_TOKEN`. There are no automatic preview links; test on `dev` locally and with `scripts/prod_check.mjs`.
- **Why Vercel:** sign-up's vibe-profile step can wait up to 200 s for the AI, and Hobby allows up to 300 s per request; it never sleeps; it supports the newer Next.js 16 features we use. The pages are light (about 350 KB each, measured), and the animations run in the browser, so traffic isn't the limit.
- **Compared and turned down** (free, no card): Netlify (requests capped at about 10 s), Appwrite Sites (30 s), Cloudflare Workers (tiny CPU allowance, needs an adapter), Render and Koyeb (sleep when idle), Deno Deploy, Wasmer and Leapcell (limits unclear). Railway, Fly.io, Firebase, AWS and Google Cloud need a card.
- **Region `syd1`** (`apps/web/vercel.json`): the Supabase project is in AWS ap-southeast-2 (Sydney), and every request makes several database calls, so the server sits next to the database.
- **Keep-awake cron** (`/api/cron/keep-awake`, daily at 03:00 UTC, the most Hobby allows): wakes the ML Space, which sleeps after 48 hours idle, and makes one small Supabase query, because free projects pause after 7 days idle. Vercel signs the call with `CRON_SECRET`; anyone else gets a 401.
- `brewmance.vercel.app` belongs to an unrelated site, so we use `brewmanceapp`.

> **Changed 2026-12-19:** Hugging Face made Docker Spaces paid, and free accounts can only create Gradio Spaces on ZeroGPU. `services/ml/space.py` starts a tiny Gradio page and serves our FastAPI routes from the same server. The endpoints in `05-verification.md` are unchanged.

## Secrets

| Variable | Lives in | Used by |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel + `.env.local` | Browser + server |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel (server only) | Server only |
| `GROQ_API_KEY`, `GROQ_API_KEY_2`, `GROQ_MODEL`, `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, `GEMMA_MODEL`, `GEMMA_LARGE_MODEL`, `GEMINI_FLASH_MODEL` | Vercel (server only) | Server only |
| `ML_SERVICE_URL`, `ML_SERVICE_KEY` | Vercel (server only) | Server only |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Vercel (server only), optional | Chat replies for demo profiles |
| `CRON_SECRET` | Vercel (server only) + `.env.local` | Vercel Cron → `/api/cron/keep-awake` |
| `VERCEL_TOKEN` | GitHub repo secret (Actions) | `deploy.yml` → Vercel CLI |
| `ML_SERVICE_KEY`, `HF_TOKEN` | HF Space secrets | ML service |
| `NEXT_PUBLIC_GOOGLE_AUTH` | Vercel + `.env.local` | Browser. Shows the Google button |
| Google OAuth client secret | Supabase dashboard **only** | Supabase Auth |

## Model choices
| Job | Model | Size / output |
|---|---|---|
| Face detect + embed | InsightFace `buffalo_sc` (SCRFD-500MF detector + MobileFaceNet recognizer) | ~16 MB, 512-d embedding |
| Age + gender | `genderage.onnx` taken from the `buffalo_l` pack | ~1.3 MB, one age number + gender |
| Text embedding (vibe profiles) | `google/embeddinggemma-300m` (gated, accept the licence on HF) | 768-d |
| Generation | Gemma 4 via Gemini API: `gemma-4-26b-a4b-it` (`GEMMA_MODEL`), then `gemma-4-31b-it` (`GEMMA_LARGE_MODEL`), then both once more. Backup: `openai/gpt-oss-120b` via Groq (`GROQ_MODEL`). Last resort: `gemini-flash-latest` on the same Google key (`GEMINI_FLASH_MODEL`; the 2.5 Flash models are closed to new keys) | JSON text |

> ⚠️ **Licence note:** InsightFace's pretrained packs are licensed for **non-commercial research only**. That's fine for the competition. A commercial launch would need a model that allows commercial use.
>
> ⚠️ **YOLOv8 Nano is not needed.** `buffalo_sc` includes its own face detector.
