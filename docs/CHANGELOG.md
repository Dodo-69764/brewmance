# Docs changelog

Docs version: v0.19.3 · Last updated: 2026-12-20

Versions of the docs, separate from the app's version. Based on [Keep a Changelog](https://keepachangelog.com). The rules are in `CONTRIBUTING.md`.

## [0.19.3] - 2026-12-20

### Added
- `GROQ_API_KEY_2`, an optional backup Groq API key. When Groq refuses the first key (over its limit), calls switch to the backup for 10 minutes (`06-matching.md`).

## [0.19.2] - 2026-12-20

### Added
- `GEMINI_API_KEY_2`, an optional second Google AI Studio key. When Google refuses the first key (over its quota), Gemma and Flash calls switch to the second for 10 minutes (`06-matching.md`).

## [0.19.1] - 2026-12-20

### Fixed
- Deleting an account failed with "Database error deleting user" for anyone who had suggested a café date, or whose match partner had a payment tied to the match. Migration `0009_delete_account_fix.sql` (planned map and check-in migrations move to `0010` and `0011`; `04-database.md`).

## [0.19.0] - 2026-12-20

### Added
- **152 more demo profiles** (`scripts/demo/pool.json`, made by `scripts/demo/build_pool.mjs`): 19 in every gender × city pair, Rawalpindi included. Every hard filter leaves at least 2 in every pair, and the script checks it. Twelve archetypes keep them different. A third are twins of another demo with a similar name, so a tester still finds someone while the first is taken. Avatars are drawn by `scripts/demo/avatar.mjs` (`09-demo-and-judges.md`).
- A **date of birth calendar**: year, month, then day, with the age shown (`13-design.md`).

### Changed
- Demo profiles accept ages 18 to 99 (was 45), so older testers find them too.
- `seed_demo.mjs` loads both files, a few at once, keeps going after a failure, and takes `--pool`, `--only=` and `--jobs=`.

## [0.18.1] - 2026-12-20

### Fixed
- A signed-in browser whose account was deleted got "Something went wrong" on `/onboarding/basics`. The server now signs it out and the app sends it to sign in (`12-auth.md`).
- Unmatching failed: `match_feedback` didn't allow the `unmatch` stage or its reasons. Migration `0008_unmatch_feedback.sql` (planned map and check-in migrations move to `0009` and `0010`).
- The café picker: 24-hour times on the departures board, the line fits without scrolling, short stop names.
- Demo replies never contain dashes.

## [0.18.0] - 2026-12-20

### Added
- **Chat** between matches once both say yes: live messages, a brewing cup while the other person types, icebreakers, and notes from Brewmance (`16-chat-and-dates.md`, `07-api.md`).
- **AI replies for demo profiles**, always labelled as AI, at most 40 per match (`16-chat-and-dates.md`; CLAUDE.md rule 6).
- **Unmatch, block and report.** Unmatching or blocking ends the match and closes the chat for good: nobody can reply.
- **The café date:** real cafés in each city as stops on a coffee line, a departures board of times, "Let the Guard pick", the other person's answer, and the date as a ticket. Coupons come later.
- **The team's chat brief:** a closed chat disappears from both screens; messages are kept 60 days for reports, then deleted by the daily cron; demo replies use a fuller persona and text according to their social battery; chat replies try Gemini Flash, then OpenRouter (optional `OPENROUTER_API_KEY`), Gemma and Groq. The privacy page covers chats.
- Migration `0007_chat_and_dates.sql`: `messages`, `blocks`, `reports`, `take_slot`/`free_slot`, and 19 real cafés (the "Demo Café" rows are switched off).

### Changed
- Open question 12 (no chat) and 14 (real cafés) are decided (`11-open-questions.md`).

## [0.17.4] - 2026-12-20

### Fixed
- "Show me different jars" on the love coins question did nothing: the click event reached the deal function as a topic tab, which failed without a word. It now deals ten new jars.

### Changed
- The second line while the vibe profile brews now reads "Seeing how your answers fit together…".

