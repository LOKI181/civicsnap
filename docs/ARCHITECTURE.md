# Architecture

## Overview

```text
Citizen (mobile browser)
  └─ ReportPage
       ├─ image.ts            decode → downscale → JPEG data URL (≤ ~520 KB)
       ├─ POST /api/triage ──► server/triageHandler.ts ──► Gemini
       │                         └─ validates, normalises, falls back
       ├─ geo.ts              GPS, 50 m Haversine duplicate check
       ├─ draft.ts            localStorage field persistence
       └─ Repository.submitReport()
                                ├─ demo adapter   → localStorage
                                └─ supabase adapter → Postgres + Storage
Reviewer console
  └─ Repository.updateStatus()
       ├─ demo adapter       → status event + after photo in localStorage
       └─ supabase adapter   → update_issue_status() RPC (role checked in SQL)
```

## Data layer

Everything UI-facing goes through the `Repository` interface in `src/lib/types.ts`. Two adapters implement it:

- **`src/lib/repositories/demo.ts`** — seeded localStorage state (versioned), zero configuration. Enforces the same rules as Postgres in-memory: daily limit, one vote/flag, resolve requires evidence, public status events.
- **`src/lib/repositories/supabase.ts`** — Supabase JS client. Uses anonymous auth for citizens, magic links for reviewers, Storage for photos and RPCs for geo queries, stats and status updates.

`src/lib/repository.ts` selects the adapter at module load: demo when Supabase env is missing or `VITE_FORCE_DEMO=true`, otherwise Supabase. The rest of the app never branches on the backend, except small copy that explains demo storage.

### Why a repository instead of direct Supabase calls

- The entire product is demoable with no accounts, keys or network.
- Business rules are unit-testable without a database.
- Swapping the backend later does not touch UI components.
- The type contract makes the two implementations comparable in review.

## AI triage

- **Browser → proxy only.** The Gemini key exists solely in server env. `server/triageHandler.ts` is shared by the Vite dev middleware and the Vercel function, so there is one implementation of prompt, schema, parsing and failure mapping.
- **Structured output.** Gemini is called with `responseMimeType: application/json` and a response schema (category enum, severity 1–10, summary, complaint, confidence, hazards). The response is still parsed defensively, then re-validated with Zod on the server and normalised with `normalizeCategory` / `clampSeverity`.
- **Model fallbacks.** If the configured model is unavailable, the handler tries fallback models before failing.
- **Failure is a feature.** Missing key → 503 `AI_NOT_CONFIGURED`; quota → 429 `AI_QUOTA_EXHAUSTED`; bad JSON/network → 502. The client converts all of these into an **offline draft** with `confidence 0.28`, labelled “Offline draft”, and the citizen can submit anyway. The UI never claims AI succeeded when it did not.
- **Prompt-injection posture.** The prompt tells the model to ignore text inside the image, not to identify people/plates/private property, and not to invent area names (use `[AREA]`). Output is length-clamped and category-normalised before storage.
- **Abuse control.** In-memory IP rate limit, 30 requests/hour/instance. For production, move to Redis/Vercel KV.
- **Human override.** Category, severity, summary and complaint are editable; “Apply this draft” re-applies the AI suggestion. Severity is treated as provisional in the copy.

## Deduplication

1. On step 3, the client queries active reports of the same category.
2. Demo adapter filters locally; Supabase calls `get_nearby_issues(lat, lng, radius, category)`, a `stable` SQL function with a cheap lat/lng bounding-box prefilter and a Haversine distance filter/order. No PostGIS extension is required.
3. The UI renders the 3 nearest matches inside 50 m. The citizen must either upvote an existing report or explicitly acknowledge “this is a different problem” before review is enabled.
4. One vote per user is enforced by `unique (issue_id, user_id)` and surfaced as `DUPLICATE_VOTE`.

The 50 m radius is intentionally conservative: potholes rarely move, but two nearby streetlights can be distinct issues, hence the explicit override checkbox.

## Database and security

| Concern | Enforced by |
| --- | --- |
| Public read of reports/events | `select` RLS + explicit grants to `anon, authenticated` |
| Citizens write only their own report/upvote/flag | `auth.uid()` RLS checks |
| One vote/flag per user | unique constraints + counter triggers |
| Reviewers only change status | `update_issue_status()` `SECURITY DEFINER` checks `profiles.role` |
| Resolution evidence mandatory | RPC raises `EVIDENCE_REQUIRED` unless an after image exists |
| Daily report limit | before-insert trigger, advisory lock per user, rolling 24 h |
| Counters not client-writable | maintained by triggers; no update grant on `issues` |
| Photo isolation | storage policy on `(storage.foldername(name))[1] = auth.uid()` |
| Role escalation | no client update grant on `profiles.role`; service role only |

No client update/delete policy exists on `issues`, so all reviewer writes go through the RPC and remain auditable as `status_events`.

## Frontend structure

- `src/components/ui.tsx` — Button/Card/Badge/Field/Input/Select/Textarea/Modal/Spinner/Skeleton/EmptyState. Visual system is in `src/index.css` (Tailwind v4 `@theme`): paper/ink/teal/coral/amber, stamp shadows, display/mono fonts.
- `src/components/layout.tsx` — header, bottom mobile nav, demo banner, footer, `PageHeader`, `ScrollToTop`.
- `src/components/map/LocationMap.tsx` — plain Leaflet wrapper (Map/Container/click/drag/markers/recenter). Avoids react-leaflet’s React 19 peer constraints and keeps the imperative map lifecycle in one place.
- Pages compose repository data through small hooks (`useIssues`, `useViewer`, `useUpvotes`, `useGeolocation`, `useDemoAdminGate`).

The report flow keeps all state locally (no global store) and persists only the draft fields, with debounce, to survive reloads/network drops. Images are intentionally excluded from drafts.

## Mobile-first design

- Single-column cards, 44 px-ish controls, sticky bottom nav, camera capture input.
- `aspect-[4/3]` evidence imagery, side-by-side before/after slider with a native range input (keyboard accessible).
- Map is a progressive enhancement: coordinates and the draggable pin work even if tiles fail.

## Testing

- **Unit (Vitest + jsdom):** distance/dedupe math, validation/normalisation, triage fallback envelopes, demo repository invariants, draft persistence.
- **E2E (Playwright):** forced demo mode, mocked geolocation, SVG photo fixture, real dev server and triage middleware. Covers report submission, offline triage labelling, duplicate gate, feed filters, detail upvote/spam/evidence, reviewer passcode/status/resolution/reset, 404.
- **Accessibility:** axe-core WCAG 2 A/AA scan on home, feed and report pages; serious/critical violations fail the suite.

## Known trade-offs / next steps

- Gemini free tier is best-effort; the offline path is the reliability story.
- Rate limiting is per-instance memory.
- Storage uses data URLs in demo and direct Storage uploads in live mode; a signed-upload flow would help very large deployments.
- Duplicate detection is client-triggered on pin/category change; a Postgres unique-ish partial index is not appropriate at 50 m without PostGIS.
- Not yet included: push notifications, department routing, Tamil UI translation, moderation queue for spam flags, offline upload queue (the draft covers authoring, not submission).
- Anonymous citizens can reset their browser identity; the daily limit is per identity. Real deployments should add phone OTP or device attestation.
