# aivo — AI tools directory

A directory of AI models, apps and APIs, where each entry has been checked against its official source. It runs on Next.js (App Router) and deploys to Vercel.

Live site: https://aivo-ai-directory.vercel.app · X: [@heyAivo](https://x.com/heyAivo)

## What's inside

| Path | What it is |
| --- | --- |
| `app/` | Pages: home, library, categories, tool detail pages, about, sitemap, robots |
| `components/` | UI: tool cards, the filterable library, the follow gate, share buttons |
| `data/` | Seed tool list. Each entry records its sources, its last check date and how it was checked |
| `lib/` | Types, categories, the data layer, formatting, the follow-gate logic |
| `scripts/check-data.mts` | Data checks: duplicates, broken shapes, missing sources, non-https links |

## Commands

```bash
npm install
npm run dev        # local dev server
npm run build      # production build (what Vercel runs)
npm run typecheck  # TypeScript check
npx tsx scripts/check-data.mts   # validate the tool data
```

## Data rules

- Every tool needs a `primaryUrl`, at least one source in `sources`, a `verifiedVia` note and a `status.checkedAt` date.
- `pricing: 'free'` requires evidence from the official pricing page or docs.
- A model has an online demo only when a running Space or chat link exists. A model page that only hosts files is labelled **Files only**.
- Categories with no published tools are hidden automatically.

## Follow gate

The library asks visitors to follow @heyAivo on X before unlocking. X does not let a website check who follows an account without the visitor signing in with X, so the gate runs on trust. “I’ve followed” only works after the visitor has tapped Follow and had time to visit X, and the unlock covers that browser only. The site never claims that a follow was verified. The verifier is pluggable (`lib/unlock.ts`), so X sign-in can be added later.
