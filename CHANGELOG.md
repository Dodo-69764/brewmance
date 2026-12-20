# Changelog

Versions follow [semantic versioning](https://semver.org). See `CONTRIBUTING.md` for the release process.

## [Unreleased] 0.1.0

### Added
- Web app: email sign-up, basics, photo upload, live selfie check, badges, placeholder questions, profile and judge pass.
- ML service on a free Hugging Face Space: face matching, age and gender estimates, text embeddings.
- Database schema, private photo storage and access rules.
- Face-match calibration, database type generation, deployment and end-to-end test scripts.
- Sign-in: Google button, sign up/sign in tabs, reset password, a required 18+ and Terms checkbox, clear error messages, and draft Terms and Privacy pages.
- People return to the page they asked for, or resume at the right sign-up step.
- Vibe profiles: AI reads what the answers suggest about a person and writes a short summary and three questions a date could ask, shown on the profile page. Groq writes them in a few seconds, with Gemma as backup. If both are busy, the app says so and offers a retry. The prompt is a placeholder.
- Back buttons throughout sign-up, with every answer editable until matching starts.
- Connection points: height, education, work, religion, languages and relationship goal, with must-haves that limit who can be matched.
- New questions: a 5 to 10 item briefcase with scenes, three topic tabs, eight second-date pictures and a social battery.
- An introvert to extrovert line on the profile page.
- A layout made for computers, with the Guard on every screen.
- Landing page trains that meet at the café as you scroll, with three tickets that rise to explain how it works.
- Small "Did you know?" notes about coffee and love on the sign-in and sign-up screens.
- Every screen is a train ticket, matching the landing page.
- The Line: a new look for every screen, with a train-line sign-up, a logo and an app icon.
- The Guard, a coffee cup mascot with a conductor's cap and cupid's wings. He goes cold when nobody's around.
- Friendly pages for errors and missing pages.
- Landing page buttons tested at phone, tablet and desktop widths.
- Branch, version and commit rules, with automatic checks on GitHub.

### Security
- Signing out removes saved data and typed passwords from the device. Switching user removes the last person's saved data.
- Dates of birth and face embeddings are hidden from other users.
- Changing photos, date of birth or gender after the selfie check removes the badges until a new selfie is taken. Everything locks once matching starts.
- Religion and other connection points can't be read by other users, aren't saved on the device and are never sent to the AI.

### Not built yet
- Matching, café booking and feedback are placeholders.

### Fixed
- Good vibe profiles were thrown away when the AI wrapped them in a list.
- Reloading a page with saved data no longer causes a rendering mismatch.
