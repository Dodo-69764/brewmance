# 14 · Connection points

Docs version: v0.10.0 · Last updated: 2026-12-20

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
| **Three tabs** | `tabs` | Movies, a political topic, and a hot topic they'd defend till death. **At least one**, so nobody has to share political views |
| **Perfect second date** | `pick_one` with `art` | Eight couple silhouettes, drawn in `components/date-scene.tsx` |
| **Love coins** | `coins` | Spend 100 coins, 10 at a time, on ten jars. Each jar is something a partner could do. All the coins have to be spent, and empty jars are fine |
| **Red flag or green flag** | `flags` | Six cards. Lift the Guard's red or green flag, or use the buttons. Any card can be changed afterwards |
| **Your phone at 9pm** | `phone` | Eight notifications arrive one by one on a fake phone. Slide right to open or left to snooze, dismiss it, or send a one-tap reply |
| **The coffee plant** | `plant` | Slide to water a bean until it looks like their longest relationship (0 to 100, shown as five stages). "Still brewing?" is optional, for people who are in something now or just left it |
| **Social battery** | `battery` | Its size (0 to 100, press and hold to fill it) and how fast it drains (1 to 5). Solid colour is the charge, and the faded part shows how fast it goes |

**The more they pack, the more scenes they get:** 2 scenes with 5 or 6 items, 3 with 7 or 8, and 4 with 9 or 10.

### Random cards
Everybody is dealt their own cards, so signing up twice never feels like the same form.

| Pool | Cards | Each person gets | Sign-ups before this browser repeats one |
|---|---|---|---|
| Red and green flags | 315 | 6 | 52 |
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

**The coffee plant is private.** A match can read the vibe profile, and someone's past is theirs to tell, so this answer is **never sent to an AI model** and isn't in `traits`. The matching algorithm reads it from `answers`: `{ "growth": 0-100, "brewing": true | false }`. Moving the slider later doesn't rebuild the profile.

> **For the team to decide:** what "Still brewing?" does in matching. Nothing uses it yet, and some people who turn it on are in a relationship right now.

**Introvert or extrovert:** The AI returns `social_energy` from 0 (introvert) to 100 (extrovert). It starts from the battery, and the other answers shift it a little. It also picks a `social_type` from the team's list: social, thinking or restrained introvert, sensory or ideas extrovert, or a bit of both (`lib/social.ts`). A type that contradicts the number is dropped. Both are saved in `personalities.traits` and shown at the bottom of the profile.

**"Anxious introvert" is left out.** It's close to guessing someone's mental health, and a match may read the profile. The team can add it back in `lib/social.ts` and the prompt.

**The phone game's type:** each action adds 2 points to one side of E/I, S/N, T/F or J/P, or 3 if it took under 4 seconds. If a scale ties, the later action decides. Opening counts for the first side and snoozing or dismissing for the other. The points are in `question_bank`, the sum is `guessType()` in `lib/answers.ts`. People can accept the type or change any side. The AI gets both versions as a soft hint and must never write the letters. `traits.personality_type` saves both as `{ chosen, guess }`.

**Politics:** a match can read the vibe profile, so the political answer is **never sent to an AI model** (`PRIVATE_TABS` in `lib/answers.ts`). It's saved for the matching algorithm only. If someone answers only that tab, the AI works from the other questions.

## For the algorithm session
- `traits.social_energy`, `traits.social_type`, `traits.personality_type`, `traits.love` and everything in `profile_details` are ready to use for scoring.
- People no longer answer the same cards, so compare what the answers say about them (`traits`, the summary's embedding), not the cards themselves.
- `traits.title` and `traits.order` are for fun. Don't score them.
- A new kind of question also needs a case in `lib/answers.ts` and `components/question-input.tsx`, and the `question_kind` check updated.