## [0.17.3] - 2026-12-20

### Added
- Live results: the site is up at https://brewmanceapp.vercel.app; `prod_check.mjs` passes 15/15 there; Vercel's DDoS protection challenges scripted bursts (`10-build-plan.md`, "Production tests").

## [0.17.2] - 2026-12-20

### Added
- `.github/workflows/deploy.yml`: every push to `production` deploys `apps/web` to the Vercel project `brewmanceapp` with the Vercel CLI, using the repo secret `VERCEL_TOKEN` (`02-architecture.md`, "Hosting"; README; CLAUDE.md).

### Changed
- Vercel is no longer linked through its GitHub app (the repo and the Vercel account belong to different people), so there are no automatic preview links.

## [0.17.1] - 2026-12-20

### Added
- Production tests `scripts/prod_check.mjs` and `scripts/stress.mjs`, with the results (`10-build-plan.md`, "Production tests").

### Fixed
- Clicks at the same moment made several match runs, and a duplicate pick could ask the AI again and mark the run "nobody fits". Runs now dedupe and each AI step is claimed by one caller (`06-matching.md`, "The run").

## [0.17.0] - 2026-12-20

### Added
- Hosting decided: Vercel Hobby at `brewmanceapp.vercel.app`, from the `production` branch, region `syd1` next to Supabase, with the alternatives and why they were turned down (`02-architecture.md`, "Hosting"; README).
- A daily keep-awake cron for the ML Space and Supabase, `GET /api/cron/keep-awake`, and the `CRON_SECRET` env var (`07-api.md`, `.env.example`, CLAUDE.md).

### Changed
- Supabase's Site URL and Redirect URLs now list the live address and preview links (`12-auth.md`).

## [0.16.1] - 2026-12-20

### Added
- A ninth demo profile, **Zara (Test)**, in Islamabad, for testing a specific match (`09-demo-and-judges.md`).

## [0.16.0] - 2026-12-20

### Added
- The AI chain the team chose: Gemma small, then large, then both again, then Groq, then Gemini Flash on the same Google key (`02-architecture.md`, `06-matching.md`, README, CLAUDE.md). New env vars `GEMMA_LARGE_MODEL` and `GEMINI_FLASH_MODEL` (`.env.example`).
- Failure screens: *Your vibe didn't finish brewing* at the end of sign-up and *The match train hit a signal* during a match run, each with Try again and a way back (`06-matching.md`, "The wait").
- The match wait is now an event: the Guard changes at each step, traits arrive as luggage tags, a train rides the route, the line changes every ~22 seconds, and a celebration plays when the match lands.
- The signal map `m1` (4,294 rows) is checked in and loaded, and the demo profiles were rebuilt with signals. `MATCH_MIN_SCORE` calibration numbers (`06-matching.md`).

### Changed
- The Photo verified badge isn't needed to match while testing: `require_photo_badge()` in migration `0006` and `REQUIRE_PHOTO_BADGE` in the app, off for now (`06-matching.md`).
- Gemma retries quickly with growing waits (about 1, 2, 4 s) instead of one long pause, because its busy errors usually clear within seconds.
- The vibe profile's route allows 200 seconds, enough for the whole chain. The stored model names the Gemma model that actually answered.
- With only one candidate, the AI pick is skipped.
- If the database is missing `personalities.signals`, the vibe profile still saves, and the server logs which migration to apply.
- People already in the pool whose vibe profile has no signals get it rebuilt by the match screen before the run; `POST /api/answers/complete` accepts `waiting` and `on_cooldown` too (`07-api.md`).

## [0.15.0] - 2026-12-20

