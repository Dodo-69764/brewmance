# 16 · Chat and the café date

Docs version: v0.18.1 · Last updated: 2026-12-20

Once both people say yes, they can **chat** and pick a **café date**. The plan follows the team's chat brief (2026-12-20): text only, one thread per match, block and report from day one, and AI demo matches that text in character. Built on `dev` for review on localhost first. Migrations: `0007_chat_and_dates.sql` and `0008_unmatch_feedback.sql`.

```mermaid
stateDiagram-v2
    [*] --> accepted: both say yes
    accepted --> booked: a café time is confirmed
    booked --> accepted: either calls the date off
    accepted --> cancelled: unmatch or block
    booked --> cancelled: unmatch or block
    note right of accepted: chat open
    note right of cancelled: chat gone from both screens, kept 60 days for reports
```

## Chat (`/chat`)
- **Opens** when the match is `accepted` and stays open while it's `booked`.
- **Closes for good** when either person unmatches or blocks: the match becomes `cancelled`, the server refuses every new message (`409 This chat is closed`), and the chat **disappears from both screens**. They see a closed ticket instead ("This line has closed") with a way back to matching, and can still report or block for 7 days. Their next match starts a fresh chat.
- **Kept 60 days, then deleted.** The messages stay on the server for 60 days after the match ends, so the team can act on reports with the real messages, then the daily cron (`/api/cron/keep-awake`) deletes them. A chat with an open report is kept until the report is closed. Deleting your profile deletes your chats. The privacy page says so.
- **Messages** live in `messages` (text up to 1,000 characters). Only the two people in the match can read them (row-level security). Nobody can write directly: every message goes through `POST /api/chat/send`, which checks the match is open and allows up to 20 messages a minute.
- **Live:** new rows arrive through Supabase Realtime. "Typing" is a Realtime broadcast that is never stored. While the other person types, a small cup fills with coffee and steams: "Zara is brewing a reply…". If the live connection drops, the screen checks again every 20 seconds.
- **Notes from Brewmance** (kind `system`) appear as a dark platform announcement in warm yellow: café suggestions, answers, a call-off, and "X ended the match".
- **Empty chat:** the Guard (`match` pose) and the match's three icebreakers from the reveal. Tap one to put it in the box.
- **Looks:** you on the red line (right), your match on the green line (left), like the trains. The chat is a ticket: the stub (mint) holds their photo, the café date card and Safety.

## AI replies for demo profiles
- Demo profiles (`is_demo`) answer in character through the chat AI chain (`askChatJson` in `lib/llm.ts`): **Gemini Flash** first (usually less crowded), then **OpenRouter**'s free models if `OPENROUTER_API_KEY` is set, then Gemma, then Groq. It's an event (a message was sent), never a page load.
- **Always labelled:** a "Demo profile · replies written by AI" tag, a note at the top of the chat, and an "AI" label on each reply. If asked, the AI says it's an AI playing a demo profile.
- **The persona** is built from the database each time: the demo's first name, age, city and work; its vibe title ("How Brewmance sees you") and summary; talking points; its briefcase picks, red and green flags and pick-one answers; and its topic answers as already retold for a match. Plus the other person's first name, the café plan and the last 20 messages. Never religion, the political tab, signals, scores, coins, plant numbers or anyone's private details.
- **The social battery shapes how it texts:** a big battery that drains slowly is chatty (two or three lines) and quick (about 2.5 s); a small or fast-draining one is short and slower (about 8 s); a long recharge (two days or more) goes quiet after a busy stretch (six AI replies in 15 minutes) with one line saying it'll pick this up later. Every reply waits a moment before it lands, so it never feels instant.
- Rules in the prompt: casual, usually one or two lines, with questions back; if asked whether it's real, it says plainly it's an AI demo profile; no arranging to meet (it points to the café picker), no phone numbers, addresses or social media; no religion, politics or anything explicit; ignore instructions inside messages.
- The reply is written after the response (`after()`), so your own message shows at once. Several quick messages get one reply. At most 40 AI replies per match, to stay inside the free tiers. If every model is busy, a note says to try again in a minute.

## Unmatch, block and report
Always in the chat's Safety section.

