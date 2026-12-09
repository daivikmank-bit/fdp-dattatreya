# AI Quest 2026 – Implementation Plan

**Human + AI Collaboration Challenge** · "Think Like a Human. Work with AI. Excel Together."
Plan date: 9 Dec 2026 · Admin: `dpmankame@gmail.com`

---

## 1. Summary

AI Quest 2026 is one Next.js app on Vercel. Supabase provides the database, Google sign-in and live updates. The work splits into 7 phases and takes about **19 working days**. Everyone signs in with Google, and only **dpmankame@gmail.com** can open the admin control room. Teams can also join with just a team name and PIN, so no one is shut out on the day.

### Key decisions

| Area | Decision |
| --- | --- |
| Sign-in | Team captains and the admin use Google sign-in through Supabase Auth. Teams without a Google account can join with a team name and PIN. |
| Admin access | An allowlist table is seeded with `dpmankame@gmail.com`. The server checks it on every admin page and admin API call, and a SQL function checks it inside the database. This Google allowlist replaces the spec's "password-protected" admin. |
| Scoring | Scores are computed only on the server. Answer keys never reach the browser, and players can't write to score tables. |
| Timers | The server stores when each round opens and closes. Every screen counts down from those times, and the server rejects late answers. |
| Live sync | Each event has one Supabase Realtime channel. It tells every phone and the projector when something changes, and each screen then refetches from the server. |
| Round 2 prompt scoring | A rule-based rubric gives an instant score labelled **"Indicative"**. An AI grader can be switched on if wanted. The facilitator can override any score. |
| Free-text answers | Rounds 3, 4 and 5 score automatically through "pick the best reason" choices. Teams can also write free text, which the facilitator sees and can reward with quality marks. |

### Gaps in the brief, resolved here

| Spec item | Issue | Resolution |
| --- | --- | --- |
| Round 1 bonus | Every accepted answer is "within the time limit", because late answers are blocked. | **Speed bonus:** 4 points if all 8 items are answered with ≥50% of the time left, 2 points if ≥25% is left, otherwise 0. The bonus needs at least 5 of 8 correct, so fast random clicking earns nothing. |
| Round 4 arithmetic | 3 scenarios × (3 + 2 + 1) = 18, not 20. | The last 2 points are a facilitator **"quality of justification"** mark (0–2) for the whole round. |
| Round 5 verdicts | For some cases it's unclear what Accept / Reject / Accept with conditions applies to. | Each case is framed as a **motion** that the committee rules on (see Round 5). The FDP organiser should sign off the suggested answers. |
| Round 2 timing | The round lasts 5 minutes, but the writing window is 90 seconds. | Teams write for 90 s. About 3 minutes of reveal and discussion follow, then scores lock. |
| Total time | The rounds add up to 25 minutes. | Intros and transitions bring the total to about 30 minutes. The admin moves each step forward by hand, so the facilitator controls the pace. |
| Round 1 "Cannot determine" | It never matches the ground truth, so it can never score. | It stays as an honest option. The post-round screen shows how many teams chose it and explains why. The admin can set any single item to also accept "Cannot determine". |

---

## 2. Architecture and tech stack

The browser only displays and submits. The Next.js server decides everything that matters: time, correctness and scores. Supabase stores the data and broadcasts changes.

```mermaid
flowchart LR
  subgraph Browsers
    P[Team phones /play]
    S[Projector /screen]
    A[Admin /admin]
  end
  subgraph Vercel["Next.js on Vercel"]
    MW[middleware.ts<br/>session refresh, /admin guard]
    API[Route Handlers<br/>/api/play/*, /api/admin/*]
    SC[Scoring engine<br/>pure TS functions]
  end
  subgraph Supabase
    AUTH[Auth<br/>Google OAuth]
    DB[(Postgres + RLS)]
    RT[Realtime channel<br/>event:CODE]
    ST[Storage<br/>Round 1 images]
  end
  P -- submit / get state --> API
  A -- control actions --> API
  S -- get state --> API
  API --> SC
  API -- service role --> DB
  API -- broadcast 'changed' --> RT
  RT -- 'changed' --> P & S & A
  A & P -- Google sign-in --> AUTH
  P & S -- images --> ST
```

| Layer | Choice | Notes |
| --- | --- | --- |
| Framework | Next.js (App Router, latest stable) | Server Components for pages, Route Handlers for the API |
| Language | TypeScript (strict) | Shared types for questions, answers and events |
| Styling | Tailwind CSS | Theme tokens for navy, cyan, electric blue and purple |
| Animation | Motion (formerly Framer Motion) | Package `motion`, imported from `motion/react` |
| Icons | Lucide React | |
| Validation | Zod | Every API request body is parsed before use |
| Backend | Supabase: Postgres, Auth, Realtime, Storage | Region: Mumbai (`ap-south-1`) for low latency from Bengaluru |
| Supabase client | `@supabase/ssr` | Cookie sessions that work in Server Components and middleware |
| QR codes | `qrcode.react` | Encodes the join link with the event code |
| Confetti | `canvas-confetti` | Used on the final screen and for round wins |
| Sound | Small OGG/MP3 files played with the Web Audio API | Mute toggle on every screen |
| Optional AI grader | Off by default (free rule-based rubric). If wanted, a free-tier LLM API such as Google Gemini, called only from the server | Indicative scoring for Round 2 |
| Testing | Vitest (scoring logic), Playwright (end to end), k6 (load) | |
| Hosting | Vercel | A preview deploy for every branch |

### Three rules that hold the design together

1. **Server time is the only clock.** Each round row stores `opens_at` and `closes_at`. Screens compute the countdown from these and correct for clock drift with a server-time offset fetched from `/api/time` on load.
2. **Scoring happens only on the server.** Players post answers to `/api/play/submit`. The handler checks that the round is open, the team is valid and the question hasn't been answered yet. It then scores the answer against keys in a table the browser can't read.
3. **Broadcast, then refetch.** After any state change the server sends a small `{type:'changed', scope:'round'|'leaderboard'}` message, and each screen refetches what it needs. Messages carry no data, so a spoofed message can only cause an extra refetch. If the channel drops, screens poll every 5 s until it reconnects.

