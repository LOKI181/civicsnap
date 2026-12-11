# Phase status — CivicSnap (Employers Meet 2026)

All four deck phases are implemented and verified. This file is the single checklist for what is **done**, what is **live-infra only**, and what is **future scope**.

Legend: ✅ built & tested · 🟡 needs your cloud account · ⬜ future (not MVP)

## Phase 1 — Foundation

| Deliverable | Status | Where |
| --- | --- | --- |
| Vite + React 19 + TypeScript project | ✅ | `package.json`, `vite.config.ts` |
| Tailwind 4 design system (mobile-first) | ✅ | `src/index.css`, `src/components/ui.tsx` |
| App shell: header, bottom nav, footer, demo banner | ✅ | `src/components/layout.tsx` |
| Home, public feed, issue detail, 404 | ✅ | `src/pages/` |
| Demo repository with 6 seed reports | ✅ | `src/lib/repositories/demo.ts` |
| Supabase adapter + env auto-switch | ✅ | `src/lib/repositories/supabase.ts`, `src/lib/repository.ts` |
| Routing + lazy route splitting | ✅ | `src/App.tsx` |

## Phase 2 — AI triage + deduplication

| Deliverable | Status | Where |
| --- | --- | --- |
| Multimodal triage (category, severity 1–10, summary, complaint, hazards, confidence) | ✅ | `server/triageHandler.ts` |
| Server-only key boundary + Zod validation + model fallbacks | ✅ | `server/triageHandler.ts` |
| Vite dev proxy + Vercel function share one handler | ✅ | `server/viteTriagePlugin.ts`, `api/triage.ts` |
| Offline deterministic draft, clearly labelled | ✅ | `src/lib/triage.ts`, `TriageSummaryCard.tsx` |
| Manual override for every AI field | ✅ | `ReportPage` step 2 |
| 1-tap camera/gallery + on-device compression | ✅ | `src/lib/image.ts`, `ReportPage` |
| GPS + draggable Leaflet pin fallback + OSM link | ✅ | `LocationMap.tsx`, `useGeolocation.ts` |
| 50 m same-category dedupe with upvote unlock | ✅ | `src/lib/geo.ts`, `DuplicateNotice.tsx`, `get_nearby_issues` RPC |
| Offline report draft persistence | ✅ | `src/lib/draft.ts` |

## Phase 3 — Tracker + evidence

| Deliverable | Status | Where |
| --- | --- | --- |
| Public feed search/category/status/sort + map | ✅ | `src/pages/FeedPage.tsx` |
| Issue detail, complaint copy/share, timeline | ✅ | `src/pages/IssueDetailPage.tsx` |
| Before/after evidence slider | ✅ | `BeforeAfter.tsx` |
| Reviewer console with demo gate + live magic link | ✅ | `src/pages/AdminPage.tsx` |
| Status updates; Resolved requires after photo (client + DB) | ✅ | `AdminPage`, `update_issue_status()` |
| One upvote per user, one spam flag per user | ✅ | unique constraints + demo adapter |
| Spam reporting UI | ✅ | `SpamReportDialog.tsx` |
| Rolling 24 h daily report limit (10) | ✅ | demo adapter + DB trigger |
| RLS, counters, storage policies, Haversine/stat RPCs | ✅ | `supabase/migrations/20261211000100_init.sql` |

## Phase 4 — Polish + deploy

| Deliverable | Status | Where |
| --- | --- | --- |
| 52 Vitest unit tests | ✅ | `src/**/*.test.ts` |
| 16 Playwright e2e tests (incl. axe WCAG A/AA) | ✅ | `tests/e2e/` |
| Typecheck, lint, build all green | ✅ | verified locally |
| Route-level code splitting (~147 kB demo / ~202 kB live initial gzip) | ✅ | `src/App.tsx` |
| README, SETUP, ARCHITECTURE, DEMO-SCRIPT | ✅ | `docs/` |
| CI workflow (lint → typecheck → test → build → e2e) | ✅ | `.github/workflows/ci.yml` |
| Vercel config + serverless triage entry | ✅ | `vercel.json`, `api/triage.ts` |
| GitHub repository (public, CI on push) | ✅ | <https://github.com/LOKI181/civicsnap> |
| Vercel public deployment (live when configured, demo fallback) | ✅ | <https://civicsnap-tn.vercel.app> |
| Supabase project + migration applied | 🟡 | needs your Supabase account (free) |
| Gemini API key configured | 🟡 | needs your Google AI Studio key (free) |
| Vercel env vars for live mode | 🟡 | dashboard, after the two keys above |

## Deck risk checklist

| Risk fix | Status | Note |
| --- | --- | --- |
| Manual AI override | ✅ | All fields editable |
| Map pin drag fallback | ✅ | Pin is source of truth |
| Proximity + category duplicate check | ✅ | 50 m, same category |
| Before/after preliminary evidence | ✅ | Slider + mandatory after photo |
| One vote per user | ✅ | Unique constraint |
| Report spam | ✅ | Reason + one flag per user |
| Compress images | ✅ | Canvas downscale/JPEG |
| Daily report limit | ✅ | 10 rolling reports |
| Offline draft saving | ✅ | Fields only; images excluded deliberately |
| Citizen OTP/login as anti-spam | ⬜ | MVP used anonymous identity + DB limits. Email OTP is the documented next step (`docs/ARCHITECTURE.md`) |

## Deck future scope (explicitly not MVP)

- WhatsApp / Telegram reporting bot
- Tamil UI (API accepts `locale: 'ta'`; UI is English today)
- Ward-level analytics dashboard
- Municipal department routing / official API integration

## Honest scope

No report reaches a municipality. AI severity and complaint are drafts. Demo mode is browser-local; live mode writes only to **your own** Supabase project.
