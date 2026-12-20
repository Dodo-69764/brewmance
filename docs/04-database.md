# 04 · Database (Supabase Postgres + pgvector)

Docs version: v0.19.1 · Last updated: 2026-12-20

The full SQL is in `supabase/migrations/`: `0001_init.sql`, then `0002_privacy_slots_judges.sql` (hides dates of birth and face embeddings from browsers, locks photos after verification, refills café slots, redeems judge passes). `0001` has been tested on Postgres 16 with pgvector: the 18+ block, one-active-match rule, candidate search and row-level security all behave as described below.

## Golden rule: nothing is lost, nothing is done twice
Every expensive result is saved **the first time** it's computed, **next to the input it came from**:

| Expensive thing | Saved in | Reused when |
|---|---|---|
| Face embedding of a profile photo | `photos.face_embedding` | Every selfie check compares against stored embeddings. Photos are never reprocessed |
| Selfie check result | `verifications` (all scores, est. age/gender) | Shown on "why did I fail?". Badges copied onto `profiles` |
| AI vibe profile + embedding + signals | `personalities` (+ `answers_hash`, which includes the signal map version, and `prompt_version`) | Regenerated **only** if the answers, the map version or the prompt version change |
| Signal map (tags per answer card) | `signal_map` + `supabase/questions/signal_map.json` | Built once before launch; rebuilt only by hand, with a new `map_version` |
| Match reveal (cards, why, icebreakers) | `matches.reveal` (+ `why_text`, `icebreakers`) | Generated once per match |
| How a match was made | `match_breakdowns.breakdown` | Saved once per match; the brain view only reads it |
| Signed photo URLs | `photos.signed_url` + expiry | Reused until they're close to expiry, so the browser cache keeps working |