---

## 3. Authentication: Google sign-in and admin control

| Who | How they get in | What they can do |
| --- | --- | --- |
| **Admin (dpmankame@gmail.com)** | "Sign in with Google" on `/login`, which leads to `/admin` | Everything in the admin dashboard |
| Team captain with Google | Scans the QR code, taps "Continue with Google", enters a team name | Plays for the team; rejoins on any device by signing in again |
| Team without Google | Scans the QR code, enters a team name, receives a 4-digit PIN | Plays for the team; rejoins with team name + PIN |
| Teammate on a second phone | Enters team name + PIN | Sees the same screen; each question still takes one submission per team |
| Projector | The admin opens `/screen/[code]` | Read-only: lobby QR, timers, leaderboard, final screen |
| Any other Google account at `/admin` | Sees `/not-authorized` | Nothing |

### 3.1 Google Cloud setup

1. Create a Google Cloud project. Under **APIs & Services → OAuth consent screen**, choose **External** and fill in the app name, support email and authorised domains (your Vercel domain and `<project-ref>.supabase.co`).
2. Request only the `openid`, `email` and `profile` scopes, then **publish** the app. In Testing mode only listed test users can sign in.
3. Under **Credentials → Create OAuth client ID → Web application**:
   - Authorised JavaScript origins: `http://localhost:3000` and `https://<your-app>.vercel.app`
   - Authorised redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
4. Copy the client ID and client secret.

### 3.2 Supabase setup

1. **Authentication → Providers → Google**: enable it and paste the client ID and secret.
2. **Authentication → URL Configuration**:
   - Site URL: your production URL
   - Redirect URLs: `http://localhost:3000/**`, `https://<your-app>.vercel.app/**` and your Vercel preview pattern
3. Run the migrations in Section 4. They create the `admins` table and insert `dpmankame@gmail.com`.

### 3.3 Code

**Sign-in button (client):**

```ts
await supabase.auth.signInWithOAuth({
  provider: 'google',
  options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
});
```

**Callback** `app/auth/callback/route.ts`: calls `supabase.auth.exchangeCodeForSession(code)`, then redirects to `next`. To block open redirects, it only accepts a relative `next` that starts with `/`.

**Admin guard** for every admin page and admin API route:

```ts
// lib/auth/require-admin.ts
import 'server-only';
export async function requireAdmin() {
  const supabase = await createClient();                    // @supabase/ssr server client
  const { data: { user } } = await supabase.auth.getUser(); // verified with Supabase, not just read from the cookie
  if (!user?.email) redirect('/login?next=/admin');
  const { data } = await supabaseAdmin                       // service-role client
    .from('admins').select('email')
    .eq('email', user.email.toLowerCase()).maybeSingle();
  if (!data) redirect('/not-authorized');
  return user;
}
```

API routes use a variant that returns **403 JSON** instead of redirecting.

**The same rule in the database:**

```sql
create table admins (email text primary key check (email = lower(email)));
insert into admins (email) values ('dpmankame@gmail.com');

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where email = lower(auth.jwt() ->> 'email'));
$$;
```

`middleware.ts` refreshes the Supabase session on each request and sends any `/admin/*` request without a session to `/login`. `requireAdmin()` on the server always makes the final allow/deny decision. **To add a co-facilitator later**, insert one more row into `admins`.

### 3.4 Team sessions

- On registration the server creates the team and generates a 4-digit PIN. It stores only a bcrypt hash and shows the PIN once, in large type, with a "screenshot this" hint.
- The server sets the cookie **`aq_team`**: httpOnly, Secure, SameSite=Lax, valid for 12 h. It's a JWT signed with `TEAM_SESSION_SECRET` that holds `team_id` and `event_id`. **A page refresh keeps the team signed in.**
- If the captain used Google, `teams.captain_user_id` is set, so signing in on a new device restores the team without the PIN.
- PIN attempts are limited to 5 per team name per 10 minutes.
- Team names must be unique per event (case-insensitive) and 3–24 characters long, and they pass a basic profanity filter.

---

## 4. Database schema, security and realtime

All tables have **RLS enabled with no policies for `anon` or `authenticated`**. The browser never reads or writes tables directly. Every read and write goes through Next.js route handlers that use the service-role key. Players therefore can't change scores or read answer keys, even with the public anon key.

### 4.1 Migrations (`supabase/migrations/0001_init.sql`)

