# DayWin (React + TypeScript + Vite)

Habit, task, water, money and goal tracker. Same app as the HTML prototype, rebuilt as real React components.

## Run
    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build in dist/
    npm run preview

## Add character images (Quote card)
Drop .webp/.png/.jpg files into src/assets/characters/. They rotate by day of year, same index as the quotes. No code change needed.

## Structure
- src/lib/core.ts     state (S, ui), schedule + stats logic, localStorage (daywin.v2)
- src/lib/actions.ts  every user action (A.tab, A.tog, ...)
- src/lib/forms.ts    form submit handlers
- src/lib/nav.ts      back-button history + WhatsApp-style tab swipe
- src/views/          Today, Stats, Money, Calendar, More, Pages, Onboarding
- src/components/     ui, graphics (rings, flame, water badge), Sheet
- src/styles.css      all styling incl. dark theme

## Notes
- 25 characters ship in src/assets/characters/ (numbered, converted to WebP, about 1.3 MB total). Order = file name order.

## Notification backend setup

Task reminders, water reminders, pending nudges and the daily/weekly/monthly summaries run on
Supabase (Postgres + `pg_cron` + Edge Functions + Web Push/VAPID). The app itself still keeps every
piece of user data on the device (`localStorage` key `daywin.v2`); Supabase only stores the planned
reminder rows, the daily numbers and the push subscriptions.

Do these steps once, in this order:

1. **Create the project.** Supabase dashboard -> New project, region near India (e.g. Mumbai
   `ap-south-1`). Note the Project URL, the `anon` key and the `service_role` key. The service role
   key must never reach the repo or the Vercel client env.
2. **Enable anonymous sign-ins.** Authentication -> Providers -> Anonymous sign-ins = ON. Later turn
   on Email and Google as well, they are used to link an account so data survives "clear site data".
3. **Enable the extensions.** Database -> Extensions -> enable `pg_cron` and `pg_net`
   (`vault` is available by default).
4. **Generate VAPID keys** locally: `npx web-push generate-vapid-keys`. The public key goes into the
   client env, the private key only into the function secrets.
5. **Install and link the CLI.** `npm i -g supabase`, `supabase login`,
   `supabase link --project-ref <ref>`.
6. **Set the function secrets:**
   `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com CARD_HMAC_SECRET=<long random>`
   (`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are injected automatically.)
7. **Apply the migration:** `supabase db push`, or paste
   `supabase/migrations/20261025160000_notifications.sql` into the SQL editor. It creates the tables,
   the RLS policies, the grants and the server-only helper functions -- and deliberately schedules
   nothing.
8. **Store the cron secrets in Vault:**
   `select vault.create_secret('<service_role_key>', 'service_role_key');`
   `select vault.create_secret('https://<ref>.supabase.co', 'project_url');`
9. **Deploy the Edge Functions** (added in the later notification phases):
   `supabase functions deploy send-due send-digests card reminder-action --no-verify-jwt`.
10. **Activate the cron schedule** with `supabase/optional/notifications_cron.sql`. It is not a
    migration, so nothing runs it for you. Section 1 (nightly housekeeping) is safe any time from
    step 3 onwards. Section 2 posts to the two Edge Functions: run it only after step 9 **and** after
    flipping `activate_edge_jobs` to `true`, otherwise the jobs would fire every minute against
    functions that do not exist yet.
11. **Add the Vercel env vars** (Project -> Settings -> Environment Variables, Production *and*
    Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`
    (`VITE_CARD_BASE` is added in the card-image phase).
12. **Upload the card fonts** to a PUBLIC Storage bucket named `assets`: `Urbanist-800.ttf` (already
    in `scripts/`) and DM Sans 500/700 `.ttf`.

Check the schedule with `select jobname, schedule, active from cron.job;` and switch one off with
`select cron.unschedule('daywin-send-due');`.

### Migration versions

Migrations are ordered by timestamp, so every new file must be **greater** than `20261025160000`.
`supabase migration new <name>` generates a correctly stamped file for you.

### Local development and tests

    supabase start        # needs Docker Desktop running
    supabase db reset     # applies supabase/migrations/ then supabase/seed.sql
    supabase test db      # runs the pgTAP tests in supabase/tests/
    supabase stop

The schema migration needs no extensions, so `supabase db reset` works on a local stack before
`pg_cron` / `pg_net` are enabled. Files under `supabase/optional/` are never executed by the CLI and
have to be run by hand.

`supabase/tests/rls_notifications.test.sql` proves row level security works: a signed-in user can
only read and write rows where `user_id = auth.uid()`, `digest_log` (server-only) is invisible to
clients, and the three helper functions cannot be executed by `authenticated`.

### Client environment variables

Copy `.env.example` to `.env` (git-ignored) and fill in the values from step 11:
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`.

