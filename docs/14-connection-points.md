# 14 · Connection points

Docs version: v0.18.1 · Last updated: 2026-12-20

What Brewmance asks people, and why. The list comes from the team. **The scenes, options and wording are placeholders** until Daniyal confirms them, and can be changed without touching code (see "Changing the cards").

## Hard points: the facts
Asked at `/onboarding/details`, after the basics. Saved in `profile_details`.

| Point | Answer | As a must-have, it means |
|---|---|---|
| Age | Date of birth and an age range (basics) | Always applies |
| Current city | List (basics) | Always applies: same city only |
| Relationship goal | Marriage, serious, getting to know people, not sure | The same goal |
| Religion | List, with "Prefer not to say" | The same religion. Not available for "Another religion" or "Prefer not to say" |
| Education | School to doctorate | The same level or higher |
| Height | 4′6″ to 6′11″ | Within a range they choose |
| Languages | One or more | At least one in common |
| Work | Free text, 60 characters | Not available |

- **People choose their own dealbreakers.** Must-haves work in both directions: neither person is shown someone who fails the other's.
- Someone who hasn't filled in a point can't meet a must-have for it. **Demo profiles need these details too.**
- The check is `meets_must_haves()` in the database, called by `find_candidates()`. The scoring is still the placeholder.
- **Religion is sensitive.** Browsers can't read the table, the server returns only a person's own row, it isn't saved on the device, and it's never sent to an AI model.

## Soft points: the questions
Asked at `/onboarding/questions`. The AI turns the answers into the vibe profile.

| Question | `kind` | How it works |
|---|---|---|
| **Briefcase** | `briefcase` | Pack 5 to 10 of 20 items, anywhere in the case. Then answer scenes from the trip using only what's packed |
| **Three topics** | `tabs` | Movies, a political topic, and a hot topic they'd defend till death. **At least one**, and up to all three, 280 characters each. **Not used for matching:** the AI retells them for their match (see below) |
| **Perfect second date** | `pick_one` with `art` | Eight couple silhouettes, drawn in `components/date-scene.tsx` |
| **Love coins** | `coins` | Spend 100 coins, 10 at a time, on ten jars. Each jar is something a partner could do. All the coins have to be spent, and empty jars are fine |
| **Red flag or green flag** | `flags` | Six cards, each from a different trait (planning, warmth, honesty and so on). Lift the Guard's red or green flag, or use the buttons. Any card can be changed afterwards |
| **Your phone at 9pm** | `phone` | Eight notifications arrive one by one on a fake phone. Slide right to open or left to snooze, dismiss it, or send a one-tap reply |
| **The coffee plant** | `plant` | Slide to water a bean until it looks like their longest relationship (0 to 100, shown as five stages). There used to be a "Still brewing?" option; the team removed it, and old answers that have it are read without it |
| **Social battery** | `battery` | Its size (0 to 100, press and hold to fill it), how fast it drains (1 to 5), and how they recharge: watching a movie, a good night's sleep, a short drive or small trip, or a proper getaway. Solid colour is the charge, and the faded part shows how fast it goes. All three are needed |

**The more they pack, the more scenes they get:** 2 scenes with 5 or 6 items, 3 with 7 or 8, and 4 with 9 or 10.

### Random cards
Everybody is dealt their own cards, so signing up twice never feels like the same form.

| Pool | Cards | Each person gets | Sign-ups before this browser repeats one |
|---|---|---|---|
| Red and green flags | 300 (15 for each of 20 traits) | 6, from 6 different traits | 50 |
| Briefcase scenes | 203 | 4 | 50 |
| Phone notifications | 400 (100 for each pair of letters) | 8 (2 for each pair) | 50 |
| Love coin jars | 500 (50 for each kind) | 10 (1 of each kind) | 50 |
| Trips, second-date situations, and questions on each topic tab | 50 of each | 1 of each | 50 |
| Things to pack | 32 | 20 to choose from | Overlap every time |

- **The second-date pictures, the plant's five stages and the battery question don't change.** "Play again", "Ask me something else" and "Show me different jars" also use up cards.
- `lib/deal.ts` deals them in the browser and remembers what it has shown. On another device the cards are random, so an overlap is possible but a repeated set isn't realistic.
- The cards are saved with the answer (`deal`). The server checks that they're a full, real hand before anything reaches the AI.