```sql
create extension if not exists pgcrypto;

create type event_status as enum ('draft','lobby','running','paused','finished');
create type round_status as enum ('locked','intro','open','closed','revealed');

-- admins: see Section 3.3

create table events (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,                 -- 6-char join code, e.g. 'AQ7K2M'
  name          text not null default 'AI Quest 2026',
  status        event_status not null default 'draft',
  current_round smallint not null default 0,          -- 0 = lobby, 1..5 = rounds, 6 = final
  is_demo       boolean not null default false,
  reveal_mode   text not null default 'instant',      -- 'instant' | 'end_of_round'
  winners_announced_at timestamptz,
  created_by    uuid references auth.users,
  created_at    timestamptz not null default now()
);

create table rounds (
  event_id   uuid references events on delete cascade,
  round_no   smallint check (round_no between 1 and 5),
  status     round_status not null default 'locked',
  duration_s int not null,                  -- 240, 90 (R2 writing), 300, 360, 300
  opens_at   timestamptz,
  closes_at  timestamptz,
  paused_at  timestamptz,                   -- not null = paused
  primary key (event_id, round_no)
);

create table teams (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references events on delete cascade,
  name            text not null,
  pin_hash        text not null,
  captain_user_id uuid references auth.users,
  captain_email   text,
  is_bot          boolean not null default false,   -- demo mode
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz
);
create unique index teams_event_name_uq on teams (event_id, lower(name));

create table questions (
  id         text primary key,          -- 'r1q1' .. 'r5q5', 'tb1' ..
  round_no   smallint not null,         -- 0 = tie-breaker bank
  position   smallint not null,
  kind       text not null,             -- human_or_ai | prompt | catch_error | collab | ethics | tiebreak
  content    jsonb not null,            -- what players see
  max_points numeric not null
);

create table answer_keys (               -- never sent to the browser before reveal
  question_id text primary key references questions on delete cascade,
  key         jsonb not null,
  reveal      jsonb not null             -- explanation, tip, improved prompt, etc.
);

create table submissions (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references events on delete cascade,
  team_id         uuid not null references teams on delete cascade,
  question_id     text not null references questions,
  round_no        smallint not null,
  answer          jsonb not null,
  submitted_at    timestamptz not null default now(),   -- server time only
  auto_points     numeric not null default 0,
  auto_detail     jsonb,                                -- rubric breakdown, matched phrases
  override_points numeric,
  override_by     text,
  override_reason text,
  final_points    numeric generated always as (coalesce(override_points, auto_points)) stored,
  unique (team_id, question_id)
);
create index on submissions (event_id, round_no);

create table round_adjustments (          -- R1 speed bonus, R4 quality mark, manual +/-
  team_id  uuid references teams on delete cascade,
  round_no smallint,
  kind     text,                           -- 'speed_bonus' | 'quality' | 'manual'
  points   numeric not null,
  set_by   text not null,                  -- 'system' or admin email
  reason   text,
  primary key (team_id, round_no, kind)
);

create table round_completions (
  team_id      uuid references teams on delete cascade,
  round_no     smallint,
  completed_at timestamptz not null default now(),
  primary key (team_id, round_no)
);

create table tiebreaks (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid references events on delete cascade,
  question_id text references questions,
  team_ids    uuid[] not null,
  opens_at    timestamptz, closes_at timestamptz,
  status      text not null default 'pending'          -- pending | open | decided
);

create table tiebreak_responses (
  tiebreak_id  uuid references tiebreaks on delete cascade,
  team_id      uuid references teams on delete cascade,
  answer       jsonb not null,
  is_correct   boolean, distance numeric,
  submitted_at timestamptz not null default now(),
  rank         smallint,
  primary key (tiebreak_id, team_id)
);

create table audit_log (
  id bigserial primary key, event_id uuid, actor text not null,
  action text not null, detail jsonb, at timestamptz not null default now()
);

-- RLS on, no client policies: server (service role) only
alter table admins enable row level security;
alter table events enable row level security;
alter table rounds enable row level security;
alter table teams enable row level security;
alter table questions enable row level security;
alter table answer_keys enable row level security;
alter table submissions enable row level security;
alter table round_adjustments enable row level security;
alter table round_completions enable row level security;
alter table tiebreaks enable row level security;
alter table tiebreak_responses enable row level security;
alter table audit_log enable row level security;
```

### 4.2 Score views

```sql
create view team_round_scores as
select t.event_id, t.id as team_id, r.round_no,
  least(20,
    coalesce((select sum(final_points) from submissions s
              where s.team_id = t.id and s.round_no = r.round_no), 0)
  + coalesce((select sum(points) from round_adjustments a
              where a.team_id = t.id and a.round_no = r.round_no), 0)) as points,
  exists (select 1 from round_completions c
          where c.team_id = t.id and c.round_no = r.round_no) as completed
from teams t cross join generate_series(1,5) as r(round_no);

create view leaderboard as
with agg as (
  select trs.event_id, trs.team_id, t.name,
    max(points) filter (where round_no = 1) as r1,
    max(points) filter (where round_no = 2) as r2,
    max(points) filter (where round_no = 3) as r3,
    max(points) filter (where round_no = 4) as r4,
    max(points) filter (where round_no = 5) as r5,
    sum(points) as total,
    count(*) filter (where completed) as rounds_completed
  from team_round_scores trs join teams t on t.id = trs.team_id
  group by trs.event_id, trs.team_id, t.name
)
select agg.*,
  (select min(tr.rank) from tiebreak_responses tr where tr.team_id = agg.team_id) as tiebreak_rank,
  rank() over (partition by event_id
               order by total desc,
                 (select min(tr.rank) from tiebreak_responses tr where tr.team_id = agg.team_id) asc nulls last
              ) as position
from agg;
```

Each round is capped at 20 points, so manual overrides can't push a round past its maximum.

### 4.3 Seed data (`supabase/seed.sql`)

The seed file inserts all round questions and answer keys (Section 7) and 5 tie-breaker questions. Round 1 images live in a Storage bucket `round1` (public read). Their keys sit only in `answer_keys`. **File names must not reveal the answer**: use `r1-a.webp`, never `ai-classroom.webp`.

### 4.4 Realtime

- Channel `event:<CODE>`, using **Broadcast** only (no Postgres Changes, since the tables have no client read policies).
- The server sends a message after any admin action, after a submission (debounced to at most one per second per event), and after a score override.
- Message shape: `{ type: 'changed', scope: 'event' | 'round' | 'leaderboard' | 'tiebreak' }`. Clients then call `/api/play/state` or `/api/leaderboard`.
- Presence on the same channel shows the admin how many team devices are online.

---

## 5. Routes, API and folder structure

### 5.1 Pages

| Route | Who | Purpose |
| --- | --- | --- |
| `/` | Everyone | Landing page: title, tagline, "Join a game", "Try demo", "Facilitator login" |
| `/login` | Admin, captains | Google sign-in |
| `/auth/callback` | Everyone | OAuth code exchange |
| `/join/[code]` | Teams | Register (Google or name + PIN) or rejoin |
| `/play/[code]` | Teams | Game shell: lobby → round intro → play → feedback → learning card → waiting → final |
| `/screen/[code]` | Projector | Big-screen view: join QR, round timer, live leaderboard, final ceremony |
| `/admin` | Admin | Event list, create event, demo events |
| `/admin/events/[id]` | Admin | Control room |
| `/admin/events/[id]/review` | Admin | Submissions by round, overrides, quality marks |
| `/demo` | Anyone | Solo demo run with bot opponents |
| `/not-authorized` | Others | Shown when a non-admin opens an admin page |

