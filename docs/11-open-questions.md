# 11 · Open questions (for the algorithm and questions session)

Docs version: v0.19.0 · Last updated: 2026-12-20

## The differentiator (main agenda)
1. **Questions:** the formats are decided and built (`14-connection-points.md`). Still open: the final briefcase items, scenes and wording, and what each one *measures*.
2. **Answers → personality:** the AI prompt and the exact JSON trait schema. Which traits matter for a first date?
3. **Scoring:** similarity vs complementarity, per-trait weights, hard vs soft preferences, how the embedding mixes with structured traits.
4. **Learning from rejections:** how "why didn't you like them?" changes the next match (text into the prompt? shifting a preference vector? trait penalties?).
5. **Fairness in the pool:** with more men than women, who gets matched first when one woman fits several waiting men? (Longest wait? Best score? A mix?)
6. **`MATCH_MIN_SCORE`:** what value (0.1 while testing), and what happens to people who wait too long?

## Smaller product decisions
7. Is the **green (age) badge required** to match, or only the blue (photo) badge? (Current default: blue required.)
8. **Gender mismatch** from the age/gender model: flag only (current), or block until a retake?
9. **Cooldown length** (default 24 h). Does the rejected person also get a short cooldown?
10. Does the PKR 300 sign-up include the **first match**, or is PKR 50 charged from the first match?
11. Match expiry: is 48 h to accept right?
12. ~~No in-app chat~~ **Decided 2026-12-20:** a simple text chat once both say yes, with unmatch, block and report (`16-chat-and-dates.md`).
13. After a good date (`dating`), can a user ask for a new match right away?
14. **Real cafés are in** (not partners yet, `16-chat-and-dates.md`). Still open: partner cafés and coupons. Either way the map needs a location, hours and coupon amount for each one.
15. **Reset emails:** which domain and free SMTP service do we use? The built-in mailer only reaches our own team.
16. Who reviews the Terms and Privacy drafts before a public launch?
17. How does a user learn about a new match: in-app only (Realtime), or email too?
18. **Safety check-in:** how long after the slot starts does it ask, and how long before it counts as no answer? Without push notifications, people only see it while the app is open.