### Added
- Matching algorithm v1: the gate, signals, rhythm, fit, score, shortlist, the AI pick and the reveal, with every choice recorded (`06-matching.md`).
- Migration `0006`: `gate_candidates()`, `create_match()` (re-checks the gate), `signal_map`, `personalities.signals`, `match_breakdowns`, `match_runs`, `matches.reveal`, `profiles.waiting_since` and `match_feedback.reason_code` (`04-database.md`).
- `/match`: the departures-board wait, the reveal and Accept / Not for me; `/match/brain`, the judges' brain view (`13-design.md`).
- `scripts/build_signal_map.mjs`, `scripts/e2e_gate.mjs` and `scripts/e2e_matching.mjs`.

### Changed
- The gate audit fixed ten holes (`06-matching.md`, "The gate").
- The vibe prompt (`p9`) also refines the person's signals, in the same call.
- The political topic never reaches an AI model: their match gets a fixed note instead (`INTRO_VERSION` `i2`).
- The planned café map and safety check-in are now migrations `0007` and `0008`.

## [0.14.0] - 2026-12-20

### Changed
- Gemma is now the main AI model and Groq the backup, with a time budget per call (`02-architecture.md`, `06-matching.md`, README, CLAUDE.md, `.env.example`).
- The coffee plant may reach the AI, but only as its stage name, never the number. The checked answer keeps only the stage (`14-connection-points.md`, CLAUDE.md). Vibe prompt `p8`.

### Removed
- The "Still brewing?" option on the coffee plant. Old answers that have it are read without it.

## [0.13.0] - 2026-12-20

### Added
- Eight demo profiles for testing matching, with illustrated avatars, and `scripts/seed_demo.mjs` to add, refresh or remove them (`09-demo-and-judges.md`).

### Changed
- `MATCH_MIN_SCORE` is 0.1 while testing (`06-matching.md`, `.env.example`).

## [0.12.0] - 2026-12-20

### Changed
- The three topics are no longer used for matching or the vibe profile. Any number from one to three can be filled, 280 characters each, and they're retold for the person's match (`14-connection-points.md`, `06-matching.md`).
- The topics screen, and green ripe coffee cherries (`13-design.md`).

### Added
- `lib/intro.ts` and `traits.intro`: the notes for their match, shown on their own profile first.

## [0.11.0] - 2026-12-20

### Added
- The social battery asks how people recharge, saved as `recharge_hours`, with all three answers in `traits.battery` (`14-connection-points.md`).
- Red and green flags grouped by 20 traits, one card from each of six (`14-connection-points.md`).
- How the profile's social label is chosen (`14-connection-points.md`).

### Changed
- The profile shows three battery meters instead of the introvert-to-extrovert line, and little stations on the track (`13-design.md`).
- Vibe prompt `p7`: the recharge answer, and the trait behind each flag card.

## [0.10.1] - 2026-12-20

### Added
- What works when testing from a phone or another laptop (`05-verification.md`).

### Fixed
- Photos couldn't be uploaded from another device over plain `http`.

## [0.10.0] - 2026-12-20

### Added
- Two questions from the team: **love coins** and **the coffee plant** (`14-connection-points.md`). 500 jars, and migration `0005`.
- `traits.love`: coins for each tag, for the matching algorithm.

### Changed
- Vibe prompt `p6` reads the love coins. The coffee plant is never sent to an AI model.
- A saved vibe profile is rebuilt only when an answer the AI reads has changed.
- The planned café map and safety check-in migrations are now `0006` and `0007`.

## [0.9.0] - 2026-12-20

### Added
- Random cards from large pools, the text files they come from and how to change them (`14-connection-points.md`).
- 41 more coffee facts, shown at random (`15-coffee-facts.md`).
- Skipping the selfie (`05-verification.md`), deleting a profile (`07-api.md`), and signing out from every screen (`03-user-flows.md`).

### Changed
- The briefcase, flag, phone and battery games (`13-design.md`).
- Vibe prompt `p5`, with a nickname and a coffee order (`06-matching.md`).
- The Guard's coffee goes cold after 15 seconds instead of 30.

### Fixed
- "Get started" no longer carries on with a judge's profile.

## [0.8.0] - 2026-12-20

