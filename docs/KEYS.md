# Keys & environment variables — clean steps

CivicSnap needs **two services** for live mode: Supabase (database + storage + auth) and Google AI Studio (Gemini triage). Both have free tiers. Locally everything goes into `.env.local`; on Vercel it goes into **Project → Settings → Environment Variables**.

> **Public deployment:** <https://civicsnap-tn.vercel.app>. It runs live when Supabase/Gemini variables are set and falls back to demo mode when they are missing. Add only `GEMINI_API_KEY` for real AI with browser-local data; add Supabase as well for shared live data.

> Never commit `.env.local`. It is already gitignored. `.env.example` is the safe template.

---

## 1. Supabase keys

### Create the project (once)

1. Open <https://supabase.com> → sign in with GitHub.
2. **New project** → name `civicsnap` → choose the region closest to you (e.g. Singapore) → set a database password → Create.
3. Wait ~2 minutes for provisioning.

### Copy the two browser-safe values

Open **Project Settings → API** (or **Data API**):

| Value | Where | Goes into |
| --- | --- | --- |
| Project URL | looks like `https://abcdefgh.supabase.co` | `VITE_SUPABASE_URL` |
| `anon` / publishable key | `eyJ...` (legacy anon) or `sb_publishable_...` | `VITE_SUPABASE_ANON_KEY` **or** `VITE_SUPABASE_PUBLISHABLE_KEY` (both work) |

Both are **public by design** — RLS protects the data. Never use the `service_role` / `sb_secret_...` key in the browser or in `VITE_*`.

### Apply the schema (once)

1. **SQL Editor → New query**.
2. Paste the entire file `supabase/migrations/20261211000100_init.sql`.
3. Run. It creates the tables, counters, triggers, RLS, RPCs and the `civic_images` storage bucket.

### Enable login methods (once)

**Authentication → Providers**:

- **Anonymous sign-ins** → enable (citizens).
- **Email** → enable (reviewers use magic links).

**Authentication → URL Configuration**:

- Site URL: `http://localhost:5173` locally, `https://civicsnap-tn.vercel.app` for the public deployment (add both, plus `/admin` redirect URLs if your Supabase project asks for them).

### Make yourself a reviewer (once)

1. Run the app, go to `/admin`, enter your email, open the magic link.
2. Promote the account in SQL:

```sql
update public.profiles set role = 'reviewer' where email = 'you@example.com';
```

---

## 2. Gemini API key

1. Open <https://aistudio.google.com/apikey> → sign in with Google.
2. **Create API key** → copy the value (Google keys start with `AIza...` or, for newer accounts, `AQ....`).
3. This key is **secret** and server-side only: `GEMINI_API_KEY` (never `VITE_`).

Free-tier note: Google may use free-tier prompts/images to improve products. Do not send sensitive photos. If quota runs out, CivicSnap automatically shows the **Offline draft** and the report flow still works.

Model: `GEMINI_MODEL=gemini-3.1-flash-lite` — ~2–4 s triage in testing, with up to one retry. The handler also falls back to `gemini-flash-lite-latest` and `gemini-3.5-flash` if the first model is retired, overloaded or times out. `gemini-3.8-flash` works but was measured at 90–100 s, so it is a poor demo default.

---

## 3. Local setup — `.env.local`

From `D:\projects\civicsnap` in PowerShell:

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Fill it like this:

```bash
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-or-publishable-key
# or, using the name shown in current Supabase dashboards:
# VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
GEMINI_API_KEY=your-gemini-key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Restart:

```bash
npm run dev
```

Checks:

- Header badge changes **Demo → Live**.
- Upload a photo on `/report` → triage card shows **AI triage draft** (not “Offline draft”).
- If something is wrong, the app still functions and shows the offline draft. Read the dev-server terminal for `[civicsnap]` logs.

### Demo mode instead

Leave `GEMINI_API_KEY` empty → offline draft by design. Leave Supabase values empty (or set `VITE_FORCE_DEMO=true`) → browser-local demo.

---

## 4. Vercel environment variables

The project is already linked and deployed (GitHub integration + CLI). To change live configuration:

1. Vercel Dashboard → project **civicsnap** → **Settings → Environment Variables**.
2. Add the same four values:

| Name | Environments | Secret? |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Production, Preview | No |
| `VITE_SUPABASE_ANON_KEY` or `VITE_SUPABASE_PUBLISHABLE_KEY` | Production, Preview | No (RLS protects) |
| `GEMINI_API_KEY` | Production, Preview | **Yes** |
| `GEMINI_MODEL` (optional) | Production, Preview | No |

3. **Redeploy** (Deployments → ⋯ → Redeploy). `VITE_*` values are baked at build time, so a redeploy is required after changing them.
4. Add the Vercel URL to Supabase **Authentication → URL Configuration** (Site URL + redirect URLs).

Never upload `.env.local` to Vercel or GitHub. The dashboard vars are the only copy.

---

## 5. What must stay secret

| Value | Safe in browser? | Where it lives |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | `.env.local`, Vercel env |
| `VITE_SUPABASE_ANON_KEY` / publishable key | Yes (by design) | `.env.local`, Vercel env |
| Supabase `service_role` / secret key | **No** | Never in this project |
| `GEMINI_API_KEY` | **No** | `.env.local`, Vercel env only |
| GitHub token / Vercel token / Razorpay secret | **No** | Never in the repo |

## 6. If a key leaks

1. Supabase → Settings → API → **Revoke/rotate** the key (or reset the JWT secret).
2. Google AI Studio → delete the old key, create a new one.
3. GitHub → Settings → Developer settings → revoke the token.
4. Vercel → Account Settings → Tokens → revoke.
5. Delete the leaked file (for example `D:\projects\api keys just read`) and remove it from Recycle Bin.

A leaked key remains valid until revoked — deleting the file alone is not enough.

## 7. Quick troubleshooting

| Symptom | Fix |
| --- | --- |
| Still “Demo” badge | `.env.local` not in the project root, empty values, or `VITE_FORCE_DEMO=true`; restart dev server |
| Supabase writes denied | Migration not run, or anonymous sign-ins disabled |
| Magic link goes to localhost in production | Update Supabase Site URL / redirect URLs |
| Trio always offline | `GEMINI_API_KEY` missing/incorrect or quota exhausted; check server logs |
| Vercel env ignored | You changed env after build — redeploy |
| “Storage upload failed” | Bucket/policies missing — re-run the storage part of the migration |
