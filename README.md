# CivicSnap

**Spot it. Snap it. Fix it.**

CivicSnap turns a phone photo of a civic problem into an AI-triaged, deduplicated, publicly trackable report — with before/after photo proof when a reviewer closes it. Built for **Employers Meet 2026** as a complete, honest, working product rather than a slide deck.

**Live demo:** <https://civicsnap-tn.vercel.app> · **Source:** <https://github.com/LOKI181/civicsnap>

> Demo build, honest scope: nothing is sent to a municipality. Reports live in your browser (demo mode) or in your own Supabase project (live mode). AI triage is a **draft** that a human can always override.
>
> The public deployment runs in **live mode** when Supabase and Gemini variables are configured, and falls back to zero-key **demo mode** (browser-local data, offline AI draft) when they are not.

---

## What works

| Area | Behaviour |
| --- | --- |
| Report in one tap | Camera or gallery on mobile browsers, on-device downscale + JPEG re-encode before upload |
| AI triage | Multimodal Gemini call through a server-side proxy: category, severity 1–10, summary, formal complaint draft, hazards, confidence |
| Offline honesty | No key, quota exhausted, bad JSON or no network → deterministic **offline draft**, clearly labelled; the citizen can still finish the report |
| Manual override | Every AI field is editable; "Apply this draft" restores the model suggestion |
| Location | Browser GPS with permission handling, draggable Leaflet pin on OpenStreetMap tiles, optional Nominatim reverse-geocode button |
| Dedupe | Same-category reports within **50 m** are surfaced before submit; upvoting an existing ticket unlocks the flow |
| Public feed | Search, category/status filters, sort, list + map views, upvotes, detail page with complaint copy/share |
| Evidence trail | Status history, spam flagging, before/after comparison slider on resolved reports |
| Reviewer console | Passcode gate in demo mode; status changes with a **mandatory after photo** for Resolved |
| Anti-abuse | One upvote + one spam flag per citizen, rolling 24-hour report limit (10), image size/type checks, server-side triage rate limit |
| Offline draft | Report fields survive reloads in `localStorage`; images are deliberately not stored |
| Installable app | PWA manifest, shortcuts and a precached app shell; OSM tiles and public photos are cached, API and AI calls are never cached |
| Theming | Light / dark / system themes with pre-paint restore, persisted locally and applied through design tokens |
| Offline awareness | A banner and offline-specific empty states make it clear when live data needs a connection |
| Dual data layer | `localStorage` demo adapter or real Supabase Postgres + Storage + RLS, selected automatically |

## Stack

React 19 · TypeScript 5.9 · Vite 8 · Tailwind CSS 4 · React Router 7 · Leaflet 1.9 · Zod 4 · Supabase (Postgres, Storage, Auth) · Gemini REST API · Sonner · Vitest · Playwright · Vercel-ready

## Quick start (zero configuration)

```bash
cd civicsnap
npm install
npm run dev
```

Open http://localhost:5173. With no `.env` file the app starts in **demo mode**: six seed reports, data stored in `localStorage`.

- **Reviewer console:** `/admin` → passcode `civic-demo`
- **AI triage without a key:** shows an **Offline draft** (this is intentional, not a bug)
- Reset everything from the reviewer console

Optional env for demo mode:

```bash
VITE_ADMIN_PASSCODE=my-demo-code
```

## Live mode (Supabase + Gemini)

1. Create a Supabase project (free tier).
2. Run [`supabase/migrations/20261211000100_init.sql`](supabase/migrations/20261211000100_init.sql) in the SQL editor. It creates tables, counters, triggers, RLS policies, the `civic_images` bucket and the RPCs used by the app.
3. In Supabase → Authentication → Providers, enable **Anonymous sign-ins** (citizens) and **Email** magic links (reviewers).
4. Create your reviewer account, then promote it once in SQL:

   ```sql
   update public.profiles set role = 'reviewer' where email = 'you@example.com';
   ```
5. Copy `.env.example` to `.env.local` and fill:

   ```bash
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon key>  # or VITE_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_...>
   GEMINI_API_KEY=<server-side key>
   GEMINI_MODEL=gemini-3.1-flash-lite
   ```
6. Restart `npm run dev`. The header badge switches from **Demo** to **Live**.

Full instructions, including deployment: [docs/SETUP.md](docs/SETUP.md).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server + local `/api/triage` middleware |
| `npm run build` | Type-check, then production build |
| `npm run preview` | Preview the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (React hooks + TypeScript) |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright end-to-end tests in forced demo mode |
| `npm run format` | Prettier |

## Tests

- **52 unit tests** cover geo distance/dedupe, validation and category normalisation, Supabase key-name resolution, triage envelope fallbacks, demo repository rules (votes, flags, daily limit, resolve-with-evidence, reset) and draft persistence.
- **16 Playwright tests** cover the public shell, 404, feed search, full report submission, duplicate/upvote gate, issue detail upvote/spam/before-after, reviewer gate, In Progress → Resolved with evidence, demo reset and axe WCAG A/AA checks.
- The e2e suite runs with `VITE_FORCE_DEMO=true` and mocked geolocation, so it needs no keys or network.

```bash
npx playwright install chromium
npm run test:e2e
```

## Honest limitations

- No municipal API or email delivery is connected. Status updates are made by your own demo/live reviewers; nothing is auto-filed with a government body.
- AI severity and complaint wording are **provisional drafts**. The prompt forbids inventing street names and personal data, and the UI asks the citizen to verify every field.
- Demo reviewer gating is a passcode, not security. Live mode relies on Supabase Auth plus Postgres RLS and a `SECURITY DEFINER` status RPC.
- The triage rate limiter is in-memory per server instance. For production scale, move it to Redis or Vercel KV.
- Anonymous citizen sign-in is intentionally low-friction; abuse control is one-vote/one-flag constraints plus the daily report limit.
- The PWA is **read-only offline**: the shell and public photos load from cache, but reports are not queued or replayed. Submitting, upvoting and reviewing need a connection.

## Project map

```text
api/triage.ts                  Vercel serverless entry for AI triage
server/                        Shared triage handler + Vite dev middleware
src/components/                UI primitives, layout, map, issue/report widgets
src/hooks/                     Data, upvotes, geolocation, admin gate, document title
src/lib/                       Types, validation, geo, triage client, image pipeline,
                               draft persistence, repository contract + adapters
src/pages/                     Home, Feed, Report, Issue detail, Admin, 404
supabase/migrations/           Schema, RLS, triggers, RPCs, storage policies
tests/e2e/                     Playwright specs + axe accessibility checks
docs/                          Setup, architecture, demo script
```

More depth: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md)

## Deploy to Vercel

1. Import the repo, framework preset **Vite** (`vercel.json` is included).
2. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `GEMINI_API_KEY` in Project Settings → Environment Variables.
3. Deploy. `api/triage.ts` becomes `/api/triage`; SPA routes are rewritten to `index.html`.
4. Verify:
   - `GET /api/triage` → `405 METHOD_NOT_ALLOWED`
   - `POST /api/triage` with `{}` → `400 INVALID_REQUEST`
   - with a valid image and no key → `503 AI_NOT_CONFIGURED` (the UI then shows an offline draft)

`vercel.json` sets `functions["api/triage.ts"].includeFiles` so the shared `server/` and `src/lib/` sources are packaged into the serverless function. Without it, the deployed function fails at runtime with `ERR_MODULE_NOT_FOUND`.

For a zero-key public demo, omit the Supabase variables: the deployment runs in demo mode with browser-local data.
