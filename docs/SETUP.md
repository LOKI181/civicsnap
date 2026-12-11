# CivicSnap setup

The app runs with **zero configuration** in demo mode. Follow this guide only when you want live sync, real reviewer accounts or AI triage.

## 1. Requirements

- Node.js 22+ (built on Node 24)
- npm 10+
- Optional: a free [Supabase](https://supabase.com) project and a [Gemini API key](https://aistudio.google.com/apikey)

## 2. Demo mode

```bash
npm install
npm run dev
```

- Browser-local data (`localStorage`), six seed reports.
- Reviewer console at `/admin`, passcode `civic-demo` (override with `VITE_ADMIN_PASSCODE`).
- AI triage without `GEMINI_API_KEY` returns a clearly labelled **Offline draft**.

To force demo mode even when Supabase variables exist:

```bash
VITE_FORCE_DEMO=true
```

The Playwright suite uses this.

## 3. AI triage (Gemini)

The key never reaches the browser. `server/triageHandler.ts` is shared by:

- the Vite dev middleware (`server/viteTriagePlugin.ts`)
- the Vercel function (`api/triage.ts`)

Set in `.env.local`:

```bash
GEMINI_API_KEY=your-key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Notes:

- `GEMINI_MODEL` is optional; the handler also tries `gemini-3.1-flash-lite`, `gemini-flash-lite-latest` and `gemini-3.5-flash` when a model is retired, overloaded or times out. `gemini-3.1-flash-lite` measured ~2–4 s vs 90–100 s for `gemini-3.8-flash`. Overloaded models get one quick retry within a 40 s total budget.
- Requests are capped at 30 per IP per hour in memory. Good for a demo; use Redis/KV for real scale.
- If the key is missing, quota is exhausted or the response is malformed/cut off, the API returns a structured error and the client shows the offline draft. The report flow never blocks on AI.
- The prompt instructs the model to ignore text inside the image and to avoid people, plates, private property and invented street names.

## 4. Supabase live mode

### 4.1 Create the project

Create a project at [supabase.com](https://supabase.com). Wait for the database to finish provisioning.

### 4.2 Apply the schema

Open **SQL Editor → New query**, paste the whole of:

```text
supabase/migrations/20261211000100_init.sql
```

Run it once. The migration creates:

- `profiles` (role: citizen / reviewer / admin)
- `issues`, `issue_upvotes`, `status_events`, `spam_reports`
- counter triggers for upvotes and spam flags
- a per-user rolling 24-hour report limit trigger (10 reports)
- `get_nearby_issues()` Haversine RPC with a bounding-box prefilter
- `get_civic_stats()`
- `update_issue_status()` — reviewer-only, `SECURITY DEFINER`, requires an after image for Resolved
- RLS policies and explicit grants
- the public `civic_images` storage bucket + policies scoped to `auth.uid()` folders

Re-running is safe: `create ... if not exists`, `create or replace` and `drop policy if exists` are used throughout.

### 4.3 Enable authentication

In **Authentication → Providers**:

1. Enable **Anonymous sign-ins** — citizens are anonymous Supabase users. RLS keys one vote/flag/report limit to that user id.
2. Enable **Email** (magic link) — reviewers sign in without a password.

In **Authentication → URL Configuration**, set Site URL to `http://localhost:5173` for local work and your Vercel domain for production.

### 4.4 Create a reviewer

1. Visit `/admin` in the app and request a magic link (the app calls `signInWithOtp`).
2. Open the link, complete sign-in, then promote the account once:

```sql
update public.profiles set role = 'reviewer' where email = 'you@example.com';
```

3. Reload `/admin`. The citizen-role screen should be replaced by the queue.

Roles are enforced in Postgres by `update_issue_status()` and the spam-report select policy. Changing `profiles.role` from the browser is not granted.

### 4.5 Configure the client

Create `.env.local` (copy `.env.example` and fill it):

```bash
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public key>
# or VITE_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_...>
GEMINI_API_KEY=<server key>
```

Restart the dev server. The header badge reads **Live**; the demo banner disappears.

### 4.6 Verify live mode

```sql
-- after submitting a report
select id, category, status, upvote_count, area_address from public.issues order by created_at desc limit 5;
select * from storage.objects where bucket_id = 'civic_images';
-- reviewer flow
select * from public.status_events order by created_at desc limit 5;
```

Expected:

- a report row owned by an anonymous user id
- one object under `<user-id>/…` in `civic_images`
- status events written only through the RPC
- resolving without an after photo raises `EVIDENCE_REQUIRED`

## 5. Deploy to Vercel

1. Push the repo and import it in Vercel. Framework preset: **Vite**.
2. Environment variables (Production + Preview):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` (or `VITE_SUPABASE_PUBLISHABLE_KEY`)
   - `GEMINI_API_KEY`
   - optional `VITE_ADMIN_PASSCODE` (demo fallback only)
3. Deploy. `vercel.json` rewrites non-API routes to `index.html`; `api/triage.ts` is detected as a function. The `functions["api/triage.ts"].includeFiles` entry packages the shared `server/` and `src/lib/` sources — without it the function crashes with `ERR_MODULE_NOT_FOUND` on Vercel.
4. Add the Vercel URL to Supabase **Authentication → URL Configuration** and the Storage CORS origins if needed.

For a key-free public demo, skip the Supabase variables. The deployment falls back to browser-local demo mode automatically.

## 6. Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Header shows **Demo** even with env values | `.env.local` not in the project root, not reloaded, values empty, or `VITE_FORCE_DEMO=true` is still set. Restart `npm run dev`. |
| “Offline draft” on every photo | No `GEMINI_API_KEY`, wrong key, quota exhausted, or the dev server was started without env. Check the terminal log from the handler. |
| `AI_QUOTA_EXHAUSTED` | Gemini free-tier quota is used up. The app still works; offline drafts continue. |
| Storage upload failed | Migration not applied, bucket missing, or the user folder does not match `auth.uid()` — re-run the storage section of the migration. |
| `new row violates row-level security policy` | Not signed in (anonymous auth disabled), or trying to write a status without the reviewer role. |
| “Daily limit reached” unexpectedly | 10 reports already exist for that anonymous user in the last 24 hours. Demo: reset from `/admin`. Live: wait or use another session. |
| Map tiles blank | No network access to `tile.openstreetmap.org`. The pin and coordinates still work; try again online. |
| Magic link lands on localhost in production | Update Supabase Site URL / Redirect URLs to the deployed domain. |
| Playwright install fails | Run `npx playwright install chromium` (CI: `--with-deps chromium`). |

## 7. Quality gates

```bash
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

CI runs all of these on every push (`.github/workflows/ci.yml`).
