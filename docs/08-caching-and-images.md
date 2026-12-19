# 08 · Caching and images

Docs version: v0.10.0 · Last updated: 2026-12-20

## Images: sharp for users, small in storage
Supabase's image transformations are a paid feature, so **all resizing happens in the browser before upload**.

| Version | Size | Format | Used for |
|---|---|---|---|
| Display | 1080 px on the long side, quality ~0.82 | WebP | Match card, profile. Looks sharp on phones, usually 150–300 KB |
| Thumb | 320 px | WebP | Lists, avatars, and the face embedding call |

- Write one helper: `lib/images/resize.ts` (canvas → `toBlob('image/webp', q)`), with a JPEG fallback.
- Paths are **immutable**: `photos/{uid}/{uuid}_1080.webp`. A new photo gets a new path and nothing is overwritten. That makes long cache times safe.
- Upload with `cacheControl: '31536000'` (one year).
- Selfies are compressed to under 2 MB and **never uploaded to Storage**.
- Use plain `<img loading="lazy">` (or `next/image` with `unoptimized`) so Vercel's image-optimisation quota isn't used.

## The signed-URL trap
A fresh signed URL has a new token every time, so the browser treats it as a new image and downloads it again.
**Fix:** the server creates a signed URL with a long expiry (7 days), stores it in `photos.signed_url` + `signed_url_expires_at`, and reuses it. It only re-signs when less than 1 day is left. Same URL means a browser cache hit.

## Data caching (TanStack Query)
- `QueryClient` defaults: `staleTime: 5 min`, `gcTime: 24 h`.
- **Persist** the cache to `localStorage` with `@tanstack/query-sync-storage-persister` + `PersistQueryClientProvider`, with a `buster` set to the app version.
- Long-lived queries (`staleTime: Infinity`): `['me']`, `['personality']`, `['match','current']`, `['cities']`, `['questions']`. `['me']` is also checked once per page load, because the saved copy can be a step behind. `['questions']` stays in memory only.
- `brewmance-seen` in `localStorage` remembers which cards and facts this browser has shown. It survives signing out on purpose, so a second account gets new ones.
  A vibe profile that's still brewing is re-read from the database on each visit, so an unfinished copy never sticks.
- **Invalidate on events, not timers.** Match accepted/rejected, booking confirmed and Realtime messages invalidate `['match','current']` / `['booking']`.
- Realtime: subscribe to `matches` and `bookings` rows for the current user and call `queryClient.invalidateQueries` on change.
- **Sign-out clears the cache** in memory and in `localStorage`. The cache is also dropped when a different person signs in (see `12-auth.md`).
- Wrap `localStorage` access in try/catch (private mode can throw).

## Server-side "never twice"
- AI results live in the DB (`personalities`, `matches`). Check `answers_hash` + `prompt_version` before calling the AI.
- Photo face embeddings live in `photos.face_embedding`.
- The ML Space is woken with `GET /health` from the selfie screen as soon as it opens, so the real call is fast.