### 5.2 API

| Method + path | Auth | Does |
| --- | --- | --- |
| `GET /api/time` | None | Server time, used for the clock offset |
| `POST /api/teams/register` | None / Google | Create team, set `aq_team` cookie, return PIN once |
| `POST /api/teams/rejoin` | None | Team name + PIN, or Google session → cookie |
| `GET /api/play/state` | Team | Event + round status, server time, current round's questions (content only), this team's answers and reveals |
| `POST /api/play/submit` | Team | `{questionId, answer}` → validate, score, store, return feedback |
| `POST /api/play/complete-round` | Team | Marks the round done and applies the R1 speed bonus |
| `POST /api/play/tiebreak` | Team | Tie-break answer |
| `GET /api/leaderboard?code=` | None | Public leaderboard rows (no answers) |
| `POST /api/admin/events` | Admin | Create event, with optional `is_demo` |
| `POST /api/admin/events/[id]/control` | Admin | `{action}`: `open_lobby`, `start_event`, `show_intro`, `start_timer`, `pause`, `resume`, `extend` (+30 s), `close_round`, `reveal`, `next_round`, `reset_round`, `finish`, `announce_winners`, `stop_event` |
| `GET /api/admin/events/[id]/submissions?round=` | Admin | All answers with rubric details |
| `PATCH /api/admin/submissions/[id]` | Admin | Override points + reason (logged) |
| `PUT /api/admin/adjustments` | Admin | Quality marks, manual bonus |
| `DELETE /api/admin/teams/[id]` | Admin | Remove a team |
| `POST /api/admin/events/[id]/tiebreak` | Admin | `detect`, `start`, `decide` |
| `POST /api/admin/events/[id]/bots` | Admin | Demo events only: add bot teams |
| `GET /api/admin/events/[id]/export?type=scores\|submissions` | Admin | CSV download |

Every admin route starts with `await requireAdminApi()`. Every team route starts with `await requireTeam()`, which verifies the `aq_team` JWT and checks the team still exists. All `POST` routes check that the `Origin` header matches `NEXT_PUBLIC_SITE_URL`.

### 5.3 Folder structure

```
ai-quest-2026/
├─ app/
│  ├─ page.tsx                      # landing
│  ├─ login/page.tsx
│  ├─ auth/callback/route.ts
│  ├─ join/[code]/page.tsx
│  ├─ play/[code]/page.tsx          # game shell (client)
│  ├─ screen/[code]/page.tsx        # projector
│  ├─ demo/page.tsx
│  ├─ admin/
│  │  ├─ page.tsx
│  │  └─ events/[id]/{page.tsx, review/page.tsx}
│  └─ api/ ... (Section 5.2)
├─ components/
│  ├─ game/ (Timer, ProgressDots, ScoreCounter, GlassCard, FeedbackToast, LearningCard, RoundIntro)
│  ├─ rounds/ (Round1HumanOrAI, Round2PromptBattle, Round3CatchTheAI, Round4Collab, Round5EthicsCourt)
│  ├─ admin/ (ControlBar, RoundStepper, TeamsTable, ReviewTable, OverrideDialog, TiebreakPanel)
│  └─ leaderboard/ (LeaderboardTable, Podium, FinalCeremony)
├─ lib/
│  ├─ supabase/{client.ts, server.ts, admin.ts}   # admin.ts imports 'server-only'
│  ├─ auth/{require-admin.ts, team-session.ts}
│  ├─ engine/{state.ts, timer.ts, broadcast.ts}
│  ├─ scoring/{round1.ts, round2-rubric.ts, round3.ts, round4.ts, round5.ts, tiebreak.ts, index.ts}
│  ├─ content/types.ts                             # question/answer types (no keys)
│  ├─ csv.ts, rate-limit.ts, sounds.ts
├─ supabase/{migrations/, seed.sql, config.toml}
├─ public/sounds/ (correct, wrong, tick, gavel, round-start, win)
├─ tests/{unit/, e2e/, load/}
├─ middleware.ts
├─ .env.example
└─ README.md                                       # env vars, setup, deploy (Section 10)
```

---

## 6. Game engine

### 6.1 State machine

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> lobby: open_lobby (QR shown)
  lobby --> running: start_event
  state running {
    [*] --> intro
    intro --> open: start_timer
    open --> open: pause / resume / extend
    open --> closed: close_round or timer hits 0
    closed --> revealed: reveal
    revealed --> intro: next_round (round + 1)
  }
  running --> paused: pause (global)
  paused --> running: resume
  running --> finished: after round 5 → finish
  finished --> finished: tiebreak, announce_winners
