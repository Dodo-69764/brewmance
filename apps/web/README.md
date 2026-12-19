# apps/web

Next.js app for Brewmance. Screens and routes are listed in `docs/07-api.md`.

## Run locally
1. Install Node.js 22 or newer (the Supabase library needs it).
2. Copy the web section of the root `.env.example` to `apps/web/.env.local` and fill it in.
3. Run `npm ci`, then `npm run dev`, and open http://localhost:3000.

Set `NEXT_PUBLIC_GOOGLE_AUTH=true` once Google sign-in is configured in Supabase.

## Checks
- `npx tsc --noEmit` and `npm run lint`
- With the app running: `node --env-file=.env.local ../../scripts/e2e_web.mjs`. It uses the real database and ML service with temporary accounts, then deletes them.
- Sign-in in a real browser: `node --env-file=.env.local ../../scripts/e2e_auth.mjs` (needs Chrome and `npm i --no-save playwright-core`).

After a schema change, run `node --env-file=.env.local ../../scripts/gen_types.mjs`.
