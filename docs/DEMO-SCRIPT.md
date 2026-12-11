# Employers Meet 2026 demo script

**Length:** 5–6 minutes · **Surface:** phone-sized browser view (390×844) · **Default mode:** demo

## Before you start (2 minutes)

1. `npm run dev`, open http://localhost:5173 in Chrome with device emulation.
2. Open `/admin`, unlock with `civic-demo`, click **Reset demo** → confirm. Six clean seed reports.
3. Decide your photo: use the phone camera or a photo of a pothole/drain. A neutral landscape is fine; the flow is what matters.
4. Have a second image ready for the “after” photo in the reviewer step.
5. Keep the browser console closed. Keep the **Demo mode** banner visible — it is part of the honesty story.

## Script

### 1. Home (30 s)

> “CivicSnap turns a phone into a civic sensor. One photo becomes an AI-triaged, deduplicated, publicly trackable report — with before/after evidence when it’s fixed.”

Point at the demo banner: **“This build stores reports in this browser. No municipality is connected — that’s deliberate.”**

### 2. Report (2 min)

1. Tap **Report an issue**.
2. Tap **Choose from gallery** (or camera).
   - Photo is compressed on-device before anything leaves the browser.
3. Land on **Check the details**.

> “If a Gemini key is configured, this is a multimodal triage call through our server proxy. Right now there is no key in this environment, so the app shows an **offline draft** instead of pretending AI worked.”

4. Point at the Open Sans draft → **Offline draft** card, then change the category to **Pothole** and adjust severity with the slider.

> “AI is a draft. Every field is editable — the human always overrides.”

5. Tap **Set the location**. Show GPS pin + draggable Leaflet map.

> “GPS gets us close. The pin is the source of truth, so it can be dragged inside lanes and campuses.”

6. The seeded pothole 0 m away triggers **Possible duplicate within 50 m**.

> “This is the dedupe rule: same category, 50 metres. Instead of creating the fifth ticket for the same pothole, the citizen can upvote the existing one.”

7. Tap **This is the same issue** → button confirms the upvote → **Review report** unlocks.
8. On the final screen, show the complaint draft, then tap **Submit civic report**.

> “Stored locally in demo mode; in live mode this is Postgres + Storage under RLS.”

### 3. Public detail (45 s)

1. Tap **Open this report**.
2. Show status, severity, complaint copy, map point.
3. Tap **Upvote this issue** → count increments and the button locks (“One vote per citizen”).
4. Open **Report spam** once, pick a reason, submit → button becomes **Flagged**.
5. Open `/issues/demo-streetlight-peelamedu` for a resolved seed → drag the **before/after slider**.

> “Resolution is only credible with photographic evidence — reviewers cannot mark resolved without it.”

### 4. Reviewer console (90 s)

1. Go to `/admin`. Try a wrong passcode first → error. Then `civic-demo`.
2. Show the queue sorted by status/severity and the stats.
3. Pick the drainage report → set **In Progress**, add a public note (“Ward engineer notified”), save.
4. Set **Resolved** → point at the disabled button and the amber warning.

> “The rule is enforced twice: in the client and again in the database RPC.”

5. Attach the after photo → save.
6. Click **Public view** → show the new before/after evidence and the status timeline.
7. Optionally return to `/admin` → **Reset demo** to leave a clean state.

### 5. Engineering close (60 s)

- **Dual repository:** demo localStorage and Supabase adapters behind one typed contract; the UI is identical.
- **Trust boundary:** Gemini key only on the server; triage output validated with Zod; failures degrade to a labelled offline draft.
- **Database rules:** RLS for reads/writes, triggers for counters, `update_issue_status()` checks `profiles.role`, a per-user rolling 24 h report limit, unique vote/flag constraints, storage folders scoped to `auth.uid()`.
- **Proof:** 48 unit tests + 16 Playwright e2e (including axe WCAG A/AA) run in CI.
- **Honest scope:** no municipal integration, no auto-filing, no overclaiming. Free-tier stack end to end.

## If something fails

| Situation | What to say / do |
| --- | --- |
| Gemini key present but quota dead | The UI itself says AI failed and switches to offline draft. “Designed to keep working when the free tier doesn’t.” |
| No network / tiles blank | Pin and coordinates still work. Continue the flow; mention tile loading is independent. |
| Supabase not configured | It is already in demo mode; nothing to do. Show the repository explanation. |
| GPS permission denied | Drag the pin manually. “Permission handling and the pin fallback are part of the design.” |
| A demo report is missing | `/admin` → Reset demo. |

## What not to claim

- Do not say reports reach a municipality or that an official will see them.
- Do not say AI “verified” the issue; it drafts a category/severity/complaint.
- Do not call the demo passcode security; it is a gate. Live mode uses Supabase Auth + RLS.
