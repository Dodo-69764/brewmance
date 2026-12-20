# 12 · Sign-in

Docs version: v0.18.1 · Last updated: 2026-12-20

## Ways to sign in
| Method | How it works | Notes |
|---|---|---|
| **Google** | Supabase Google OAuth | The main one-tap option on phones |
| **Email + password** | Supabase email provider, 8 characters or more | "Confirm email" is **off** for the competition, because the built-in mailer sends only 2 emails an hour |
| **Judge pass** | Supabase anonymous sign-in through `/api/judge/redeem` | See `09-demo-and-judges.md`. Anonymous accounts are never upgraded |
| Phone / SMS code | Not built | SMS costs money. Roadmap |

## How people are routed
`apps/web/lib/auth/next-step.ts` is the only place that decides where someone goes. The OAuth callback, `proxy.ts`, `/api/me` and the sign-in forms all use it.

| State | Goes to |
|---|---|
| No profile yet | `/onboarding/basics` |
| `onboarding` or `questions`, no connection points yet | `/onboarding/details` |
| `onboarding`, fewer than 2 photos | `/onboarding/photos` |
| `onboarding`, 2 or more photos | `/onboarding/selfie` |
| `blocked_age` | `/blocked` |
| `questions` | `/onboarding/questions` |
| `waiting`, `matched`, `on_cooldown` | `/match` |
| `dating` | `/me` |

- `proxy.ts` (Next.js 16's name for `middleware.ts`) refreshes the session and protects `/start`, `/onboarding`, `/match`, `/booking`, `/me`, `/date` and `/blocked`. Signed-out visitors go to `/auth?next=<path>`.
- `?next=` accepts only our own pages, and only once matching has started. Otherwise people resume at their current step.

## Going back during sign-up
- Every step has a **Back** button, and the device's own back button works too. Forms are filled in again.
- **Everything is editable until matching starts**, which is when the status leaves `onboarding` and `questions`. Finishing the questions doesn't lock anything, and the profile page links back to sign-up.
- The selfie check relies on the photos, date of birth and gender. Changing any of them after passing it removes the badges and sends the person back to the selfie, so nobody can get verified and then swap in someone else's details. Changing the city only removes the city check.
- `blocked_age` accounts can't go back. Judges can go back to their basics and connection points.
- Rules: `lib/signup.ts` (server) and `canGoBackTo` in `lib/auth/next-step.ts` (screens). The date of birth and connection points are never saved in the browser's cache.

## 18+ and Terms
- The sign-up form has a required checkbox: "I am 18 or older and agree to the Terms".
- Google users and judges haven't seen that form, so they tick the same box with their basics.
- The time is saved as `terms_accepted_at` in the Supabase user's metadata. It's a record of consent, not a security check. The database enforces 18+ through the date of birth.
- `/terms` and `/privacy` are drafts and need a proper review before a public launch.

## Reset password
1. `/auth/forgot` asks Supabase to send a reset email.
2. The link opens `/auth/callback?next=/auth/reset`, which signs the person in.
3. `/auth/reset` saves the new password.

> ⚠️ **Reset emails don't reach real users yet.** Supabase's built-in mailer sends **only to members of our Supabase team**, at 2 emails an hour. A launch needs custom SMTP (e.g. Resend's free tier, which needs a domain). Once that's set up, change the "Reset password" template link to `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/auth/reset`, so it also works in a different browser. The callback already supports this.

## Signing out
- Sign-out clears the query cache and its copy in `localStorage`, then does a full page load. Next.js keeps earlier screens in memory, and the full load drops those too.
- If a session ends without signing out, the saved cache is dropped as soon as a different person signs in (`components/providers.tsx`).
- Any API answer of 401 sends the browser to `/auth?next=<page>` with a full page load (`lib/fetcher.ts`).
- **Deleted accounts:** the server checks sign-ins from the token alone (`getClaims`), so a deleted account's token keeps working for up to an hour. Its first write fails on the `profiles` → `auth.users` key; `route()` in `lib/api.ts` then signs it out and answers 401 "This account no longer exists", instead of "Something went wrong".

## Dashboard settings
| Where | Setting | Value |
|---|---|---|
| Supabase → Sign In / Providers → Email | Confirm email | Off |
| Supabase → Sign In / Providers | Anonymous sign-ins | On |
| Supabase → Sign In / Providers → Google | Client ID and secret | From Google Cloud. **The secret goes only here**, never in the repo or `.env` |
| Supabase → URL Configuration | Site URL | `https://brewmanceapp.vercel.app` (it was `http://localhost:3000` before deploying) |
| Supabase → URL Configuration | Redirect URLs | `http://localhost:3000/**`, `https://brewmanceapp.vercel.app/**`, and `https://brewmanceapp-*.vercel.app/**` for preview links |
| Supabase → Rate Limits | Anonymous users | 200 an hour per IP. Our server makes this call, so all judges can share one IP |
| Google Cloud → Google Auth Platform → Clients | Redirect URI | `https://<project>.supabase.co/auth/v1/callback` |
| Google Cloud → Audience | Publishing status | **Testing** for now, so only listed test users can sign in. Publish before the demo |

**Publishing the Google app** needs a public home page and privacy policy on the Branding page, so deploy to Vercel first. Then add the links, and click **Publish app**. We only ask for name and email.

`NEXT_PUBLIC_GOOGLE_AUTH=true` shows the Google button. Leave it empty until Google is set up.

## Testing
`scripts/e2e_auth.mjs` checks every method except live Google sign-in, which needs a real account and is tested by hand.
