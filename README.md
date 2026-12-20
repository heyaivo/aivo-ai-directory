# aivo — AI tools directory

A directory of AI models, apps and APIs, where each entry has been checked against its official source. It runs on Next.js (App Router) and deploys to Vercel.

Live site: https://heyaivo.vercel.app (the first address, https://aivo-ai-directory.vercel.app, redirects there) · X: [@heyAivo](https://x.com/heyAivo)

**Setting it up from a phone:** see [docs/SETUP.md](docs/SETUP.md) (Bengali, no coding needed).

## What's inside

| Path | What it is |
| --- | --- |
| `app/(site)/` | Public pages: home, library, categories, tool pages, about |
| `app/admin/` | Admin dashboard: overview, tools, add/edit, bulk add from Hugging Face, categories, link check, share kit |
| `app/api/auth/` | GitHub sign-in (login, callback, logout) |
| `app/api/track/` | Receives the site's own visit beacons for the statistics (optional) |
| `app/media/[id]` | Thumbnails uploaded in the admin, served from the database |
| `components/` | UI: tool cards, the filterable library, the follow gate, the light/dark switch; `components/admin/` for the dashboard |
| `app/globals.css`, `lib/theme.ts` | Design tokens: the light theme is the default, the dark theme is a visitor's choice saved in their browser; the admin area is always dark |
| `public/heyaivo-*.webp` | The @heyAivo profile picture shown in the header, the follow screen and the footer |
| `app/**/opengraph-image.tsx`, `lib/og.tsx` | Share images for X and other sites: one for the site, one per tool and per category, showing only facts the page shows |
| `assets/fonts/` | Geist and Instrument Serif for the share images and icons (SIL Open Font License; licences alongside) |
| `data/` | Seed tool list. Each entry records its sources, its check date and how it was checked |
| `lib/` | Types, validation, the data layer, the database store, sign-in, the Hugging Face importer, the link checker |
| `lib/short-aliases.ts`, `lib/shortlinks.ts` | Short links such as `/zword` and `/claudeultra`: every built-in tool's slug works, long slugs get a shorter alias. Never change or reuse an alias once it has been posted |
| `proxy.ts` | Blocks every `/admin` route without a valid admin session (pages and actions check again on their own) |
| `scripts/check-data.mts` | Data checks for the seed: validation, duplicates, redirects |
| `tests/` | Unit tests (sign-in, sessions, validation, Hugging Face id rules, statistics, short links) |

## Commands

```bash
npm install
npm run dev         # local dev server
npm run build       # production build (what Vercel runs)
npm run typecheck   # TypeScript check
npm test            # unit tests
npm run check-data  # validate the seed tool data
```

## Settings (environment variables)

See [.env.example](.env.example). None are needed for the public site: without a database it shows the seed list.

| Name | Needed for | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Admin editing | Postgres. Added automatically by the Neon integration on Vercel. `POSTGRES_URL` also works |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Admin sign-in | From a GitHub OAuth App; callback `https://<site>/api/auth/callback` |
| `ADMIN_GITHUB_LOGIN` | Admin sign-in | Comma-separated GitHub usernames allowed in |
| `SESSION_SECRET` | Optional | 32+ random characters; otherwise derived from the client secret |
| `NEXT_PUBLIC_SITE_URL` | Optional | Only for a custom domain. On Vercel the site otherwise uses `SITE.url` in `lib/site.ts` (https://heyaivo.vercel.app) |
| `ANALYTICS_DATABASE_URL` | Visitor statistics (optional) | A second Postgres database. With Neon on Vercel, connect a second database with the Custom Prefix `ANALYTICS`. Leave it out to collect nothing |
| `STATS_TIME_ZONE` | Optional | IANA time zone for daily statistics, e.g. `Asia/Dhaka`. Default `UTC` |

Settings are read when the site is built, so redeploy after changing them.

## How the admin works

- **Sign-in:** GitHub OAuth with PKCE and a signed, short-lived state cookie. The app asks for no scopes, reads the username and numeric id, then revokes the token. The session is an HMAC-signed, HttpOnly, Secure, SameSite=Lax cookie that lasts 7 days. Every request re-checks the username against `ADMIN_GITHUB_LOGIN`. With a database connected, the first sign-in pins each username to its GitHub account id, so a recycled username cannot get in; if the pin cannot be checked because the database is unreachable, sign-in is refused.
- **Layers:** `proxy.ts` gates `/admin`. Each admin page checks the session, and each Server Action checks the session and the request origin. No secret reaches the browser.
- **Database:** on first use the app creates its tables and imports the seed once, under an advisory lock. Edits use optimistic locking (a stale save is refused, never overwritten). Deletes go to a bin and can be restored. Every change to tools, categories and images, and every sign-in, is written to an audit log.
- **Publishing:** new and imported tools are drafts. Saving refreshes the public pages through the `catalog` cache tag. If the database is unreachable, the public site keeps serving its last generated pages.
- **Thumbnails:** resized in the browser to 256×256 WebP, checked by magic bytes on the server (≤400 KB), stored in Postgres and served with a long cache and a sandboxing CSP.

## Visitor statistics

Optional, and off unless `ANALYTICS_DATABASE_URL` is set. Everything shown in `/admin/analytics` is counted from real visits; nothing is estimated, sampled or filled in.

- **What is counted:** page views; visits (arrivals from outside the site, with their source and, from Vercel's `x-vercel-ip-country` header, country); device type; tool page views and category interest; clicks on tool links; follow-screen steps. Stored as daily totals in `aivo_stats`.
- **Unique visitors** are counted per day: `sha256(daily salt ‖ IP ‖ user agent)`, cut to 16 bytes, stored only to de-duplicate. Salts are random, one per day, and they are deleted together with the hashes once they are older than yesterday (on the next counted visit). No cookies, no IP addresses, no cross-day identifiers. Multi-day “visitors” are sums of daily uniques, and the dashboard says so.
- **Not counted:** bots and headless browsers, requests from other origins, browsers sending Do Not Track or Global Privacy Control, automated browsers (`navigator.webdriver`), and a signed-in admin. One visitor is capped at 500 events a day.
- **Separate database:** every beacon wakes the database. On Neon's Free plan each project has its own monthly compute allowance, so a second project keeps traffic from using up the catalogue database's allowance. If the statistics database is unreachable the site is unaffected; those visits are simply not counted, and the chart shows such days as gaps, not zeros.
- **Delivery:** the client batches events and sends them with `navigator.sendBeacon` after a few seconds, when the page is hidden, and when it unloads. The endpoint always answers 204 and records after responding (`after()`).

## Data rules

The same validator (`lib/validate.ts`) checks the seed, the admin form and the importer:

- Every tool needs a primary link, at least one https source, a "how it was checked" note, a check date and at least one "how to start" step.
- `pricing: 'free'` is refused without a note saying what is free and where that was checked.
- Links must be full `https://` addresses and may not repeat; thumbnails must be uploaded, not hot-linked.
- A model only gets a demo link when there is a HuggingChat entry or a running Space by the same publisher named after the model. Other Spaces are shown to the admin, never added automatically. A model page that only hosts files is labelled as such.
- Categories with no published tools are hidden automatically.

## Follow gate

The library asks visitors to follow @heyAivo on X before unlocking. X does not let a website check who follows an account without the visitor signing in with X, so the gate runs on trust. “I’ve followed” only works after the visitor has tapped Follow and had time to visit X, and the unlock covers that browser only. The site never claims that a follow was verified. The verifier is pluggable (`lib/unlock.ts`), so X sign-in can be added later.
