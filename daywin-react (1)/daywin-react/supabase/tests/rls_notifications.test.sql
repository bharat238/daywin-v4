-- RLS test for the DayWin notification schema.
-- Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

-- ---------- fixtures (created as the superuser, like the service role would) ----------
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-1111-1111-1111-111111111111', 'authenticated', 'authenticated', 'user-a@daywin.test', now(), now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-2222-2222-2222-222222222222', 'authenticated', 'authenticated', 'user-b@daywin.test', now(), now(), now());

insert into public.notif_prefs (user_id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');

insert into public.push_subscriptions (user_id, endpoint) values
  ('11111111-1111-1111-1111-111111111111', 'https://push.example.test/a'),
  ('22222222-2222-2222-2222-222222222222', 'https://push.example.test/b');

insert into public.reminders (user_id, local_date, item_id, kind, fire_at, title, body) values
  ('11111111-1111-1111-1111-111111111111', current_date, 'task-a', 'task_due', now(), 'A task', 'A body'),
  ('22222222-2222-2222-2222-222222222222', current_date, 'task-b', 'task_due', now(), 'B task', 'B body');

insert into public.task_done (user_id, local_date, item_id) values
  ('11111111-1111-1111-1111-111111111111', current_date, 'task-a'),
  ('22222222-2222-2222-2222-222222222222', current_date, 'task-b');

insert into public.day_stats (user_id, local_date, pct) values
  ('11111111-1111-1111-1111-111111111111', current_date, 100),
  ('22222222-2222-2222-2222-222222222222', current_date, 50);

insert into public.pending_actions (user_id, local_date, item_id, action) values
  ('11111111-1111-1111-1111-111111111111', current_date, 'task-a', 'done'),
  ('22222222-2222-2222-2222-222222222222', current_date, 'task-b', 'done');

-- ---------- act as user A ----------
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select auth.uid()),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'auth.uid() resolves to the JWT subject'
);

select results_eq('select count(*)::int from public.notif_prefs',        array[1], 'A reads only their own notif_prefs row');
select results_eq('select count(*)::int from public.push_subscriptions', array[1], 'A reads only their own push subscription');
select results_eq('select count(*)::int from public.reminders',          array[1], 'A reads only their own reminders');
select results_eq('select count(*)::int from public.task_done',          array[1], 'A reads only their own task_done rows');
select results_eq('select count(*)::int from public.day_stats',          array[1], 'A reads only their own day_stats rows');
select results_eq('select count(*)::int from public.pending_actions',    array[1], 'A reads only their own pending_actions rows');

select is_empty($$ select 1 from public.reminders where user_id = '22222222-2222-2222-2222-222222222222' $$,
  'A cannot read user B reminders');

select throws_ok($$ select 1 from public.digest_log $$,
  '42501', null, 'digest_log is server-only: clients have no grant at all');

select throws_ok(
  $$ insert into public.reminders (user_id, local_date, item_id, kind, fire_at, title, body)
     values ('22222222-2222-2222-2222-222222222222', current_date, 'x', 'task_due', now(), 'x', 'x') $$,
  '42501', null, 'A cannot insert a reminder row for user B');

select lives_ok(
  $$ insert into public.reminders (user_id, local_date, item_id, kind, fire_at, title, body)
     values ('11111111-1111-1111-1111-111111111111', current_date, 'own', 'task_due', now(), 'own', 'own') $$,
  'A can insert their own reminder row');

select is_empty($$ delete from public.task_done where user_id = '22222222-2222-2222-2222-222222222222' returning 1 $$,
  'A cannot delete user B task_done rows');

select throws_ok($$ select public.period_stats(auth.uid(), current_date, current_date) $$,
  '42501', null, 'clients cannot execute period_stats');

select throws_ok($$ select public.claim_due_reminders(1) $$,
  '42501', null, 'clients cannot execute claim_due_reminders');

select * from finish();
rollback;
