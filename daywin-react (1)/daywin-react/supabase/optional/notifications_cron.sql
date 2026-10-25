-- ============================================================================
--  DayWin notifications - Cron activation
-- ============================================================================
--  This file is NOT a migration: `supabase db push` and `supabase db reset` only
--  read supabase/migrations/, so nothing here ever runs by itself.
--
--  Why it is split out of the schema migration:
--    `send-due` and `send-digests` are Edge Functions that do not exist until the
--    notification phases are deployed. A cron job pointing at a missing function
--    fires every minute, gets a 404 and fills net._http_response and the cron
--    logs, so the schedule is created here, by hand, after the functions exist.
--
--  Run it in the Supabase SQL editor as `postgres`, or with psql.
--    Section 1 - safe right now, only needs pg_cron.
--    Section 2 - only after `supabase functions deploy send-due send-digests`
--                succeeded AND you flipped `activate_edge_jobs` to true.
--
--  Re-running is safe: cron.schedule() with an existing job name updates that job.
-- ============================================================================


-- ---------- Section 1 - nightly housekeeping (needs pg_cron only) ----------
do $do$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    raise exception 'pg_cron is not enabled. Dashboard -> Database -> Extensions -> pg_cron, then re-run this file.';
  end if;
end
$do$;

-- 03:15 UTC every night
select cron.schedule('daywin-clean', '15 3 * * *', $job$
  delete from public.reminders       where fire_at     < now() - interval '3 days';
  delete from public.pending_actions where applied_at  < now() - interval '14 days';
$job$);


-- ---------- Section 2 - the Edge Function jobs (needs pg_net + Vault) ----------
do $do$
declare
  -- Flip this to true ONLY once send-due and send-digests are deployed.
  activate_edge_jobs boolean := false;
begin
  if not activate_edge_jobs then
    raise notice 'Section 2 skipped: daywin-send-due / daywin-send-digests were NOT scheduled.';
    return;
  end if;

  if not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise exception 'pg_net is not enabled. Dashboard -> Database -> Extensions -> pg_net, then re-run this file.';
  end if;

  if (select count(*) from vault.decrypted_secrets where name in ('project_url','service_role_key')) <> 2 then
    raise exception 'Missing Vault secrets. Run: select vault.create_secret(''https://<ref>.supabase.co'', ''project_url''); and select vault.create_secret(''<service_role_key>'', ''service_role_key'');';
  end if;

  -- every minute: claim + send due task/water reminders
  perform cron.schedule('daywin-send-due', '* * * * *', $job$
    select net.http_post(
      url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-due',
      headers := jsonb_build_object('Content-Type','application/json',
                 'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
      body    := '{}'::jsonb);
  $job$);

  -- every minute: daily / weekly / monthly / streak-risk digests
  perform cron.schedule('daywin-send-digests', '* * * * *', $job$
    select net.http_post(
      url     := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-digests',
      headers := jsonb_build_object('Content-Type','application/json',
                 'Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key')),
      body    := '{}'::jsonb);
  $job$);

  raise notice 'Section 2 done: daywin-send-due and daywin-send-digests scheduled.';
end
$do$;


-- ---------- verification ----------
-- select jobid, jobname, schedule, active from cron.job order by jobname;
-- select jobname, status, return_message, start_time from cron.job_run_details order by start_time desc limit 10;
-- select status_code, content, created from net._http_response order by created desc limit 10;

-- ---------- switch everything off again ----------
-- select cron.unschedule('daywin-send-due');
-- select cron.unschedule('daywin-send-digests');
-- select cron.unschedule('daywin-clean');