### Added
- Two personality games, red or green flag and your phone at 9pm, and kinds of introvert and extrovert (`14-connection-points.md`, migration `0004`).
- The end-of-sign-up train and spectrum, and the playable question designs (`13-design.md`).

### Changed
- Vibe prompt `p4`.
- Judges' profiles no longer claim verified badges (`09-demo-and-judges.md`).
- The planned café map and safety check-in migrations are now `0005` and `0006`.

## [0.7.0] - 2026-12-20

### Added
- `15-coffee-facts.md`: the "Did you know?" notes, their rules and sources.
- Groq is the main AI and Gemma the backup (`06-matching.md`, `02-architecture.md`).

### Changed
- Every screen is a train ticket (`13-design.md`).
- Vibe prompt `p3`. Political answers are never sent to an AI model (`14-connection-points.md`).

## [0.6.4] - 2026-12-19

### Added
- Rules that keep the landing page smooth on older laptops (`13-design.md`).

## [0.6.3] - 2026-12-19

### Changed
- Landing page tickets now arrive whole and tear apart, instead of joining from two halves (`13-design.md`).

## [0.6.2] - 2026-12-19

### Changed
- Landing page tickets arrive as two halves that join (`13-design.md`).

## [0.6.1] - 2026-12-19

### Changed
- The landing page scroll story and two new Guard poses, `typing` and `drinking` (`13-design.md`).

## [0.6.0] - 2026-12-19

### Added
- `14-connection-points.md`: the hard and soft connection points, must-haves and how the questions work.
- `/api/details`, `/onboarding/details` and the `profile_details` table (migration `0003`).
- Design rules for computers first, railway tracks and the landing page trains (`13-design.md`).

### Changed
- The planned café map and safety check-in migrations are now `0004` and `0005`.
- Vibe prompt `p2` adds the introvert to extrovert score and keeps political views private.

### Decided
- People choose their own must-haves, and they work in both directions.
- 5 to 10 briefcase items, with more scenes for more items. Only one of the three topic tabs is required.
- Everything stays editable until matching starts, not only until the questions are finished.

## [0.5.0] - 2026-12-19

### Added
- Going back during sign-up, and the rules for correcting details (`12-auth.md`).
- `GET` and `PUT /api/basics`.

### Decided
- Basics and photos are editable until sign-up is finished. Changing photos, date of birth or gender after the selfie check means taking it again.

## [0.4.0] - 2026-12-19

### Added
- `13-design.md`: The Line look, colours, type, the Guard mascot and brand files.

### Decided
- The app uses The Line look, with the Guard as its mascot: a coffee cup with a conductor's cap and cupid's wings.
- After 30 seconds without activity, the Guard's coffee goes cold.

## [0.3.0] - 2026-12-19

### Changed
- Vibe profiles interpret the answers as a set instead of listing them, and talking points are new questions (prompt `p1`).

### Decided
- If Gemma is unavailable, the app says so and offers a retry. It never shows made-up insights or uses them for matching.

## [0.2.0] - 2026-12-19

### Added
- `12-auth.md`: sign-in methods, routing, password reset and dashboard settings.
- Diagrams: "Sign-in & routing" and "Safety check-in".
- Planned migrations `0003` (café map and coupons) and `0004` (safety check-in).
- Rule 13 in `CLAUDE.md`: docs change in the same commit as the app. Docs versioning in `CONTRIBUTING.md`.

### Changed
- Architecture, API, caching, judge pass and build plan now match the app as built, including AI vibe profiles.
- The database doc covers migration `0002`.

### Decided
- Sign in with Google, email + password, or a judge pass. Phone codes are roadmap, because SMS costs money.
- "Confirm email" stays off for the competition.
- Café discovery uses a Leaflet map with OpenStreetMap tiles.
- Coupons are flat PKR amounts per café, not percentages.
- A safety check-in runs during booked dates.

## [0.1.0] - 2026-12-19

### Added
- Initial plan: product, architecture, user flows, database, verification, matching, API, caching, demo, build plan and open questions.