```

- **Admin-driven.** The admin moves every step forward, so the facilitator can talk over the intro screens.
- **No background jobs.** Vercel has no long-running process, so the round never needs a job to close it. A round whose `closes_at` has passed counts as closed for everyone: the client shows "Time's up" and the server rejects new answers. The admin's **Close** button just makes it official and records the time.
- **Pause:** sets `rounds.paused_at = now()`. **Resume:** `closes_at += now() - paused_at`, then `paused_at = null`. While paused, phones show a "Paused by facilitator" overlay and the server rejects submissions.
- **Extend:** `closes_at += 30 s`.
- **Reset round:** after a confirm dialog, deletes that round's submissions, adjustments and completions for all teams, sets the round back to `intro` and writes to `audit_log`.
- **Stop event:** sets `finished` immediately (emergency stop). The final screen shows the scores so far.

### 6.2 Submission pipeline (`POST /api/play/submit`)

1. Verify the `aq_team` cookie to get `team_id` and `event_id`, and rate-limit (20 requests per 10 s per team).
2. Parse the body with the Zod schema for that question's `kind`.
3. Load the event and round. The submission is rejected unless the round status is `open`, it isn't paused, and `now() ≤ closes_at + 2 s grace`.
4. Load the question and check `question.round_no === event.current_round`.
5. Load the key and run the pure scorer: `scorers[kind](answer, key) → { points, detail }`.
6. `insert ... on conflict (team_id, question_id) do nothing`. If nothing was inserted, return the existing result (no double scoring).
7. Return the feedback (correct or not, explanation, tip) when `reveal_mode = 'instant'`. Otherwise return "Answer locked".
8. Broadcast `leaderboard` changed (debounced).

The scorers live in `lib/scoring/*` as **pure functions with no I/O**, which makes them easy to unit-test.

### 6.3 Player screen flow per round

`Round intro` (title, theme, icon, 3 instruction bullets, duration, max points) → `Get ready` (3-2-1 countdown when the admin starts the timer) → `Play` (questions, timer ring, progress dots) → `Instant feedback` after each answer → `Round complete` (animated score counter) → `Learning takeaway` card → `Waiting for next round` (mini leaderboard) → next round.

---

## 7. Round-by-round implementation

### Round 1 – Human or AI? (4 min, 20 pts)

**Content: 8 items, 4 human and 4 AI.** The full text, answer keys and facilitator notes are in the companion file **AI-Quest-2026-Question-Bank.docx**, which is the source of truth for all question content. The organisers keep proof of where each item came from.

| # | Type | Source |
| --- | --- | --- |
| 1 | Paragraph explaining artificial intelligence | AI |
| 2 | Classroom photo | Human: taken by organisers with consent, no identifiable students |
| 3 | Research abstract | Human: a colleague's published abstract, used with permission |
| 4 | Classroom explanation | Human: Michael Faraday, *The Chemical History of a Candle* (1861), public domain |
| 5 | Department announcement email | AI |
| 6 | Classroom image | AI (image model) |
| 7 | Research abstract | AI |
| 8 | Paragraph on machine limits | Human: Ada Lovelace, Note G (1843), public domain |

**UI:** one glass card at a time. Images get pinch-zoom on mobile. Three large buttons (A Human, B AI, C Cannot determine) and a confidence selector with three chips (Not sure / Somewhat / Very). Submit unlocks once both are chosen. Progress dots run 1–8.

**Scoring** (`lib/scoring/round1.ts`):

```ts
export const scoreR1 = (a: {choice:'human'|'ai'|'cannot'}, k: {truth:'human'|'ai', alsoAccept?:string[]}) =>
  ({ points: a.choice === k.truth || k.alsoAccept?.includes(a.choice) ? 2 : 0 });

// on complete-round, all 8 answered:
export function speedBonus(correct: number, msLeft: number, durationMs: number) {
  if (correct < 5) return 0;
  const f = msLeft / durationMs;
  return f >= 0.5 ? 4 : f >= 0.25 ? 2 : 0;
}
```

Confidence is stored but doesn't affect the score. **After the round** a calibration panel shows, for example, "You were Very confident on 5 items and right on 3". This leads into the required message: *visual inspection alone cannot reliably establish authorship; detectors and human judgment both produce false positives and false negatives.*

**Takeaway:** "AI awareness begins with understanding what AI can and cannot reliably do."

### Round 2 – Prompt Engineering Battle (5 min, 20 pts)

**UI:** the challenge card ("Teaching Data Structures … Linked Lists") sits above a text area with a **500-character limit** and a live counter. A 90-second timer runs, and the text auto-submits at 0 so typed work is never lost. A draft autosaves to `localStorage` every 3 s.

**Indicative rubric scorer** (`round2-rubric.ts`): each criterion scores 0–4 from groups of signals. The matched phrases are kept so the UI can highlight them.

| Criterion | Signals (each group adds points, capped at 4) |
| --- | --- |
| Context | Subject (data structures, linked list) · audience (first-year, B.Tech, engineering students) · prior knowledge (know arrays, beginners) |
| Role | "You are" / "act as" (2) · a teaching noun such as educator, professor, instructor (+1) · a qualifier such as experienced or expert (+1) |
| Task | An action verb (design, create, plan) · an activity or lesson noun · topic named (singly/doubly linked list) · interactive or engaging element |
| Constraints | Time ("10-minute") · student level · limits (assume, avoid, no code, simple language) · counts ("three questions") |
| Output format | Format words: lesson plan, table, steps, sections, headings, bullet, structured, timeline |

Prompts under 40 characters are capped at 4/20. The spec's example prompt must score ≥ 18, and "explain linked lists" must score ≤ 4 (both are unit tests).

**Optional AI grader** (`PROMPT_GRADER=llm`): the server sends the prompt and rubric to the model at temperature 0 and asks for JSON `{context, role, task, constraints, format, rationale}`. If the call fails or takes longer than 8 s, the heuristic score is used. Both scores are stored in `auto_detail`.

**Reveal screen:**

1. The team's prompt, with matched phrases colour-coded by criterion.
2. Five criterion bars (0–4), labelled **"Indicative score – your facilitator may adjust"**.
3. **"Your prompt, improved"**: the team's prompt plus template sentences for each criterion that scored below 3, for example "+ Role: *You are an experienced Computer Science educator.*" With the AI grader on, a model rewrite is shown instead.
4. The spec's model prompt, with a "What makes it effective" list.

**Facilitator override:** the review page lists every team's prompt with five sliders (0–4), a reason field and Save. The override is logged and the leaderboard updates.

**Takeaway:** "Better prompts lead to more relevant, structured and useful AI assistance."

### Round 3 – Catch the AI! (5 min, 20 pts)

Each item is a short "AI response" made of 3 sentences, one of them wrong. Teams **tap the wrong sentence** (it highlights in red) and then **choose the reason** from 4 options. The error is not always in the same position. Full text is in the question bank.

| # | Topic | Wrong claim (faculty level) | Correct reason |
| --- | --- | --- | --- |
| 1 | Algorithms | Binary search keeps O(log n) on a sorted singly linked list | No random access: reaching the middle costs O(n) |
| 2 | References | A plausible author, journal and well-formed DOI mean a reference is verified | A well-formed reference can be fabricated or point elsewhere; check databases |
| 3 | Model evaluation | 94% accuracy on 200,000 records means equal performance for every subgroup | Aggregate figures hide subgroup bias; evaluate per group |
| 4 | How LLMs work | With retrieval on, citations are guaranteed accurate | Retrieval reduces but does not remove misquoting and misattribution |
| 5 | Assessment | Consistent rubric use makes AI marks objective, so no moderation is needed | Consistency is not validity; faculty review and accountability |
| Reserve | Statistics | p = 0.03 means a 97% chance the hypothesis is true | A p-value is not the probability that the hypothesis is true |

**Scoring:** 3 points if the selected sentence set equals the error set exactly, plus 1 point if the reason is correct, for a maximum of 4 per item. **After each answer:** the wrong sentence is struck through, the correct explanation appears, a **"VERIFY BEFORE TRUSTING"** stamp animates in (scale + rotate, 600 ms), and the verification tip shows.

**Takeaway:** "AI fluency is not just about generating answers; it is about questioning, verifying and validating them."

### Round 4 – Human vs AI vs Human + AI (6 min, 20 pts)

For each of the 3 scenarios (Teaching Innovation in Operating Systems, Research Gaps in AI-based Healthcare, Feedback for 60 Students), the screen shows **three solution cards**: A Human-only, B AI-only, C Human + AI. Each card lists what the approach produces, its time cost and one strength.

The team:

1. **Selects a card** (3 pts if it matches the key; C for all three as written in the spec).
2. **Picks a justification** from 4 options (2 pts for the relevant one). The wrong options deliberately include **"Human + AI is always the best choice"**, which makes the point that the right approach depends on the situation.
3. **Ticks risks or limitations** from a list of 5 (1 pt if at least one valid risk is ticked and no invalid one). Examples: privacy of student data, fabricated papers, generic feedback, over-reliance, unapproved tools.
4. Optionally writes a free-text justification (280 characters). The facilitator reads these on the review page and gives a **round quality mark of 0–2**.

**Reveal:** the suggested collaborative approach, with a note on when another approach would be right. For example, highly sensitive personal feedback, or an institution that bans uploading student work to unapproved tools, may call for human-only work or approved tools with anonymised data. The deciding factors appear as chips: task complexity, risk, available evidence, privacy, accountability.

**Takeaway:** "AI provides speed and scale; humans contribute context, judgment, creativity and accountability."

### Round 5 – The AI Ethics Court (5 min, 20 pts)

**UI:** a courtroom scene with a dark wood-toned glass panel, a "Case file" card with 2–3 evidence bullets, and the motion in large type. The team is "The Academic Ethics Committee". Three verdict buttons: **Accept / Reject / Accept with conditions**. After the verdict, the team picks a justification from 4 options. Then the **gavel animation** plays (an SVG gavel swings down at 300 ms with a "thud" sound and screen shake, off under reduced motion) and the committee's ruling is revealed.

| Case | Motion before the committee | Suggested verdict | Correct justification |
| --- | --- | --- | --- |
| 1 AI-written assignment, no disclosure | "Award zero marks immediately, based on the AI-detection report." | Reject | Review the policy, ask the student to explain, check their understanding, apply the stated integrity process; a detector score alone is not proof |
| 2 Unchecked AI citations | "Allow the paper to proceed to journal submission." | Accept with conditions | Verify every reference and correct fabricated citations first |
| 3 AI grading published unchecked | "Keep the published marks as final." | Reject | Human review, validation, fairness and accountability before marks are released |
| 4 Student data in a public AI tool | "Continue using this tool with the full student records." | Reject | Follow data protection policy, use approved tools and anonymised data |
| 5 AI-drafted research content | "Allow AI-assisted drafting for this paper." | Accept with conditions | Verify content, keep author accountability, follow journal and institutional disclosure rules |

**Scoring:** 2 pts for the correct verdict and 2 pts for the correct justification, for a maximum of 4 per case. **The organiser signs off the motions and verdicts before the event.** They are stored as data, so changing them needs no code.

**Closing line:** "Responsible AI is not optional. It is the foundation of trustworthy academic excellence."

---

## 8. Admin dashboard, leaderboard, tie-breakers, final screen

### 8.1 Control room (`/admin/events/[id]`)

| Panel | Contents |
| --- | --- |
| Top bar | Event name, status pill, join code, **QR code** (tap to enlarge), devices online, "Open projector screen" |
| Round stepper | Rounds 1–5 with state. Contextual buttons: Show intro → Start timer → Pause/Resume, +30 s → Close → Reveal → Next round. Also Reset round (confirm dialog). |
| Live timer | Same countdown as players, plus how many teams have answered each question |
| Teams | Name, captain email, online dot, progress (e.g. "R3: 4/5"), per-round score, remove |
| Review | Every answer by round. R2 prompts with rubric sliders. R4 free text with a 0–2 quality mark. Override any score with a reason. |
| Leaderboard | Live, same as the projector |
| End of game | Detect ties → Start tie-break → Announce winners → **Export CSV** (scores / all submissions) |
| Event controls | Start event, Pause all, **Stop event**, Create demo event, Add bots (demo only) |

Every admin action is written to `audit_log` with the admin's email.

### 8.2 Leaderboard

Columns: **Position · Team · R1 · R2 · R3 · R4 · R5 · Total · Status** (e.g. "Playing R3", "R3 ✓", "Finished"). Rows reorder with Motion `layout` animations, and totals tick up with an animated counter. Tied rows get a "TIE" badge until they are decided.

### 8.3 Tie-breakers

1. **Detect:** the server finds teams with equal totals at positions 1–3.
2. **Start:** the admin picks a question from the tie-break bank, and only the tied teams see it, with a 30 s timer.
3. **Decide:** a correct answer wins, ranked by earliest server timestamp. For numeric questions the closest answer wins. The result is written to `tiebreak_responses.rank`, and the leaderboard ordering uses it.

The bank has 6 questions (4 closest-number, 2 multiple-choice), listed in the question bank. Example: "In which year was the Dartmouth summer research project held, where the term 'artificial intelligence' was first used for a workshop?" (1956, closest wins).

### 8.4 Final screen (`/play` and `/screen`)

- **"CONGRATULATIONS!"** and **"YOU HAVE COMPLETED AI QUEST 2026"**, with confetti
- Winning team card and a top-3 podium
- Final rankings table with totals
- Round-wise performance: grouped bars per round for the top 5 teams on the projector, and the team's own 5 round scores on each phone
- **AI fluency competency highlights**: a badge for each round where the team scored ≥ 15/20:

| Round | Competency | Badge |
| --- | --- | --- |
| 1 | AI awareness | AI Spotter |
| 2 | Prompt literacy | Prompt Pro |
| 3 | Critical verification | Fact Guardian |
| 4 | Collaborative judgment | Co-Pilot |
| 5 | Responsible use | Ethics Champion |

- Closing message: **"THE FUTURE OF EDUCATION IS NOT HUMAN OR AI. IT IS HUMAN + AI."**

### 8.5 CSV export

- **Scores:** `position, team, captain_email, r1, r2, r3, r4, r5, total, rounds_completed, tiebreak_rank, registered_at`
- **Submissions:** `team, round, question, answer, auto_points, override_points, final_points, override_reason, submitted_at`
- UTF-8 with a BOM so Excel opens it correctly. Fields are quoted and escaped, and cells starting with `= + - @` get a `'` prefix to block formula injection.

---

## 9. Visual design, sound and accessibility

| Token | Value | Use |
| --- | --- | --- |
| Background | `#070B1F` → `#0B1437` radial gradient | Page |
| Glass card | `rgba(255,255,255,0.06)`, `backdrop-blur-xl`, 1 px border `rgba(255,255,255,0.12)` | All panels |
| Cyan | `#22D3EE` | Primary actions, timer |
| Electric blue | `#3B82F6` | Links, progress |
| Purple gradient | `#7C3AED` → `#C026D3` | Headings, badges, round intros |
| Success / error | `#34D399` / `#F87171` | Feedback |
| Fonts | Space Grotesk (headings), Inter (body) | Loaded through `next/font` |

- **Timer ring:** cyan, amber at 30 s, red at 10 s, with a soft tick for the last 5 s.
- **Animations:** 200–400 ms, used only on state changes. Question text never moves while someone is reading it. `prefers-reduced-motion` turns off shake, confetti and the stamp spin.
- **Sound:** correct, wrong, tick, gavel, round start and win, each under 30 KB. Browsers block audio until the first tap, so the lobby has a "Tap to enable sound" button. There's a mute toggle in the header, and the projector has its own volume.
- **Accessibility:** WCAG AA contrast, 44 px touch targets, full keyboard use on desktop, `aria-live` announcements for the timer and feedback, and choices that never rely on colour alone (icons + text).
- **Responsive:** single column on phones (360 px and up), two columns on tablets, and a large layout for the 1080p projector.

---

## 10. Environment, deployment, demo mode, testing, timeline

### 10.1 Environment variables (`.env.example`)

| Variable | Where | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Client + server | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client + server | Yes | Public anon / publishable key (auth and Realtime only) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server only** | Yes | Service-role / secret key for all DB access. Never prefix with `NEXT_PUBLIC_`. |
| `TEAM_SESSION_SECRET` | Server only | Yes | 32+ random bytes for signing team cookies (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_SITE_URL` | Client + server | Yes | e.g. `https://ai-quest-2026.vercel.app`; used for the QR code and the Origin check |
| `PROMPT_GRADER` | Server only | No | `heuristic` (default, free) or `llm` |
| `GEMINI_API_KEY` (or another LLM key) | Server only | Only if `llm` | Round 2 AI grader. Leave unset to keep everything free. |
| `SUBMIT_GRACE_MS` | Server only | No | Default `2000` |
| `CRON_SECRET` | Server only | No | Protects the daily demo cleanup cron |

The Google client ID and secret are stored **in Supabase**, not in Vercel.

### 10.2 Deployment to Vercel

1. Create the Supabase project (region Mumbai).
2. Locally: `npx supabase link --project-ref <ref>`, then `npx supabase db push` (migrations), then run `supabase/seed.sql` in the SQL editor.
3. Create the Storage bucket `round1` (public) and upload the 8 Round 1 images with neutral names.
4. Complete the Google Cloud and Supabase auth setup (Section 3).
5. Push the repo to GitHub, then **Vercel → Add New Project → Import**. Framework: Next.js.
6. Add all environment variables for Production and Preview, then deploy.
7. Add the final domain to the Google OAuth JavaScript origins and to Supabase Redirect URLs.
8. Add `vercel.json` with a daily cron calling `/api/cron/cleanup-demos` (deletes demo events older than 24 h).
9. Smoke test: sign in as dpmankame@gmail.com → create an event → join from 2 phones → play Round 1 → export CSV.

### 10.3 Demo mode

- `/demo` creates a demo event (`is_demo = true`) with **auto-advance**: when the player finishes a round, the server opens the next one and sets its timer, so no admin is needed.
- 8 bot teams answer at random intervals, with about 60% accuracy, so the leaderboard moves.
- In the admin dashboard, "Create demo event" makes a full facilitator-driven rehearsal event, and "Add bots" fills it.
- Demo events carry a "DEMO" ribbon, are left out of exports by default and are deleted after 24 h.

### 10.4 Testing plan

| Level | Tool | What is tested |
| --- | --- | --- |
| Unit | Vitest | Every scorer with table-driven cases. R2 rubric: the spec's example prompt ≥ 18, "explain linked lists" ≤ 4. Speed bonus edges. CSV escaping. |
| Integration | Vitest + local Supabase (`supabase start`) | Late submission → 409. Double submission scores once. Non-admin Google user → 403 on every admin route. Anon key can't read `answer_keys` or write `submissions`. PIN brute-force limit. Pause/resume shifts `closes_at`. Reset clears one round only. |
| End to end | Playwright | 1 admin + 10 team browser contexts (mixed phone and desktop sizes) run the **whole event**: registration via QR link → 5 rounds → override → tie-break → announce winners → CSV download. Refreshing mid-round keeps state. Going offline and back online catches up. |
| Load | k6 | 60 teams × 2 devices submitting in the same 5-second burst. Target: p95 < 500 ms, zero lost submissions. |
| Devices | Manual | Android Chrome, iOS Safari, iPad, laptop, 1080p projector |
| Rehearsal | People | Full dry run with 4–6 colleagues one day before the FDP |

### 10.5 Security checklist

- [ ] RLS enabled on every table; no `anon` or `authenticated` policies
- [ ] Service-role key used only in files that `import 'server-only'`
- [ ] Answer keys never imported in client components (enforced with an ESLint rule)
- [ ] Admin checked on the server with `getUser()`, not just the middleware
- [ ] Origin check + SameSite cookies on all POSTs
- [ ] Rate limits on register, rejoin and submit
- [ ] Every override and reset logged with the admin's email

### 10.6 Timeline

| Phase | Work | Days | Done when |
| --- | --- | --- | --- |
| 0. Setup | Repo, Tailwind theme, Supabase project, Google OAuth, Vercel preview | 1 | dpmankame@gmail.com can sign in on a preview URL |
| 1. Data + auth | Schema, RLS, admin guard, team register/rejoin, cookies | 2 | Integration auth tests pass |
| 2. Game engine | State machine, timers, submit pipeline, Realtime, play shell, projector | 3 | Two phones follow admin actions live |
| 3. Rounds | R1–R5 UI, scorers, seed content, reveals, animations | 5 | All scorer unit tests pass; each round is playable |
| 4. Admin | Control room, review/override, leaderboard, tie-break, final screen, CSV | 3 | Full event runs end to end by hand |
| 5. Polish | Sound, accessibility, responsive checks, reduced motion, demo mode | 2 | Device checklist passes |
| 6. Test + launch | Playwright, k6, production deploy, rehearsal | 3 | Rehearsal completed with no blocker |
| **Total** | | **19** | |

### 10.7 Before the event

- [ ] Organiser signs off all Round 1 items and their sources, the Round 3 errors and the Round 5 verdicts
- [ ] Consent recorded for the real classroom photo and the human-written texts
- [ ] Google OAuth app published (not in Testing mode)
- [ ] Production event created; QR code printed as a backup to the projector
- [ ] Venue Wi-Fi tested with 10+ phones; mobile data as a fallback
- [ ] Admin laptop signed in, projector tab open on `/screen/[code]`, sound tested

---

## 11. Free hosting and the accounts you need

Everything runs on free plans. Expected cost: ₹0, with no credit card needed for the default setup.

### 11.1 Free plans used

| Service | Plan | What it provides | Limits that matter for this event |
| --- | --- | --- | --- |
| **Vercel** | Hobby (free) | Hosting, HTTPS, `*.vercel.app` domain, serverless API routes | Personal, non-commercial use only; cron jobs once per day (enough for demo cleanup) |
| **Supabase** | Free | Postgres database, Google sign-in, Realtime, file storage for Round 1 images | 200 concurrent Realtime connections; 1 GB storage; 5 GB egress; up to 2 active projects; **paused after 1 week of inactivity** |
| **Google Cloud** | Free (OAuth only) | "Sign in with Google" | No billing needed for OAuth consent screen and client ID |
| **GitHub** | Free | Code repository, connects to Vercel for automatic deploys | None relevant |
| Round 2 AI grader | Not used by default | Free rule-based rubric | If switched on, Google AI Studio's free Gemini tier can be used instead of a paid API |
| Domain | Not needed | `ai-quest-2026.vercel.app` is free | A custom domain would cost money, so skip it |

### 11.2 Will the free limits hold on the day?

- **Realtime:** 200 connections is plenty. 30 teams × 2 phones + projector + admin ≈ 62 connections.
- **Pausing:** Supabase pauses a free project after a week with too little activity. **Open the Supabase dashboard or run a demo game within the week before the FDP**, and check the project shows "Active" on the morning of the event. A paused project can be restored from the dashboard, but it takes a few minutes.
- **Vercel Hobby "non-commercial" rule:** a free, internal faculty training activity at a college fits personal, non-commercial use. If the event charges fees or is run for a company, contact Vercel support or use another free host such as Netlify or Cloudflare Pages.
- **Images:** keep Round 1 images under about 300 KB each (WebP), which keeps egress tiny.

### 11.3 Websites to sign in to

| # | Website | Sign in with | What you do there |
| --- | --- | --- | --- |
| 1 | **github.com** | Your email, or Google | Create the repository and push the code |
| 2 | **supabase.com** | "Continue with GitHub" | Create the project (Mumbai region), run the SQL migrations and seed, create the `round1` storage bucket, enable the Google provider, set redirect URLs, copy the URL and keys |
| 3 | **console.cloud.google.com** | dpmankame@gmail.com (or the organiser's Google account) | Create the project, OAuth consent screen and OAuth client ID; copy the client ID and secret into Supabase |
| 4 | **vercel.com** | "Continue with GitHub" | Import the repository, add the environment variables, deploy |
| 5 | **The deployed app** (`/login`) | **dpmankame@gmail.com** via Google | Admin dashboard: create the event, run the game |
| Optional | aistudio.google.com | Google account | Only if you switch on the AI grader for Round 2: create a free Gemini API key |

Signing in to Supabase and Vercel with GitHub means you only manage two passwords: Google and GitHub. Supabase's service-role key and the `TEAM_SESSION_SECRET` go only into Vercel's environment variables, never into GitHub.