# 07 · API

Docs version: v0.19.3 · Last updated: 2026-12-20

## Next.js route handlers (`apps/web/app/api/...`)
Every handler checks the Supabase session on the server. Writes that grant trust use the **service-role** client in `lib/supabase/admin.ts` (server-only).

| Method | Path | Does | Notes |
|---|---|---|---|
| GET | `/auth/callback` | Finishes Google sign-in and reset links, then redirects to the right step | `?next=` accepts only our own pages |
| GET | `/api/me` | Own profile, photos and the next step | Uses `lib/auth/next-step.ts` |
| DELETE | `/api/me` | Deletes my photo files and account. The database removes everything else with it | Can't be undone. `/me` asks twice. If they have a match when this is built in, the other person must go back to `waiting` |
| POST | `/api/judge/redeem` | `{code, terms, basics}` → checks a judge code, signs in anonymously, creates the judge profile (`is_judge`, badges granted) | Decrements `uses_left` |
| GET | `/api/basics` | My own basics, to fill the form in again | The only way to read a date of birth back |
| PUT | `/api/basics` | Creates the profile, or corrects it until matching starts | 18+ enforced here and by the DB. Changing the date of birth or gender after the selfie check resets it |
| GET, PUT | `/api/details` | My own connection points and must-haves | The only way to read them. Editable until matching starts |
| POST | `/api/photos/register` | After the browser uploads to Storage: calls ML `/v1/faces/embed`, saves the photo row + embedding + signed URL | Refuses photos with 0 or >1 faces |
| POST | `/api/verify` | Selfie (base64) + detected city → ML `/v1/verify` → badge rules → `verifications` row → profile update | The selfie is not stored. Also open to people who skipped it |
| POST | `/api/verify/skip` | Goes on to the questions without a selfie or badges | Needs 2 photos |
| POST | `/api/answers/complete` | Called when the questions are done, and by the match screen to refresh a profile made before signals existed: hashes the answers, builds the vibe profile if anything changed (AI + embed). Allowed in `questions`, `waiting` and `on_cooldown`. Returns `ready: false` if every AI model was busy | Idempotent and cached. Every answer is checked against `question_bank`. Up to 200 s |
| GET | `/api/match` | My status, my latest match run, and my match with its card, reveal and the shared week | Never calls the AI. Also lazily expires matches older than 48 h |
| POST | `/api/match/start` | Step 1 of a run: mock payment, join the pool, gate, score, shortlist (`06-matching.md`) | Resumes a run under 110 s old instead of starting another |
| POST | `/api/match/pick` | Step 2: `{run_id}`. The AI picks from the shortlist, then `create_match()` | Gemma 25 s, Groq 15 s, then the code's pick |
| POST | `/api/match/reveal` | Step 3: `{run_id}`. The AI writes the reveal once per match | Template if no model answers in time |
| POST | `/api/match/respond` | `{accept: true}` or `{accept: false, reason_code, reason?}` | Passing: cooldown for me, the other person back to `waiting` |
| GET | `/api/match/brain` | Judges only: the saved breakdown of their match | 404 for everyone else |
| POST | `/api/match/:id/feedback` | `{stage, reason?, went_well?}` | `post_date` + not went_well → `bad_date` re-match |
| POST | `/api/match/next` | "Find my next match" after the cooldown or from `dating` | `cooldown_over` trigger |
| GET | `/api/chat` | The chat with my match: who they are, whether it's open, icebreakers, the last 200 messages | Never calls the AI. A closed chat comes back with no messages (`16-chat-and-dates.md`) |
| POST | `/api/chat/send` | `{body}` → saves a message. If the match is a demo profile, its AI reply is written after the response | 409 once the match has ended; 20 a minute; 40 AI replies per match |
| POST | `/api/chat/unmatch` | `{reason_code?, reason?}` → match `cancelled`, booking cancelled, chat closed | Cooldown for me, the other person back to `waiting` |
| POST | `/api/chat/block` | `{report?: {reason_code, details?}}` → blocks, ends the match if open | The other person only sees "This chat is closed" |
| POST | `/api/chat/report` | `{reason_code, details?}` → a report for the team | The chat stays open |
| GET | `/api/booking` | Cafés in my city with open times for 7 days, and the current booking | Tops up slots with `ensure_cafe_slots` |
| POST | `/api/booking/propose` | `{slot_id}` → takes a table, suggestion in the chat | Demo profiles say yes at once |
| POST | `/api/booking/respond` | `{accept}` → the other person's answer: match `booked`, or the table is freed | |
| POST | `/api/booking/cancel` | Calls off the suggestion or the date | The match goes back to `accepted` |
| POST | `/api/pay/mock` | `{kind: 'signup' \| 'match'}` → payments row (`mock_paid`) | No real money |
| GET | `/api/cron/keep-awake` | Daily Vercel Cron: wakes the ML Space, touches Supabase, and deletes chats from matches that ended over 60 days ago (unless a report is open) | Needs `Authorization: Bearer $CRON_SECRET`, else 401 |

## ML service (`services/ml`, Hugging Face Space)
See `05-verification.md` for the request and response bodies.

| Method | Path |
|---|---|
| GET | `/health` |
| POST | `/v1/faces/embed` |
| POST | `/v1/verify` |
| POST | `/v1/text/embed` |

Auth: the `X-Service-Key` header must equal `ML_SERVICE_KEY`. CORS: none needed (only the Next.js server calls it).

## Client-only calls
- Supabase Auth (sign-up, sign-in, reset password, session)
- Supabase Storage upload to `photos/{uid}/...`
- Reads of own data under RLS (profile, answers, matches, bookings)
- Supabase Realtime subscription on `matches` and `bookings`
- BigDataCloud reverse geocode (city only)

## Screens (`apps/web/app/...`)

| Route | Screen |
|---|---|
| `/` | Landing: two trains meet at the café as the page scrolls. "Get started", "I have a judge pass" |
| `/auth` | Sign up / sign in (Google or email). Shows "You're using a judge pass" to judges |
| `/auth/forgot` | Ask for a password reset email |
| `/auth/reset` | Choose a new password |
| `/start` | Sends signed-in people to their next step |
| `/terms`, `/privacy` | Draft legal pages |
| `/judge` | Enter judge pass code |
| `/onboarding/basics` | Name, DOB, gender, looking for, age range, city dropdown (editable until matching starts) |
| `/onboarding/details` | Hard connection points and must-haves (`14-connection-points.md`) |
| `/onboarding/photos` | Upload 2–6 photos, client resize, face check per photo |
| `/onboarding/selfie` | Live camera + location permission → result screen with badges |
| `/blocked` | Under-18 estimate: "CNIC verification coming soon" |
| `/onboarding/questions` | Renders `question_bank`: briefcase and scenes, topic tabs, second date, red or green flags, phone at 9pm, social battery |
| `/onboarding/pay` | Mock PKR 300 |
| `/match` | Find my match → the departures-board wait → the reveal, or the waiting list, or the cooldown |
| `/match/brain` | Judges only: how their match was made, step by step (404 for everyone else) |
| `/match/feedback` | "Why didn't you like them?" |
| `/chat` | Chat with the match: live messages, a brewing cup while they type, AI replies for demo profiles, unmatch, block and report |
| `/booking` | Café and time picker, the answer to a suggestion, and the date as a ticket. Coupons come later |
| `/date/feedback` | "How did it go?" |
| `/me` | Own profile, badges, vibe profile ("how Brewmance sees you") |
