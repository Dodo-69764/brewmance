# 13 · Design: The Line

Docs version: v0.6.4 · Last updated: 2026-12-19

## The idea
Two people are two train lines, and Brewmance finds the station where they meet: a café. It brings together coffee, love, intelligence and the competition's train theme.

- **Red is you, green is your match.** Two little trains on real tracks, labelled "You" and "Your match", meet at one cup of coffee. Plain coloured lines looked like wires, so always draw rails and sleepers (`Track` and `Train` in `components/train.tsx`).
- **The landing page** (`components/meeting.tsx`): scrolling drives the trains together while three train tickets rise from behind the tracks, one for each step. Each ticket arrives whole, then tears in two, and its halves leave up and outwards in a V while the next one rises between them. The Guard acts out each ticket (typing, celebrating, drinking coffee), and celebrates on the platform when the trains meet. A sign always names the next stop, so there's a reason to keep scrolling, and clicking it goes there. On a computer they lean towards the mouse and their headlights follow it. With animations turned off, the trains are already together and the tickets are a plain list. It has to stay smooth on older laptops: scroll values are set only on the parts that move, never on the whole section, shadows on moving parts are plain box shadows, and anything out of sight is paused.
- **Keep the train theme in the visuals.** Buttons say what they do ("Sign in", not "Board now").

## Layout: computers first
Brewmance is a web app, so design for a 1366 × 768 laptop first, then check phones.

| `Screen` layout | Use |
|---|---|
| `panel` (default) | The Guard and title on the left, content in a white card on the right |
| `big` (screens with `art` and no step) | A large Guard beside a short message, for errors and empty screens |
| `wide` | Title on top, full width below, for screens with their own cards |

On phones everything stacks into one column. Put buttons that belong together in `Actions`.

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
| `brew`, `brew-dark` | `#c98b4b`, `#8a4b22` | Steam and coffee |

Type is **Overpass**, based on road and station signs. Headings are extra bold.

## The Guard (mascot)
**He's on every screen.** He has something to say about each question, and says when his coffee is getting cold.

A coffee cup with a train conductor's cap, and cupid's wings for Team Cupid. Drawn in code in `components/guard.tsx`.

![The Guard's poses](brand/guard-poses.png)

| Pose | When |
|---|---|
| `hot` | Everyday: landing page, sign-up, profile, logo |
| `hot` + `cold` | Nobody has touched the page for **30 seconds**. The coffee goes cold, and any movement warms it up |
| `brewing` | Loading, checking the selfie, and Gemma reading the answers |
| `typing` | Landing page ticket: answering the questions |
| `drinking` | Landing page ticket: meeting for coffee |
| `match` | The trains meet on the landing page. Also for a real match, once matching is built |
| `sorry` | Errors, or a selfie that didn't match |
| `looking` | Empty and coming-soon screens, and page not found |

- He's decorative and hidden from screen readers, so the text must always say what's happening.
- He stays still for people who turn off animations on their device.

## Brand files
`docs/brand/`: `app-icon-1024.png`, `logo-light.png`, `logo-green.png`, `logo-dark.png` and `guard-poses.png`. The app uses `app/icon.svg` and `app/apple-icon.png`.
