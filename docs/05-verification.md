# 05 · Verification

Docs version: v0.17.4 · Last updated: 2026-12-20

Everything comes from **one live selfie** taken in the app, plus the browser's location. There's no OCR and no ID card in the 72-hour build.

## The two badges

| Badge | Colour | Rule |
|---|---|---|
| **Photo verified** | 🔵 Blue | The selfie face matches **at least 2** of the user's uploaded photos (cosine similarity ≥ `FACE_MATCH_THRESHOLD`) |
| **Age verified** | 🟢 Green | The age estimated from the selfie is **within ±5 years** of the claimed age **and** is 18 or over |

## Hard rules
1. **18+ only.** A claimed DOB under 18 is refused by the database trigger.
   - Changing photos, date of birth or gender after the check removes the badges, and the selfie has to be taken again. See `12-auth.md`.
2. **Estimated age under 18 → `blocked_age`.** This applies even when it's within ±5 of the claim (e.g. claims 19, looks 15). The user sees: *"We need to verify your age with your CNIC. This feature is coming soon."* They can't match. (The CNIC appeal is roadmap.)
3. **Age off by more than 5 years** → no green badge. The user can retake the selfie. In the roadmap they can appeal with their CNIC.
4. **Gender mismatch** (estimate differs from claim) → recorded as `gender_mismatch_flag`. In this build it's a **flag only**, not a block. See open questions.
5. **City:** the browser's location is reverse-geocoded to a city. If it matches the claimed city, `city_verified = true`. If not, the user is asked to fix their city.

## Decision logic (server, after the ML call)

```text
matched      = count(similarity >= FACE_MATCH_THRESHOLD)
photo_badge  = matched >= 2
under18      = est_age < 18
age_badge    = (not under18) and abs(est_age - claimed_age) <= AGE_TOLERANCE_YEARS (5)
gender_flag  = est_gender != claimed_gender
city_match   = normalise(detected_city) == normalise(claimed_city)

if under18:                       status = 'blocked_age'
elif photo_badge:                 status = 'questions'   (green badge optional)
else:                             stay 'onboarding', show "retake selfie / change photos"
```

> **Open point:** must users have the green badge to match, or only the blue one? The default in this build is **blue required, green shown as extra trust**. Confirm in the algorithm session.

## Skipping the selfie
"Skip for now" (`POST /api/verify/skip`) goes on to the questions with no badges. The selfie stays open from the profile ("Get photo verified") until matching starts, and a failed late try doesn't undo anything.

> **For the team to confirm:** people without the blue badge still **aren't matched**. The selfie is also our only check for under-18s, so matching without it would let anyone type a false date of birth.

## Thresholds: calibrate, don't guess
- ArcFace-style similarity scores **aren't percentages**. The same person often scores roughly 0.4–0.7, and 0.8 would reject real users.
- Start with `FACE_MATCH_THRESHOLD=0.40`. Run `scripts/calibrate_threshold.py` on the team's own photos (same person vs different people) and set the value just above the highest "different people" score.
- Age models are roughly ±5 years at best and less reliable in poor lighting. Ask for good light in the selfie UI.

## ML service (Hugging Face Space)

**Models loaded once at start-up:**
- InsightFace `buffalo_sc`: SCRFD-500MF detector + MobileFaceNet recognizer (~16 MB, 512-d embeddings)
- `genderage.onnx` from `buffalo_l` (~1.3 MB): age + gender. It isn't in `buffalo_sc`, so download that single file
- `google/embeddinggemma-300m` via sentence-transformers: 768-d text embeddings (gated, needs `HF_TOKEN` with the licence accepted)

**Endpoints** (all need the header `X-Service-Key: $ML_SERVICE_KEY`):

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/health` | — | `{ok, models}`. Also used to wake the Space |
| POST | `/v1/faces/embed` | `{image_url}` or `{image_b64}` | `{face_found, faces_count, embedding[512], det_score}`. Rejects 0 or >1 faces for profile photos |
| POST | `/v1/verify` | `{selfie_b64, photos:[{photo_id, embedding}], claimed_age, claimed_gender}` | `{similarities:{photo_id:score}, matched_count, est_age, est_gender, faces_count}` |
| POST | `/v1/text/embed` | `{texts:[...]}` | `{embeddings:[[768]...]}` |

The service is **stateless**. It never stores images or results. The Next.js server applies the badge rules and writes to the DB.

**Selfie rules in the UI:** camera only (`getUserMedia`, front camera), no file picker. Exactly one face. Good light. Compress the frame to under 2 MB before sending.

**Testing from a phone or another laptop:** `http://<your computer's address>:3000` works for everything except the selfie and the city check. Browsers only allow the camera and location on `https` or `localhost`, so the screen says so and offers "Skip for now". Both work once the app is deployed.

## City check (browser only, no server)
1. `navigator.geolocation.getCurrentPosition()` (ask once, during the selfie step)
2. `GET https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=..&longitude=..&localityLanguage=en` (free, no key, for client-side use)
3. Send only the **city name** to the server with the selfie. Coordinates are never stored.
4. Map common spellings (e.g. "Islamabad Capital Territory" → Islamabad).

It isn't tamper-proof (GPS can be faked), and that's acceptable for this app. A second check at booking time can be added later.

## Roadmap: CNIC appeal
For `blocked_age` users and users without the green badge: upload a CNIC photo → read the DOB (OCR or Gemma vision) → face-match the card photo against the selfie → delete the image and keep only the result. **Not built in the 72 hours.** In the demo, show the "coming soon" screen.