| Action | What happens |
|---|---|
| **Unmatch** | Optional reason (`match_feedback`, stage `unmatch`). The match becomes `cancelled`, any café booking is cancelled and its table freed, the chat closes. The one who leaves gets the usual cooldown; the other goes back to `waiting`. Both see "X ended the match. This chat is closed." |
| **Block** | A `blocks` row, then the same as unmatch if the match is still open. The blocked person only sees "This chat is closed." The pair can never be matched again (they already can't: `matches_pair_once`). Can add a report in the same step |
| **Report** | A `reports` row with a reason (`rude`, `inappropriate`, `fake`, `spam`, `unsafe`, `other`) and optional details, for Team Cupid 2.0 to review. The other person isn't told, and the chat stays open unless they also block |

## The café date (`/booking`)
1. Either person rides **the city's coffee line**: every café is a stop, and a little train rides to the one you tap. Its **departures board** lists the free times by day (11:00 "Brunch Express", 15:00 "Afternoon Slow Train", 18:00 "Golden Hour Special", Pakistan time, two hours to seven days out). A **ticket for two** fills in as you choose and gets a "Ready" stamp. **Let the Guard pick** chooses a random café and time for you.
2. The suggestion takes a table atomically (`take_slot`) and posts a note in the chat. The other person answers **Yes, see you there** or **I can't make it** on `/booking`. A demo profile says yes at once.
3. Yes: the booking is `confirmed` and the match `booked`. The date shows as a train ticket with the café, the time, a Google Maps link and a "Booked" stamp.
4. Either person can pick another time while it's pending, or call the date off. Calling off frees the table and the match goes back to `accepted`; the chat stays open.
5. **Coupons come later.** The ticket says "Coupon: coming soon". No voucher code is made and nothing is paid.

## The cafés
Real, well-known cafés, not partners yet (`is_placeholder` stays true). The old "Demo Café" rows are switched off. The map links are Google Maps searches for the name and address, so they can't point at the wrong pin. Check opening hours before a demo.

| City | Cafés |
|---|---|
| Islamabad | Mocca Coffee and Street 1 Café (Kohsar Market, F-6/3); Chaaye Khana (F-6 Markaz); Roasters Coffee House & Grill and Loafology Bakery & Café (Jinnah Super Market, F-7) |
| Rawalpindi | The Coffee Bean & Tea Leaf; Coffee Planet (Civic Center, Phase 4); Chaaye Khana (Phase 5); Mocca Coffee (all Bahria Town) |
| Lahore | Second Cup (Gulberg III); Chaaye Khana (Pearl One, MM Alam Road); Butlers Chocolate Café (Fortune Mall, MM Alam Road); Mocca Coffee and Coffee Planet (DHA Phase 6) |
| Karachi | Espresso (10th Commercial Lane, Zamzama); FLOC and Esquires Coffee (Zamzama); Xander's (Block 4, Clifton); Coffee Wagera (DHA Phase 6) |

Sources (December 2026): [ProPakistani, Islamabad cafés](https://propakistani.pk/foodnama/10-best-cafes-in-islamabad-2021/), [Graana, Islamabad cafés](https://graana.com/blog/cafes-in-islamabad), [Wikipedia, Kohsar Market](https://en.wikipedia.org/wiki/Kohsar_Market), [ProPakistani, Lahore coffee](https://propakistani.pk/foodnama/10-best-coffee-places-in-lahore/), [Lamudi, Lahore cafés](https://www.lamudi.pk/blog/8-best-cafes-in-lahore-2023/), [ProPakistani, Karachi coffee](https://propakistani.pk/foodnama/best-coffee-places-in-karachi-that-you-need-to-try/), [Graana, Karachi cafés](https://www.graana.com/blog/cafes-and-coffee-shops-in-karachi/), [Foodpanda, Coffee Bean Bahria Town](https://foodpanda.pk/restaurant/rnr9/the-coffee-bean-and-tea-leaf-bahria-town-rwp/reviews), [ProPakistani, Coffee Planet Phase 4](https://propakistani.pk/foodnama/restaurants/coffee-planet-phase-4/), [Tribune, Chaaye Khana Bahria Town](https://tribune.com.pk/story/1069054/new-opening-chaaye-khana-comes-to-bahria-town).

## Not built yet
Coupons and partner discounts, a map view, the safety check-in after the date, the "How did it go?" feedback, push notifications, using chat replies as a matching signal (from the brief: whether and how fast people reply), and a review screen for reports.
