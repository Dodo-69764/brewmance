# 09 · Demo profiles and judge pass

Docs version: v0.12.0 · Last updated: 2026-12-20

## Goal
Judges should experience **the AI part themselves**: answer the quirky questions, see how Brewmance reads their personality, and see who they're matched with and why, without doing the full sign-up and selfie flow.

## Judge pass
1. The landing page has an **"I have a judge pass"** button → `/judge`.
2. The judge enters a code (seeded: `CUPID-JUDGE-2026`, **change it before the demo**), the short basics (name, date of birth, gender, looking for, age range, city) and ticks the 18+ and Terms box.
3. The server checks `judge_passes` (`uses_left > 0`, not expired), signs the judge in with **Supabase anonymous sign-in**, and creates their profile with `is_judge = true`, both badges granted, and `status = 'questions'`.
   Their profile says **"Judge pass: photo and age checks skipped"** instead of showing the two verified badges.
4. The judge fills in the **connection points**, then goes to the **questions**. No photos or selfie.
5. Their vibe profile is shown ("how Brewmance sees you"), then matching runs. **Judges are matched only with demo profiles.**
6. Demo profiles **auto-accept** and **auto-confirm bookings**, so the judge can walk the whole flow: match card → accept → café booking → voucher.
7. A judge can tap **"Try again"** to reset their answers and get a different match (deletes their personality and their open match; demo profiles go back to `waiting`).

## Demo profiles
- `is_demo = true`. Every demo card shows a visible **"Demo profile · created by Team Cupid 2.0"** tag.
- **No real people's photos.** Use illustrated avatars (e.g. DiceBear's open-source styles) so it's obvious they aren't real. Don't use scraped or celebrity photos.
- Target: **~30 per gender**, spread across the 4 cities and ages 20–35, with **very different personalities**, so different judges get different matches.
- Each demo profile gets realistic answers to the (final) quirky questions, then goes through the **same** AI + embedding pipeline as real users. That proves the pipeline works and keeps the data consistent.
- Demo profiles are never matched with each other. They return to `waiting` after a judge resets.

## Seeding (`scripts/seed_demo.ts` or `.py`)
1. Generate N persona briefs (name, age, city, gender, seeking, a 2-line personality sketch). AI can draft them; a person reviews them.
2. Create auth users through the Supabase Admin API (`auth.admin.createUser`, email like `demo-01@brewmance.dev`, random password, not used).
3. Insert profiles (`is_demo = true`, `status = 'waiting'`), avatar "photos" and answers.
4. Call the same `buildPersonality` function the app uses.
5. **Re-run after the questions are final.** Seeding is idempotent (upsert by email).

> Seeding the real demo set depends on the final quirky questions, so do it **after** the algorithm session. For tonight, 6–10 placeholder demo profiles are enough to show the flow on video.
