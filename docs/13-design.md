# 13 · Design: The Line

Docs version: v0.19.2 · Last updated: 2026-12-20

## The idea
Two people are two train lines, and Brewmance finds the station where they meet: a café. It brings together coffee, love, intelligence and the competition's train theme.

- **Red is you, green is your match.** Two little trains on real tracks, labelled "You" and "Your match", meet at one cup of coffee. Plain coloured lines looked like wires, so always draw rails and sleepers (`Track` and `Train` in `components/train.tsx`).
- **The landing page** (`components/meeting.tsx`): scrolling drives the trains together while three train tickets rise from behind the tracks, one for each step. Each ticket arrives whole, then tears in two, and its halves leave up and outwards in a V while the next one rises between them. The Guard acts out each ticket (typing, celebrating, drinking coffee), and celebrates on the platform when the trains meet. A sign always names the next stop, so there's a reason to keep scrolling, and clicking it goes there. On a computer they lean towards the mouse and their headlights follow it. With animations turned off, the trains are already together and the tickets are a plain list. It has to stay smooth on older laptops: scroll values are set only on the parts that move, never on the whole section, shadows on moving parts are plain box shadows, and anything out of sight is paused.
- **The end of sign-up** (`LastStop` in `components/profile-card.tsx`) sits at the bottom of the profile: a label for how social they are, three small meters for their social battery (`BatteryReadings` in `components/battery.tsx`: how big it is, how fast it drains, how long it takes to recharge), then the train nearly at "Your match". The stops it has passed are little stations (`Station` in `components/train.tsx`), each with a name board under the track.
- **The three topics** (`components/topics.tsx`) are cards that open one at a time, each with a small drawing, "Optional" or "✓ Done", a character count, and a dashed note saying their match will get it retold. The coffee plant's ripe cherries stay a happy green with rosy cheeks, and a full harvest floats hearts (red cherries with faces looked menacing).
- **Questions are things to play with.** The briefcase is an open leather case (`components/briefcase.tsx`): drop things anywhere in it, move them about, or drag them out. The battery is upright with moving liquid, and fills while it's pressed. Below it, a plug clicks into its socket once they say how they recharge (`components/battery.tsx`). The coffee plant (`components/plant.tsx`) grows for as long as the mug pours, and its cherries wiggle when the slider stops. Love coins (`components/coins.tsx`) drop into jars, by tap or by dragging. For red and green flags the Guard is the conductor, and people lift one of his arms (`components/conductor.tsx`). Notifications slide right to open and left to snooze, with the action written on them (`components/games.tsx`). Anything that can be dragged also has a button or keys.
- **Keep the train theme in the visuals.** Buttons say what they do ("Sign in", not "Board now").

## Layout: computers first
Brewmance is a web app, so design for a 1366 × 768 laptop first, then check phones.

| `Screen` layout | Use |
|---|---|
| `panel` (default) | A train ticket like the landing page's: the Guard and title on a pastel stub, a dotted tear line, then the content |
| `big` (screens with `art` and no step) | The same ticket with a large Guard beside a short message, for errors and empty screens |
| `wide` | Title on top, full width below, for screens with their own cards |

On phones the stub goes on top. The stub is `peach`, `blush` or `mint`, depending on the sign-up step. Tickets slide in once when a screen opens, and the punched holes are plain circles in the page colour, which cost nothing to draw.

The **date of birth** (`components/dob-picker.tsx`) is a calendar in three taps: pick the decade and year, then the month, then the day. The field shows the date and the age it gives, the trail at the top jumps back to the year or month, days that would make someone under 18 are greyed out, and Escape or a click outside closes it.

Sign-in and sign-up screens can carry one small **"Did you know?"** scrap of burnt, coffee-stained paper (`fact`, see `15-coffee-facts.md`). It stays quiet: small, still, and below the form on phones. Put buttons that belong together in `Actions`.

## Colours and type
Set in `apps/web/app/globals.css`.

