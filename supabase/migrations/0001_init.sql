-- AI Quest 2026 – initial schema
-- All tables have RLS on and NO policies for anon/authenticated.
-- Every read/write goes through Next.js route handlers using the service-role key.

create extension if not exists pgcrypto;

create type event_status as enum ('draft','lobby','running','paused','finished');
create type round_status as enum ('locked','intro','open','closed','revealed');

-- ---------------------------------------------------------------- admins
create table admins (email text primary key check (email = lower(email)));
insert into admins (email) values ('dpmankame@gmail.com');

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where email = lower(auth.jwt() ->> 'email'));
$$;

-- ---------------------------------------------------------------- events
create table events (
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  name          text not null default 'AI Quest 2026',
  status        event_status not null default 'draft',
  current_round smallint not null default 0,          -- 0 = lobby, 1..5 = rounds, 6 = final
  is_demo       boolean not null default false,
  reveal_mode   text not null default 'instant' check (reveal_mode in ('instant','end_of_round')),
  winners_announced_at timestamptz,
  created_by    uuid references auth.users,
  created_at    timestamptz not null default now()
);

create table rounds (
  event_id   uuid references events on delete cascade,
  round_no   smallint check (round_no between 1 and 5),
  status     round_status not null default 'locked',
  duration_s int not null,
  opens_at   timestamptz,
  closes_at  timestamptz,
  paused_at  timestamptz,
  primary key (event_id, round_no)
);

create table teams (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references events on delete cascade,
  name            text not null,
  pin_hash        text not null,
  captain_user_id uuid references auth.users,
  captain_email   text,
  is_bot          boolean not null default false,
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz
);
create unique index teams_event_name_uq on teams (event_id, lower(name));
create unique index teams_event_captain_uq on teams (event_id, captain_user_id) where captain_user_id is not null;

-- ---------------------------------------------------------------- content
create table questions (
  id         text primary key,
  round_no   smallint not null,                -- 0 = tie-breaker bank
  position   smallint not null,
  kind       text not null check (kind in ('human_or_ai','prompt','catch_error','collab','ethics','tiebreak')),
  content    jsonb not null,
  max_points numeric not null,
  active     boolean not null default true      -- reserve items are inactive
);

create table answer_keys (
  question_id text primary key references questions on delete cascade,
  key         jsonb not null,
  reveal      jsonb not null
);

-- ---------------------------------------------------------------- play data
create table submissions (
  id              uuid primary key default gen_random_uuid(),
  event_id        uuid not null references events on delete cascade,
  team_id         uuid not null references teams on delete cascade,
  question_id     text not null references questions,
  round_no        smallint not null,
  answer          jsonb not null,
  submitted_at    timestamptz not null default now(),
  auto_points     numeric not null default 0,
  auto_detail     jsonb,
  override_points numeric,
  override_by     text,
  override_reason text,
  final_points    numeric generated always as (coalesce(override_points, auto_points)) stored,
  unique (team_id, question_id)
);
create index on submissions (event_id, round_no);

create table round_adjustments (
  team_id  uuid references teams on delete cascade,
  round_no smallint,
  kind     text check (kind in ('speed_bonus','quality','manual')),
  points   numeric not null,
  set_by   text not null,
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
  status      text not null default 'pending' check (status in ('pending','open','decided'))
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
create index on audit_log (action, at);

-- ---------------------------------------------------------------- score views
-- security_invoker: the views obey the RLS of the tables underneath,
-- so anon/authenticated cannot read scores through PostgREST.
create view team_round_scores with (security_invoker = true) as
select t.event_id, t.id as team_id, r.round_no,
  least(20,
    coalesce((select sum(final_points) from submissions s
              where s.team_id = t.id and s.round_no = r.round_no), 0)
  + coalesce((select sum(points) from round_adjustments a
              where a.team_id = t.id and a.round_no = r.round_no), 0)) as points,
  exists (select 1 from round_completions c
          where c.team_id = t.id and c.round_no = r.round_no) as completed
from teams t cross join generate_series(1,5) as r(round_no);

create view leaderboard with (security_invoker = true) as
with agg as (
  select trs.event_id, trs.team_id, t.name, t.captain_email, t.created_at, t.is_bot,
    max(points) filter (where round_no = 1) as r1,
    max(points) filter (where round_no = 2) as r2,
    max(points) filter (where round_no = 3) as r3,
    max(points) filter (where round_no = 4) as r4,
    max(points) filter (where round_no = 5) as r5,
    sum(points) as total,
    count(*) filter (where completed) as rounds_completed
  from team_round_scores trs join teams t on t.id = trs.team_id
  group by trs.event_id, trs.team_id, t.name, t.captain_email, t.created_at, t.is_bot
), tb as (
  select tr.team_id, min(tr.rank) as tiebreak_rank from tiebreak_responses tr group by tr.team_id
)
select agg.*, tb.tiebreak_rank,
  rank() over (partition by agg.event_id
               order by agg.total desc, tb.tiebreak_rank asc nulls last) as position
from agg left join tb on tb.team_id = agg.team_id;

-- ---------------------------------------------------------------- lock down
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

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
