-- Widen claim window for reminders (version 20261027120000)
--
-- The 30-minute window in the original function was too narrow: a push delayed by
-- Android Doze, cron jitter, or network lag would be permanently lost.
--
-- New windows:
--   - task_due and task_lead: 90 minutes (important task reminders deserve more slack)
--   - water, nudge, streak_risk: 30 minutes (less critical, keep original window)
--
-- This migration only replaces the function; the table schema and other functions are unchanged.

create or replace function public.claim_due_reminders(p_limit int default 200)
returns setof public.reminders
language sql security definer set search_path = public as $$
  with due as (
    select r.id, r.kind from public.reminders r
    join public.notif_prefs p on p.user_id = r.user_id and p.enabled
    where r.sent_at is null
      and coalesce(r.snoozed_to, r.fire_at) <= now()
      and (
        -- task_due and task_lead: 90-minute window
        (r.kind in ('task_due', 'task_lead') and coalesce(r.snoozed_to, r.fire_at) > now() - interval '90 minutes')
        or
        -- water, nudge, streak_risk: 30-minute window
        (r.kind in ('water', 'nudge', 'streak_risk') and coalesce(r.snoozed_to, r.fire_at) > now() - interval '30 minutes')
      )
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
