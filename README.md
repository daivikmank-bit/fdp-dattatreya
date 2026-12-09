# AI Quest 2026

Human + AI Collaboration Challenge: a live, 5-round team game for a Faculty Development Programme.
Next.js (App Router) on Vercel, Supabase for Postgres, Google sign-in and Realtime. See [imp-plan.md](imp-plan.md) for the full design.

## Quick start

```bash
npm install
cp .env.example .env.local      # fill in the values (see below)
npm run dev                     # http://localhost:3000
npm test                        # unit: scoring, state machine, question bank, bots, AI-grader parsing
```

### Tests

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm test` | 73 unit tests (scorers, state machine, bank, bots) | nothing |
| `npm run test:e2e` | Live facilitator flow (49 checks: admin access, controls, overrides, also-accept, tie-break, CSV exports, audit log) and a full solo demo against the bots (26 checks). Creates and deletes its own test users and events. | `npm run dev` + `.env.local` |
| `npm run test:ui` | Playwright: landing, demo and projector screens at phone (390×844), tablet (820×1180) and projector (1920×1080) sizes; axe WCAG 2.1 AA checks; no sideways scrolling; reduced motion. Screenshots go to `tests/ui/screenshots/`. | `npm run dev` + `.env.local`; first time: `npx playwright install chromium` |
| `npm run test:load -- <url>` | 60 teams × 2 devices answering in one 5-second burst: no failed, lost or doubled submissions, p95 < 500 ms. Creates and deletes a throwaway event. | `.env.local` with the target's `TEAM_SESSION_SECRET`; run against a production build or the deployed site, from a good connection |

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Used only for Google sign-in and Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Server only.** All DB reads/writes go through the API with this key |
| `TEAM_SESSION_SECRET` | yes | `openssl rand -base64 32` (signs the `aq_team` cookie) |
| `NEXT_PUBLIC_SITE_URL` | yes | e.g. `https://ai-quest-2026.vercel.app`, used for the QR code and Origin checks |
| `SUBMIT_GRACE_MS` | no | default `2000` |
| `CRON_SECRET` | on Vercel | Any long random string; protects the nightly demo cleanup cron |
| `PROMPT_GRADER` | no | `heuristic` (default, free) or `llm` to grade Round 2 with Gemini |
| `GEMINI_API_KEY` | only with `llm` | **Server only.** If the call fails or takes over 8 s, the heuristic score is used |
| `GEMINI_MODEL` | no | default `gemini-2.5-flash` |

## Supabase setup

1. Create a project (region **Mumbai / ap-south-1**).
2. Run `supabase/migrations/0001_init.sql`, then `0002_service_role_grants.sql`, in the SQL editor (or `npx supabase link && npx supabase db push`).
   It creates every table with RLS on and no client policies, and seeds the `admins` allowlist with `dpmankame@gmail.com`.
3. Run `supabase/seed.sql` to load the questions. To change questions, edit `supabase/content/bank.ts`, then `npm run seed` to regenerate `seed.sql`.
4. Storage: create a **public** bucket `round1` and upload `r1-b.webp` (real classroom photo) and `r1-f.webp` (AI-generated classroom image). Keep each under ~300 KB.
5. Auth → Providers → Google: paste the Google OAuth client ID/secret. Auth → URL Configuration: add `http://localhost:3000/**` and your Vercel URLs.
6. To add a co-facilitator: `insert into admins (email) values ('someone@example.com');`

## Google Cloud (OAuth)

OAuth consent screen (External, scopes `openid email profile`, **published**). Create a Web OAuth client:
- JavaScript origins: `http://localhost:3000`, `https://<your-app>.vercel.app`
- Redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`

## Deploy (Vercel)

1. Push the repo to GitHub, then in Vercel: **Add New → Project → Import** it (framework preset: Next.js, no build settings to change).
2. Add every variable from the table above for **Production** (and Preview if you use preview deploys). Set `NEXT_PUBLIC_SITE_URL` to the Vercel URL, e.g. `https://ai-quest-2026.vercel.app`, and generate a new `CRON_SECRET`.
3. **Settings → Functions → Function Region**: pick the region closest to your Supabase project (Mumbai = `bom1`). Every answer makes a few database calls, so this matters most for speed.
4. Deploy, then add the URL in three places:
   - Supabase → Auth → URL Configuration: **Site URL** = the Vercel URL, and add `https://<your-app>.vercel.app/**` to Redirect URLs.
   - Google Cloud → OAuth client → **Authorised JavaScript origins**: add `https://<your-app>.vercel.app`. The redirect URI stays the Supabase callback.
   - If you later add a custom domain, repeat both and update `NEXT_PUBLIC_SITE_URL`.
5. Smoke test: sign in as the admin on a laptop and on a phone, create an event, join from two phones, play Round 1, open `/screen/<code>` on the projector, export the CSV.
6. Load test from a good connection: `npm run test:load -- https://<your-app>.vercel.app`.

## How it fits together

| Path | What |
| --- | --- |
| `/` → `/join/[code]` → `/play/[code]` | Team flow (Google captain or team name + 4-digit PIN) |
| `/screen/[code]` | Projector: QR lobby, timer, live leaderboard, final ceremony |
| `/admin`, `/admin/events/[id]`, `.../review` | Facilitator control room, overrides, quality marks, tie-breaks, CSV |
| `lib/scoring/*` | Pure scorers (unit-tested) |
| `lib/engine/state.ts` | Pure round/event state machine (unit-tested) |
| `lib/engine/play.ts`, `app/api/**` | Server-only game logic; answer keys never leave the server before reveal |
| `supabase/content/bank.ts` | Question bank **draft**: items marked `ORGANISER` need real content and sign-off |

Rules: server time is the only clock; scoring happens only on the server; the server broadcasts a data-free `changed` ping on `event:<CODE>` and screens refetch (polling every 5 s if Realtime drops).
