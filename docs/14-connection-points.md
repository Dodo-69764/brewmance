# 14 · Connection points

Docs version: v0.8.0 · Last updated: 2026-12-20

What Brewmance asks people, and why. The list comes from the team. **The scenes, options and wording are placeholders** until Daniyal confirms them, and can be changed in the database without code changes (`question_bank`).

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
| **Briefcase** | `briefcase` | Pack 5 to 10 of 20 items. Then answer scenes from the trip using only what's packed |
| **Three tabs** | `tabs` | Movies, a political topic, and a hot topic they'd defend till death. **At least one**, so nobody has to share political views |
| **Perfect second date** | `pick_one` with `art` | Eight couple silhouettes, drawn in `components/date-scene.tsx` |
| **Red flag or green flag** | `flags` | Eight cards. Slide left for a red flag, right for a green one, or use the buttons. Any card can be changed afterwards |
| **Your phone at 9pm** | `phone` | Eight notifications arrive one by one on a fake phone. Open, snooze, swipe away or send a one-tap reply |
| **Social battery** | `battery` | Its size (0 to 100) and how fast it drains (1 to 5). Solid colour is the charge, and the faded part shows how fast it goes |

**The more they pack, the more scenes they get.** Each scene has a `min_items`:

| Items packed | 5 | 6 | 7 or 8 | 9 or 10 |
|---|---|---|---|---|
| Scenes | 2 | 3 | 4 | 5 |

**Introvert or extrovert:** The AI returns `social_energy` from 0 (introvert) to 100 (extrovert). It starts from the battery, and the other answers shift it a little. It also picks a `social_type` from the team's list: social, thinking or restrained introvert, sensory or ideas extrovert, or a bit of both (`lib/social.ts`). A type that contradicts the number is dropped. Both are saved in `personalities.traits` and shown at the bottom of the profile.

**"Anxious introvert" is left out.** It's close to guessing someone's mental health, and a match may read the profile. The team can add it back in `lib/social.ts` and the prompt.

**The phone game's type:** each action adds 2 points to one side of E/I, S/N, T/F or J/P, or 3 if it took under 4 seconds. If a scale ties, the later action decides. The points for each action are in `question_bank`, the sum is `guessType()` in `lib/answers.ts`. People can accept the type or change any side. The AI gets both versions as a soft hint and must never write the letters. `traits.personality_type` saves both as `{ chosen, guess }`.

**Politics:** a match can read the vibe profile, so the political answer is **never sent to an AI model** (`PRIVATE_TABS` in `lib/answers.ts`). It's saved for the matching algorithm only. If someone answers only that tab, the AI works from the other questions.

## For the algorithm session
- `traits.social_energy`, `traits.social_type`, `traits.personality_type` and everything in `profile_details` are ready to use for scoring.
- To change questions or scenes, update `question_bank` in a new migration and raise `version`, so saved vibe profiles are rebuilt.
- A new kind of question also needs a case in `lib/answers.ts` and `components/question-input.tsx`, and the `question_kind` check updated.
