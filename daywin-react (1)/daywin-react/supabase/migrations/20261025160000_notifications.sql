-- DayWin notifications schema  (version 20261025160000)
--
-- Scope: schema, row level security, client grants and the server-only helper functions.
-- It deliberately contains NO cron.schedule() and NO create extension:
--   * `send-due` / `send-digests` are Edge Functions that do not exist yet, and a cron job
--     calling a missing function fires every minute and only produces 404 noise;
--   * pg_cron / pg_net are enabled from the dashboard.
-- Both belong to supabase/optional/notifications_cron.sql, which is never applied by
-- `supabase db push` / `supabase db reset`.
--
-- New migrations must use a version greater than 20261025160000.

-- ---------- preferences ----------
create table public.notif_prefs (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  tz             text not null default 'Asia/Kolkata',
  enabled        boolean not null default true,
  task_due       boolean not null default true,
  lead_minutes   int     not null default 0,          -- 0 = off, else extra "starts in N min"
  water          boolean not null default true,
  pending_nudge  boolean not null default true,
  nudge_times    text[]  not null default '{13:00,18:00}',
  daily          boolean not null default true,
  daily_time     text    not null default '21:30',
  weekly         boolean not null default true,
  weekly_dow     int     not null default 0,          -- 0 = Sunday
  weekly_time    text    not null default '20:00',
  monthly        boolean not null default true,
  monthly_time   text    not null default '20:00',    -- sent on the last day of the month
  streak_risk    boolean not null default true,
  streak_time    text    not null default '20:30',
  celebrate      boolean not null default true,
  quiet_start    text    not null default '22:30',    -- no task/water/nudge reminders in quiet hours
  quiet_end      text    not null default '04:30',
  updated_at     timestamptz not null default now()
);

-- ---------- push subscriptions (web push or fcm) ----------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'webpush' check (kind in ('webpush','fcm')),
  endpoint   text not null,              -- webpush endpoint, or fcm token
  p256dh     text,
  auth       text,
  user_agent text,
  created_at timestamptz not null default now(),
  last_ok_at timestamptz,
  unique (user_id, endpoint)
);

-- ---------- planned reminders ----------
create table public.reminders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  local_date  date not null,
  item_id     text not null,             -- task id, water id, or a synthetic id like 'nudge-13:00'
  kind        text not null check (kind in ('task_due','task_lead','water','nudge','streak_risk')),
  fire_at     timestamptz not null,
  title       text not null,
  body        text not null,
  cat         text,                      -- Health, Startup, ... (card colour)
  icon        text,
  sent_at     timestamptz,
  snoozed_to  timestamptz,
  created_at  timestamptz not null default now(),
  unique (user_id, local_date, item_id, kind)
);
create index reminders_due_idx on public.reminders (fire_at) where sent_at is null;

-- ---------- completion (cancels reminders) ----------
create table public.task_done (
  user_id    uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  item_id    text not null,
  done_at    timestamptz not null default now(),
  primary key (user_id, local_date, item_id)
);

-- ---------- daily numbers for digests ----------
create table public.day_stats (
  user_id      uuid not null references auth.users(id) on delete cascade,
  local_date   date not null,
  tasks_total  int  not null default 0,
  tasks_done   int  not null default 0,
  water_total  int  not null default 0,
  water_done   int  not null default 0,
  pct          int  not null default 0,
  by_cat       jsonb not null default '{}'::jsonb,   -- {"Health":{"n":4,"d":3}, ...}
  streak       int  not null default 0,
  perfect      boolean not null default false,
  focus_min    int  not null default 0,
  updated_at   timestamptz not null default now(),
  primary key (user_id, local_date)
);

-- ---------- digest bookkeeping ----------
create table public.digest_log (
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('daily','weekly','monthly','celebrate','streak_risk')),
  period_key text not null,               -- '2026-11-01' | '2026-W44' | '2026-11'
  sent_at    timestamptz not null default now(),
  primary key (user_id, kind, period_key)
);

-- ---------- actions tapped on a notification, applied by the app on next open ----------
create table public.pending_actions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  item_id    text not null,
  action     text not null check (action in ('done')),
  created_at timestamptz not null default now(),
  applied_at timestamptz
);

-- ---------- RLS ----------
alter table public.notif_prefs        enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminders          enable row level security;
alter table public.task_done          enable row level security;
alter table public.day_stats          enable row level security;
alter table public.digest_log         enable row level security;
alter table public.pending_actions    enable row level security;