| Name | Value | Use |
|---|---|---|
| `milk` | `#f3f7f5` | Page background |
| `foam` | `#ffffff` | Cards and inputs |
| `mist` | `#d5e0db` | Dividers, inactive track |
| `steel` | `#7b8f86` | Input borders |
| `espresso` | `#2b1710` | Headings and outlines |
| `mocha` | `#57463d` | Secondary text |
| `signal` | `#c81e28` | Main buttons, your line |
| `green` | `#0a6b57` | Your match's line, selected answers, vibe card |
| `peach`, `blush`, `mint` | `#fbd9b0`, `#fbd0d0`, `#cfe6dd` | Ticket stubs |
| `brew`, `brew-dark` | `#c98b4b`, `#8a4b22` | Steam and coffee |

Type is **Overpass**, based on road and station signs. Headings are extra bold.

## The Guard (mascot)
**He's on every screen.** He has something to say about each question and each thing people pack (lines in `lib/says.ts`), and says when his coffee is getting cold.

A coffee cup with a train conductor's cap, and cupid's wings for Team Cupid. Drawn in code in `components/guard.tsx`.

![The Guard's poses](brand/guard-poses.png)

| Pose | When |
|---|---|
| `hot` | Everyday: landing page, sign-up, profile, logo |
| `conductor` | Red flag or green flag: a flag in each hand |
| `hot` + `cold` | Nobody has touched the page for **15 seconds**. The coffee goes cold, and any movement warms it up |
| `brewing` | Loading, checking the selfie, the AI reading the answers, and the match run's departures board |
| `typing` | Landing page ticket: answering the questions |
| `drinking` | Landing page ticket: meeting for coffee. Also the vibe profile |
| `match` | The trains meet on the landing page, and the match reveal |
| `sorry` | Errors, or a selfie that didn't match |
| `looking` | Empty and coming-soon screens, the waiting list, and page not found |

- He's decorative and hidden from screen readers, so the text must always say what's happening.
- He stays still for people who turn off animations on their device.

## Matching screens
- **The wait** (`components/match/departing.tsx`): a ticket with the Guard brewing on a peach stub, the person's own traits drifting in as white labels, and a dark departures board counting down from 1:30 in warm yellow (`#ffd27a`). Steps tick off in green.
- **The reveal** (`components/match/reveal-view.tsx`): the match's ticket card, two waves for your weeks (`components/match/waves.tsx`: you in signal red, them in green, easy coffee times as brew-coloured dots on peach bands), a dark "Why you two might click" card, fortune cards in peach, blush, mint and milk, and Accept / Not for me with reason buttons.
- **The brain view** (`components/match/brain.tsx`): the whole screen goes espresso, like a signal box at night. Orbs in signal red (the judge) and green (their match), with the warm yellow for highlights and the AI's sparks.
- All of it holds still for people who turn off animations.

## Chat and the café date
- **The chat** (`app/chat/page.tsx`) is a ticket: a mint stub with their photo, the café date card and Safety, then the messages. You write on the red line (right), your match on the green line (left). Brewmance's own notes are dark platform announcements in warm yellow. While they type, a small cup fills and steams (`components/chat/brewing.tsx`). Demo profiles carry a dark "replies written by AI" tag, and each AI reply is labelled.
- **A closed chat** is a blush ticket with the Guard's `sorry` pose: "This line has closed".
- **The café date** (`app/booking/page.tsx`): the city's coffee line (a track with one stop per café, station boards for names, and the red train riding to the stop you tap), a dark departures board with yellow flap digits and a named train per time, and a ticket for two that fills in and gets a "Ready" stamp. The date itself is a ticket with a "Booked" or "Pending" stamp and a dashed "Coupon: coming soon" note.

## Brand files
`docs/brand/`: `app-icon-1024.png`, `logo-light.png`, `logo-green.png`, `logo-dark.png` and `guard-poses.png`. The app uses `app/icon.svg` and `app/apple-icon.png`.
