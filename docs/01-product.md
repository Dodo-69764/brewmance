# 01 · Product

Docs version: v0.17.3 · Last updated: 2026-12-20

## One-liner
**Brewmance: AI matchmaking that sets up first dates at local coffee spots.**

App name and team name are final: **Brewmance** by **Team Cupid 2.0**.

## The problem
- Dating apps in Pakistan have a heavy gender imbalance: far more men than women.
- Swiping floods women with low-effort likes and leaves most men with nothing.
- Meeting a stranger from an app feels unsafe, and there's no neutral place to go.

## Our answer
1. **One match at a time.** Nobody gets flooded. If there's no good match yet, you wait in a pool until someone who fits signs up.
2. **AI-read personality.** Quirky questions replace the usual form. AI reads the answers and writes a short "vibe profile", and matching runs on that.
3. **A safe first date.** Matched pairs pick a slot at a partner café and get a coupon for a flat PKR amount off. The date is public, short and low-pressure.
4. **Verified people.** Two badges come from one live selfie: the face matches your photos, and your estimated age fits the age you claimed.

## Rules that are fixed
- **18+ only.** No exceptions.
- **City, not location.** We store the city name only. Coordinates are never saved.
- **One active match per person**, always.
- **Everything runs on free tiers** for the competition.

## Feature list

### In the 72-hour build
| Feature | Notes |
|---|---|
| Sign-up / sign-in | Google, or email + password. Judges use a pass code (anonymous sign-in). A required 18+ and Terms checkbox. See `12-auth.md` |
| Basics | Name, date of birth (claimed), gender, who they're looking for, age range, city (dropdown) |
| Connection points | Height, education, work, religion, languages, relationship goal, and which ones are must-haves. See `14-connection-points.md` |
| Photo upload | 2–6 photos, resized **in the browser** (display copy plus thumbnail) |
| Live selfie verification | In-app camera only, no gallery upload. Gives two badges (see `05-verification.md`). Can be skipped and done later, but matching needs it |
| City check | Browser geolocation → reverse geocode → compare with the claimed city |
| Under-18 block | If the estimated age is under 18, the user can't match. Screen: "CNIC verification needed, coming soon" |
| Quirky questions | Briefcase with scenes, topic tabs, perfect second date, love coins, red or green flags, your phone at 9pm, the coffee plant, social battery. Cards are dealt at random from large pools, so nobody gets the same set twice in about 50 sign-ups. The team's list, with placeholder wording. See `14-connection-points.md` |
| AI vibe profile | AI turns answers into a nickname, a coffee order, a summary + traits (stored, generated once per answer set) |
| Matching | Event-triggered (sign-up, rejection, bad date). Waiting pool. Minimum score. **Placeholder scoring for now** |
| Match card | Shows the other person, the AI's "why you two might click" line and icebreakers. Accept or reject |
| Rejection feedback | "Why didn't you like them?" stored to improve matching. Cooldown for the person who rejects |
| Café booking | Pick a partner café + slot, the other person confirms, both get a voucher code |
| Post-date feedback | "Went well / didn't go well". Didn't go well → back to the pool + rematch |
| Mock payments | PKR 300 sign-up and PKR 50 per new match. Buttons only, nothing is charged |
| Leaving | Sign out from the top of every screen. Delete my profile at the bottom of the profile page |
| Demo mode | Seeded demo profiles clearly tagged **Demo profile**. Judge pass skips verification |

The app's look and its mascot, the Guard, are described in `13-design.md`.

### Planned next (decided, not built yet)
| Feature | Notes |
|---|---|
| **Café discovery map** | Leaflet + OpenStreetMap tiles (free, no API key). Cafés show as pins. Tapping one opens a card with a photo (generic placeholders for now), name, area, address, opening hours and its coupon. Then the user picks a slot |
| **Flat PKR coupons** | Each café offers a fixed amount off, e.g. PKR 500, 1,000 or 1,500. This replaces percentage discounts |
| **Safety check-in** | Partway through a booked date, the app asks both people "All good?". If someone taps "No" or doesn't answer, they can share the café, the time and their match's first name with a trusted contact, using a prepared share or WhatsApp link. No SMS costs |

**Map rules:** follow OpenStreetMap's tile usage policy. Always show the "© OpenStreetMap contributors" credit, keep use light, and never bulk-download tiles.

### Roadmap (pitch only, not built)
- **CNIC appeal:** if your age is flagged, upload your CNIC to prove your age (OCR + face match against the card photo).
- Liveness challenge (blink / turn head) to stop photo-of-a-photo attacks.
- Real payments (JazzCash / Easypaisa / Safepay).
- Café partner portal (manage slots, scan vouchers).
- Push notifications.
- Phone number sign-in (SMS codes cost money).

## Pricing (not final, mocked in the build)
- PKR 300 to sign up
- PKR 50 per new match