do $$
declare t text;
begin
  foreach t in array array['notif_prefs','push_subscriptions','reminders','task_done','day_stats','pending_actions'] loop
    execute format('create policy "%1$s_owner" on public.%1$s for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;
-- digest_log: no client policy on purpose (server only).

-- ---------- explicit grants ----------
-- New Supabase projects no longer auto-expose entities created in `public`
-- (config.toml: auto_expose_new_tables is gone). Nothing is reachable until it is granted,
-- so grant exactly what each role needs. RLS still restricts every row to its owner.
--
-- The PWA: anonymous sign-in issues a real user with the `authenticated` role.
grant select, insert, update, delete on public.notif_prefs        to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update, delete on public.reminders          to authenticated;
grant select, insert, update, delete on public.task_done          to authenticated;
grant select, insert, update, delete on public.day_stats          to authenticated;
grant select, insert, update, delete on public.pending_actions    to authenticated;
-- `digest_log` gets no grant for `authenticated` and no policy: it is server-only.

-- The Edge Functions call with the service_role key (RLS-exempt, but still needs table rights).
grant select, insert, update, delete on public.notif_prefs        to service_role;
grant select, insert, update, delete on public.push_subscriptions to service_role;
grant select, insert, update, delete on public.reminders          to service_role;
grant select, insert, update, delete on public.task_done          to service_role;
grant select, insert, update, delete on public.day_stats          to service_role;
grant select, insert, update, delete on public.digest_log         to service_role;
grant select, insert, update, delete on public.pending_actions    to service_role;

-- ---------- claim due reminders atomically ----------
create or replace function public.claim_due_reminders(p_limit int default 200)
returns setof public.reminders
language sql security definer set search_path = public as $$
  with due as (
    select r.id from public.reminders r
    join public.notif_prefs p on p.user_id = r.user_id and p.enabled
    where r.sent_at is null
      and coalesce(r.snoozed_to, r.fire_at) <= now()
      and coalesce(r.snoozed_to, r.fire_at) > now() - interval '30 minutes'   -- never send stale reminders
      and not exists (select 1 from public.task_done d
                      where d.user_id = r.user_id and d.local_date = r.local_date and d.item_id = r.item_id)
    order by r.fire_at
    limit p_limit
    for update of r skip locked
  )
  update public.reminders r set sent_at = now()
  from due where r.id = due.id
  returning r.*;
$$;
revoke all on function public.claim_due_reminders(int) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(int) to service_role;

-- ---------- which digests are due right now (per user local time) ----------
create or replace function public.due_digests()
returns table (user_id uuid, kind text, period_key text, local_date date)
language sql security definer set search_path = public as $$
  with u as (
    select p.*, (now() at time zone p.tz) as lnow from public.notif_prefs p where p.enabled
  ), t as (
    select u.*, to_char(lnow, 'HH24:MI') as hm, lnow::date as ld, extract(dow from lnow)::int as dow,
           (lnow::date = (date_trunc('month', lnow) + interval '1 month - 1 day')::date) as last_day from u
  )
  select user_id, 'daily', to_char(ld,'YYYY-MM-DD'), ld from t where daily and hm = daily_time
  union all
  select user_id, 'weekly', to_char(ld,'IYYY-"W"IW'), ld from t where weekly and dow = weekly_dow and hm = weekly_time
  union all
  select user_id, 'monthly', to_char(ld,'YYYY-MM'), ld from t where monthly and last_day and hm = monthly_time
  union all
  select user_id, 'streak_risk', to_char(ld,'YYYY-MM-DD'), ld from t where streak_risk and hm = streak_time;
$$;
revoke all on function public.due_digests() from public, anon, authenticated;
grant execute on function public.due_digests() to service_role;

-- ---------- aggregates for digest copy ----------
create or replace function public.period_stats(p_user uuid, p_from date, p_to date)
returns table (days int, avg_pct numeric, perfect int, tasks_done int, tasks_total int,
               water_done int, water_total int, best_date date, best_pct int, worst_date date, worst_pct int, max_streak int)
language sql security definer set search_path = public as $$
  select count(*)::int,
         coalesce(round(avg(pct),0),0),
         count(*) filter (where perfect)::int,
         coalesce(sum(tasks_done),0)::int, coalesce(sum(tasks_total),0)::int,
         coalesce(sum(water_done),0)::int, coalesce(sum(water_total),0)::int,
         (array_agg(local_date order by pct desc, local_date))[1], coalesce(max(pct),0),
         (array_agg(local_date order by pct asc,  local_date))[1], coalesce(min(pct),0),
         coalesce(max(streak),0)
  from public.day_stats where user_id = p_user and local_date between p_from and p_to;
$$;
revoke all on function public.period_stats(uuid, date, date) from public, anon, authenticated;
grant execute on function public.period_stats(uuid, date, date) to service_role;

-- Cron is NOT scheduled here. See supabase/optional/notifications_cron.sql.
