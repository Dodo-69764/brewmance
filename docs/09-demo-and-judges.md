# 09 · Demo profiles and judge pass

Docs version: v0.19.0 · Last updated: 2026-12-20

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
- **No real people's photos.** Each one has an illustrated avatar in The Line style (`scripts/demo/avatars/`, 1080 × 1350 and 320 × 400 WebP), made for Brewmance and not based on anyone real.
- **The test set (9 profiles, `scripts/demo/profiles.json`)**, placed where testers are:

| City | Women | Men |
|---|---|---|
| Karachi | Hira 27 (architect, ENFP), Mahnoor 29 (doctor, ISTJ) | Bilal 31 (software engineer, INTP) |
| Lahore | Zainab 26 (journalist, ESFJ) | Usman 28 (chef, ESFP) |
| Islamabad | Ayesha 30 (data analyst, INTJ), Iqra 27 (teacher and illustrator, INFP), Zara (Test) 25 (product designer, ESFJ) | Hamza 32 (civil servant, ENFJ) |

  Their answers are written to hang together (an introvert answers like one), so the algorithm has clear differences to work with. **Zara (Test)** was added for a specific test: an outgoing, organised planner (big social battery that drains slowly, ESFJ, quality time first) looking for marriage, written to echo a tester's profile.
- **The pool (152 profiles, `scripts/demo/pool.json`)**, made by `scripts/demo/build_pool.mjs` so every tester finds someone, even while other testers hold some demo profiles:
  - **19 people in every gender × city pair** (women and men in Karachi, Lahore, Islamabad and Rawalpindi), aged 18, 20, 22 … 50, 54 and 58.
  - **Every hard filter leaves at least 2** in every pair, and the script checks this before it writes the file:
    - any age range at least 5 years wide between 18 and 50, or 10 years wide between 50 and 60
    - any height range at least 10 cm wide (women 150–178 cm, men 163–193 cm)
    - each religion that can be a must-have (Islam, Christianity, Hinduism, Sikhism, Zoroastrianism, Buddhism, not religious)
    - each goal, each of the 10 languages, and each education level "or higher"
  - Must-haves combined (say Hindu and a doctorate and 5′2″ to 5′4″) can still leave nobody: 19 people can't cover every mix.
  - **Different people, not copies:** 12 archetypes (adventurer, reader, host, artist, planner, techie, sporty, family-first, musician, traveller, caregiver, founder) set what they pack, their likely type, dates, love coins, which flag traits they value or push away, and their jobs. Movie, hot-topic and city answers come from hand-written lists. No two have the same items, type and flags.
  - **Twins:** 6 in each pair are a near copy of another demo profile, with a similar name (Heera for Hira, Aisha for Ayesha, Faiza D. for Faiza T.) and a few answers nudged. Someone who suits one still finds the other while the first is taken. `twin_of` names the original.
  - Names fit the religion. Avatars are drawn by `scripts/demo/avatar.mjs` in the same style as the hand-made ones (twins share their original's look in a different shirt), so 152 people need no image files.
- **Every demo profile accepts ages 18 to 99** and has no must-haves, so a tester's own filters are the only ones that count.
- Each demo profile still holds **one match at a time**, so a judge who matches with one takes them out of the pool until the match ends.
- Each demo profile answers every question, then goes through the **same** AI + embedding pipeline as real users. That proves the pipeline works and keeps the data consistent.
- Demo profiles are never matched with each other. They return to `waiting` after a judge resets.

## Seeding (`scripts/seed_demo.mjs`)
Run from `apps/web` with the app running: `node --env-file=.env.local ../../scripts/seed_demo.mjs` lists what it would do, `--apply` adds or refreshes them, and `--remove` deletes them. `--pool` loads only `pool.json`, `--only=slug1,slug2` only those people, and `--jobs=3` sets how many load at once (each takes about 30 seconds of AI and embedding time). One failure doesn't stop the rest; the script prints an `--only=` line to retry them. To change the pool, edit `build_pool.mjs`, run `node scripts/demo/build_pool.mjs`, then `--apply`.
1. Each person in `profiles.json` and `pool.json` gets an auth user, `demo-<slug>@brewmance.test`. Only those emails are ever touched, and `--remove` deletes only them. The password is random, used once by the script and never stored.
2. It writes the profile (`is_demo`, `signup_paid`), connection points, avatar and answers. Cards are named by their `question_bank` id, so they stay the same each run.
3. It signs in as them and calls `/api/answers/complete`, the same route a real person uses, so the vibe profile, embedding and notes for their match are made the same way. Then they're set to `waiting`.
4. **Safe to repeat.** Unchanged answers reuse the saved vibe profile, so a re-run makes no AI calls. Anyone already in a match is skipped.
5. To change a person, edit `profiles.json` and run `--apply` again. **Re-run after the questions change**, since cards that were removed stop being valid.
