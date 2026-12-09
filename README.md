# AI Quest 2026

Human + AI Collaboration Challenge: a live, 5-round team game for a Faculty Development Programme.
Next.js (App Router) on Vercel, Supabase for Postgres, Google sign-in and Realtime. See [imp-plan.md](imp-plan.md) for the full design.

## Quick start

```bash
npm install
cp .env.example .env.local      # fill in the values (see below)
npm run dev                     # http://localhost:3000
npm test                        # scoring, state machine, question bank, CSV
```

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Used only for Google sign-in and Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Server only.** All DB reads/writes go through the API with this key |
| `TEAM_SESSION_SECRET` | yes | `openssl rand -base64 32` (signs the `aq_team` cookie) |
| `NEXT_PUBLIC_SITE_URL` | yes | e.g. `https://ai-quest-2026.vercel.app`, used for the QR code and Origin checks |
| `SUBMIT_GRACE_MS` | no | default `2000` |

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

Import the GitHub repo, add the env vars for Production and Preview, deploy, then add the final domain to Google OAuth origins and Supabase redirect URLs.
Smoke test: sign in as the admin, create an event, join from two phones, play Round 1, export CSV.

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