### Changing the cards
1. Edit the text files in `supabase/questions/`: one card per line.
2. From `apps/web`, check them: `node ../../scripts/load_questions.mjs`. It also prints how many sign-ups each pool lasts.
3. Load them: `node --env-file=.env.local ../../scripts/load_questions.mjs --apply`.

Saved profiles aren't affected. Someone halfway through a question whose card was edited is dealt a new one. A new database needs step 3 once, after the migrations.

**Love coins:** there are ten kinds of jar, and everybody gets one of each: words, surprise, acts, gifts, time, touch, adventure, family, goals and space. `traits.love` saves the coins for each tag, including the zeros, for example `{ "quality_time": 60, "gifts": 0, ... }`. A jar with two tags gives its coins to both, so the numbers don't add up to 100. The AI may describe how someone likes to be cared for, but never mentions coins or jars.

**The coffee plant reaches the AI only as its stage.** The team decided the AI may read it, but **only the stage name** ("young plant"), never the 0 to 100 number. The browser saves `{ "growth": 0-100 }` so the slider can be drawn again; the checked answer keeps only the stage id, so moving the slider within a stage rebuilds nothing. The AI is told it's a loose hint about staying power, that a bean or a sprout is never a bad sign, and never to mention the plant, relationships or anyone's past. In matching it's a small "steady" nudge only (see `06-matching.md`), and a short relationship is never a negative signal.

**The social battery is saved as numbers:** `{ "capacity": 0-100, "drain": 1-5, "recharge_hours": 3 | 8 | 48 | 168 }`. The hours stand for the four answers: 3 for a movie, 8 for sleep, 48 for a short trip and 168 for a proper getaway. The app copies all three to `traits.battery` so matching can read them together.

**Red and green flags by trait:** `supabase/questions/flags.txt` groups the cards under 20 traits. Each person gets six different traits and one random card from each, so two friends see different cards that ask about the same things. The AI is told which trait each card tests. Some cards show the trait and some show its opposite (for example "They tell white lies to keep the peace" under honesty), so the AI works out the meaning from the card and the verdict.

**The label on the profile** comes from `socialLabel()` in `lib/social.ts`, never from the AI alone, so it always agrees with the type shown under it:
- Its side is the E or I of their type.
- If the battery answers clearly lean the other way, it says both: "Social, but recharges alone" for an E with a small, fast-draining battery, or "Quiet, but goes the distance" for an I with a big one.
- Otherwise it uses the AI's kind (for example "Ideas extrovert") if that's on the same side, or plain "Extrovert" or "Introvert".

**Introvert or extrovert:** The AI returns `social_energy` from 0 (introvert) to 100 (extrovert). It starts from the battery, and the other answers shift it a little. It also picks a `social_type` from the team's list: social, thinking or restrained introvert, sensory or ideas extrovert, or a bit of both (`lib/social.ts`). A type that contradicts the number is dropped. Both are saved in `personalities.traits` and used by matching. The profile shows the label above instead.

**"Anxious introvert" is left out.** It's close to guessing someone's mental health, and a match may read the profile. The team can add it back in `lib/social.ts` and the prompt.

**The phone game's type:** each action adds 2 points to one side of E/I, S/N, T/F or J/P, or 3 if it took under 4 seconds. If a scale ties, the later action decides. Opening counts for the first side and snoozing or dismissing for the other. The points are in `question_bank`, the sum is `guessType()` in `lib/answers.ts`. People can accept the type or change any side. The AI gets both versions as a soft hint and must never write the letters. `traits.personality_type` saves both as `{ chosen, guess }`.

**The three topics are for their match, not for matching.** They're left out of the vibe profile and its `answers_hash`, so editing them never rebuilds it. Instead, `lib/intro.ts` (`INTRO_VERSION` i1) asks the AI to retell each topic in one short, playful note for their match, in its own words without copying them, and plainly and neutrally for politics. The notes are saved in `traits.intro` (`{ hash, notes: [{ topic, text }] }`) and redone only when the topics change. The person sees them on their profile under "What your match will hear" before anything is shared. If the AI is down, no note is made, and it's tried again next time.

## For the algorithm session
- `traits.social_energy`, `traits.social_type`, `traits.personality_type`, `traits.battery`, `traits.love` and everything in `profile_details` are ready to use for scoring.
- People no longer answer the same cards, so compare what the answers say about them (`traits`, the summary's embedding), not the cards themselves.
- `traits.title` and `traits.order` are for fun. Don't score them.
- A new kind of question also needs a case in `lib/answers.ts` and `components/question-input.tsx`, and the `question_kind` check updated.