## ER diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "id"
    CITIES ||--o{ PROFILES : "city_id"
    CITIES ||--o{ CAFES : "city_id"
    PROFILES ||--o| PROFILE_DETAILS : "user_id"
    PROFILES ||--o{ PHOTOS : "user_id"
    PROFILES ||--o{ VERIFICATIONS : "user_id"
    PROFILES ||--o{ ANSWERS : "user_id"
    QUESTION_BANK ||--o{ ANSWERS : "question_id"
    PROFILES ||--o| PERSONALITIES : "user_id"
    PROFILES ||--o{ MATCHES : "user_a / user_b"
    MATCHES ||--o{ MATCH_FEEDBACK : "match_id"
    MATCHES ||--o| MATCH_BREAKDOWNS : "match_id"
    PROFILES ||--o{ MATCH_RUNS : "user_id"
    MATCH_RUNS }o--o| MATCHES : "match_id"
    MATCHES ||--o| BOOKINGS : "match_id (one active)"
    CAFES ||--o{ CAFE_SLOTS : "cafe_id"
    CAFE_SLOTS ||--o{ BOOKINGS : "slot_id"
    PROFILES ||--o{ PAYMENTS : "user_id"
    MATCHES ||--o{ MESSAGES : "match_id"
    PROFILES ||--o{ MESSAGES : "sender_id"
    PROFILES ||--o{ BLOCKS : "blocker_id / blocked_id"
    PROFILES ||--o{ REPORTS : "reporter_id / reported_id"
    BOOKINGS ||--o{ SAFETY_CHECKINS : "booking_id (planned)"
    PROFILES ||--o{ SAFETY_CHECKINS : "user_id (planned)"

    PROFILES {
        uuid id PK
        text display_name
        date claimed_dob
        gender_t gender
        gender_t seeking
        smallint pref_age_min
        smallint pref_age_max
        smallint city_id FK
        bool city_verified
        bool badge_photo_verified
        bool badge_age_verified
        user_status_t status
        timestamptz cooldown_until
        bool is_demo
        bool is_judge
        bool signup_paid
        timestamptz waiting_since "0006"
    }
    PERSONALITIES {
        uuid user_id PK
        text summary
        jsonb traits
        vector embedding
        jsonb signals "0006, server-only"
        text answers_hash
        text prompt_version
    }
    MATCHES {
        uuid id PK
        uuid user_a FK
        uuid user_b FK
        real score
        match_status_t status
        text algo_version
        jsonb reveal "0006"
    }
    MATCH_BREAKDOWNS {
        uuid match_id PK "0006, server-only"
        jsonb breakdown
    }
    MATCH_RUNS {
        uuid id PK "0006, server-only"
        uuid user_id FK
        match_trigger_t trigger
        text step
        jsonb state
        uuid match_id FK
    }
    SIGNAL_MAP {
        text map_version PK "0006, server-only"
        text source PK
        text card_id PK
        text answer PK
        text tag PK
        real weight
        text reason
    }
    PROFILE_DETAILS {
        uuid user_id PK
        smallint height_cm
        text education
        text occupation
        text religion
        text_array languages
        text goal
        text_array must_haves
        smallint pref_height_min
        smallint pref_height_max
    }
    PHOTOS {
        uuid id PK
        uuid user_id FK
        smallint position
        text path_display
        text path_thumb
        vector512 face_embedding
        text signed_url
    }
    VERIFICATIONS {
        uuid id PK
        uuid user_id FK
        jsonb similarities
        smallint photos_matched
        real est_age
        gender_t est_gender
        smallint claimed_age
        text city_detected
        bool photo_badge
        bool age_badge
        bool under18_flag
        bool gender_mismatch_flag
    }
    QUESTION_BANK {
        text id PK
        question_kind_t kind
        text prompt
        jsonb options
        bool is_placeholder
    }
    ANSWERS {
        uuid user_id PK
        text question_id PK
        jsonb value
    }
    PERSONALITIES {
        uuid user_id PK
        text summary
        jsonb traits
        vector768 embedding
        text answers_hash
        text prompt_version
    }
    MATCHES {
        uuid id PK
        uuid user_a FK
        uuid user_b FK
        real score
        text why_text
        jsonb icebreakers
        match_status_t status
        match_response_t a_response
        match_response_t b_response
        match_trigger_t trigger
        text algo_version
    }
    MATCH_FEEDBACK {
        uuid id PK
        uuid match_id FK
        uuid user_id FK
        text stage
        bool went_well
        text reason
    }
    CAFES {
        uuid id PK
        text name
        smallint city_id FK
        smallint discount_percent "replaced by coupon_pkr"
        bool is_placeholder
        float lat "planned in 0010"
        float lng "planned in 0010"
        text image_url "planned in 0010"
        jsonb opening_hours "planned in 0010"
        int coupon_pkr "planned in 0010"
        text coupon_terms "planned in 0010"
    }
    SAFETY_CHECKINS {
        uuid booking_id PK "planned in 0011"
        uuid user_id PK "planned in 0011"
        text status "planned in 0011"
        timestamptz created_at "planned in 0011"
    }
    CAFE_SLOTS {
        uuid id PK
        uuid cafe_id FK
        timestamptz starts_at
        smallint capacity
        smallint booked_count
    }
    BOOKINGS {
        uuid id PK
        uuid match_id FK
        uuid slot_id FK
        uuid proposed_by FK
        booking_status_t status
        text voucher_code
    }
    MESSAGES {
        bigint id PK
        uuid match_id FK
        uuid sender_id FK
        text kind
        text body
    }
    BLOCKS {
        uuid blocker_id PK
        uuid blocked_id PK
        uuid match_id FK
    }
    REPORTS {
        uuid id PK
        uuid reporter_id FK
        uuid reported_id FK
        text reason_code
        text status
    }
    PAYMENTS {
        uuid id PK
        uuid user_id FK
        text kind
        int amount_pkr
        text status
    }
```

(`judge_passes` stands alone: `code`, `label`, `uses_left`, `expires_at`. Only the server can see it.)

## `0006`: matching v1
Written for algorithm v1 (`06-matching.md`):
- `today_pk()`: today's date in Pakistan. `age_years()` and the 18+ check use it.
- `profiles.waiting_since`, kept by a trigger: when the person joined the waiting pool.
- `signal_map`: the tags each answer card drops (server-only).
- `personalities.signals`: pooled and refined signals. Match partners can't read this column (column grants).
- `meets_must_haves()` replaced: a blank point never passes, and "prefer not to say" or "other" is never the same religion.
- `matchable()` and `gate_candidates()`: the gate, checked from both sides.
- `require_photo_badge()`: whether matching needs the Photo verified badge. It returns false while testing; change it together with `REQUIRE_PHOTO_BADGE` in the app.
- `match_breakdowns` (server-only) and `matches.reveal`.
- `create_match()`: locks both people, re-checks the gate, then creates the match and its breakdown.
- `match_runs` (server-only): the steps of each match run.
- `match_feedback.reason_code`: `no_click`, `too_different`, `not_my_type`, `schedule` or `other`.

## `0007`: chat and the café date
For `16-chat-and-dates.md`:
- `messages`: one row per chat message (`text`, `ai` for a demo profile's AI reply, `system` for Brewmance's notes). The two people in the match can read them; only the server writes. In the Realtime publication.
- `blocks` (blocker, blocked, match) and `reports` (reason, details, status `open` / `reviewed` / `closed`). Each person reads only their own rows.
- `take_slot()` and `free_slot()`: take and give back a café table atomically (server-only).
- 19 real cafés in the four cities; the "Demo Café" rows are switched off (`active = false`).

## `0008`: unmatch feedback
`match_feedback` accepts `stage = 'unmatch'` and the unmatch reasons `no_spark`, `met_someone`, `not_ready` and `uncomfortable` (0007 forgot to allow them, so unmatching failed).

## `0009`: deleting an account
Two foreign keys had no delete rule, so deleting an account ("Delete my profile", or an admin delete) failed with "Database error deleting user":
- `bookings.proposed_by` is now `on delete cascade`. Anyone who had suggested a café date couldn't be deleted. Bookings belong to a match, which goes with either person anyway.
- `payments.match_id` is now `on delete set null`. A payment is the payer's record, so it stays when the other person's deletion removes the match.

Every other foreign key to `profiles` or `matches` already cascades or sets null; the ones left without a rule point at fixed lists (cities, questions, café slots).

## Planned migrations (not applied)
The numbers start at `0010` because `0009` fixes account deletion.

**`0010`: café map and coupons.** Adds to `cafes`:

| Column | Type | Use |
|---|---|---|
| `lat`, `lng` | double precision | Map pin. These are café locations, never users' locations |
| `image_url` | text | Card photo. Generic placeholders for now |
| `opening_hours` | jsonb | Hours for each day |
| `coupon_pkr` | int | Flat amount off, e.g. 500, 1000 or 1500 |
| `coupon_terms` | text | Short conditions |

`coupon_pkr` replaces `discount_percent`.

**`0011`: safety check-in.** New table `safety_checkins` (`booking_id`, `user_id`, `status`, `created_at`), with one row per person per booking. `status` is `ok`, `not_ok` or `no_answer`. People can read only their own rows, and the server writes them. We never store who someone shared with.

## Table notes

| Table | Purpose | Who writes |
|---|---|---|
| `cities` | Cities with partner cafés (seeded: Karachi, Lahore, Islamabad, Rawalpindi) | Seed |
| `profiles` | One row per user. Claimed DOB/gender/seeking/city **can't be edited once matching starts** (like Bumble). Until then, the server lets people correct them (see `12-auth.md`). Badges and status are server-only | Client inserts basics. Client may update only name, bio and age range. Server does the rest |
| `profile_details` | Hard connection points and must-haves. Includes religion, so **no browser can read it** (see `14-connection-points.md`) | Server |
| `photos` | 2–6 photos, display (1080px WebP) + thumb (320px). Face embedding computed once | Server (after the browser uploads to Storage) |
| `verifications` | Every selfie attempt with all scores. The selfie image is **not** stored | Server |
| `question_bank` | The eight questions. `kind` decides how each is shown. `options` holds the whole pool of cards, loaded from `supabase/questions/` by `scripts/load_questions.mjs`. Wording is a **placeholder** | Seed / admin |
| `answers` | One row per user per question, value as JSON. `value.deal` lists the cards that person was given | Client |
| `personalities` | AI summary + traits + EmbeddingGemma vector + signals + `answers_hash`. A match partner can read the summary and traits, never the signals | Server |
| `signal_map` | The tags, weights and reasons each answer card drops (`06-matching.md`) | `scripts/load_questions.mjs` |
| `matches` | One row per pair (`user_a < user_b`). A pair is never matched twice. **One active match per person** (enforced by trigger) | Server |
| `match_feedback` | Rejection reasons (a `reason_code` button plus optional text) and post-date feedback | Server |
| `match_breakdowns` | How each match was made, for the judges' brain view. Never religion or the political topic | Server only |
| `match_runs` | Each match run's steps, so a refresh picks the run up again | Server only |
| `cafes`, `cafe_slots` | Partner cafés (placeholders until real partners sign) and bookable slots | Seed / admin |
| `bookings` | Slot proposal → confirmation → voucher code. One active booking per match | Server |
| `payments` | **Mock** payments only (`status = 'mock_paid'`) | Server |
| `judge_passes` | Pass codes for judges | Server only |

## Security model
- **RLS is on for every table.**
- Users read their own rows, plus their **match partner's** profile, photos and personality (through the `is_match_partner()` function).
- Anything that grants trust (badges, status, verification results, matches, bookings) is written by the **Next.js server with the service-role key**, never from the browser.
- `find_candidates()`, `gate_candidates()` and `create_match()` are locked to the service role.
- Storage bucket `photos` is **private**. Users can write and read only `photos/{their uid}/…`. Partners see each other's photos through long-lived signed URLs that the server creates.

## The gate: `gate_candidates(user)`
Returns every candidate who passes the gate from both sides (the full list is in `06-matching.md`). `create_match()` runs it again inside its transaction.

## Old matching helper: `find_candidates(user, limit)`
Kept until nothing uses it; `lib/matching/run.ts` uses `gate_candidates()`.
Applies the hard filters, then orders by **placeholder** cosine similarity of the personality embeddings:
- each person meets the other's must-haves (`meets_must_haves()`)
- in the waiting pool, same city
- gender ↔ seeking match both ways
- each person's age is inside the other's preferred range
- candidate is photo-verified (demo and judge accounts count as verified)
- demo profiles are never matched with each other. Judges are matched only with demo profiles
- the pair has never been matched before

> Replaced by algorithm v1 (`matches.algo_version = 'v1'`).
