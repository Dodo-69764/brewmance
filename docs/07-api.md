# 07 · API

Docs version: v0.14.0 · Last updated: 2026-12-20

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
| POST | `/api/answers/complete` | Called when the questions are done: hashes the answers, builds the personality if changed (AI + embed). Mock payment and `runMatching(signup)` are added with matching | Idempotent. Every answer is checked against `question_bank` |
| GET | `/api/match/current` | Current match + partner card (profile, photos, personality, why_text, icebreakers) or waiting/cooldown state | Also lazily expires matches older than 48 h |
| POST | `/api/match/:id/respond` | `{response: 'accept' \| 'reject'}` | On reject: cooldown + re-match the other person |
| POST | `/api/match/:id/feedback` | `{stage, reason?, went_well?}` | `post_date` + not went_well → `bad_date` re-match |
| POST | `/api/match/next` | "Find my next match" after the cooldown or from `dating` | `cooldown_over` trigger |
| GET | `/api/cafes?city_id=` | Partner cafés + free slots in the user's city | |
| POST | `/api/bookings` | `{match_id, slot_id}` → proposed | Demo partners auto-confirm |
| POST | `/api/bookings/:id/confirm` | Confirms, generates `voucher_code`, match → `booked`, slot `booked_count++` | |
| POST | `/api/pay/mock` | `{kind: 'signup' \| 'match'}` → payments row (`mock_paid`) | No real money |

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
| `/match` | Match card / waiting pool / cooldown countdown |
| `/match/feedback` | "Why didn't you like them?" |
| `/booking` | Café + slot picker, confirm, voucher. Planned: Leaflet map with café cards and coupons |
| `/date/feedback` | "How did it go?" |
| `/me` | Own profile, badges, vibe profile ("how Brewmance sees you") |
