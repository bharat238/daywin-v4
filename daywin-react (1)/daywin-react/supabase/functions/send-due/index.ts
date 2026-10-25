// ============================================================================
//  DayWin - Edge Function `send-due`
// ============================================================================
//  Called once a minute by pg_cron (see supabase/optional/notifications_cron.sql) with the
//  service role key as a bearer token. It claims the reminders that are due with
//  public.claim_due_reminders(200) and delivers them over Web Push (VAPID).
//
//  Authentication: the caller must present the service role key. It is compared in constant
//  time against the SUPABASE_SERVICE_ROLE_KEY that the platform injects, so neither the anon
//  key nor a signed-in user's JWT (anonymous sign-in issues a real `authenticated` JWT) can
//  trigger a send.
//
//  Delivery is retry-safe: `claim_due_reminders` stamps `sent_at` when it claims, so anything
//  that did not actually reach a device has that stamp cleared again and is claimed afresh by
//  the next run. The 30-minute window inside `claim_due_reminders` is what bounds the retries.
//
//  Secrets, all server side and never shipped to the browser:
//    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY               - injected automatically
//    VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT    - `supabase secrets set ...`
//
//  This function only reads and writes the rows the notification schema already defines
//  (public.reminders, public.push_subscriptions). It creates, alters and drops nothing, and
//  it never touches application data: the app keeps its state in localStorage (daywin.v2).
// ============================================================================

import { createClient } from '@supabase/supabase-js'
import webpush from 'web-push'

const CLAIM_LIMIT = 200
const SEND_CONCURRENCY = 10
const MESSAGE_TTL_SECONDS = 60 * 60
const DEAD_ENDPOINT_STATUSES = new Set([404, 410])
const DEFAULT_ICON = '/icons/icon-192.v3.png'

type Reminder = {
  id: string
  user_id: string
  local_date: string
  item_id: string
  kind: string
  title: string
  body: string
  cat: string | null
  icon: string | null
}

type PushSub = {
  id: string
  user_id: string
  kind: string
  endpoint: string
  p256dh: string | null
  auth: string | null
}

type Job = { reminder: Reminder; sub: PushSub }

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

function bearerToken(header: string | null): string {
  if (!header) return ''
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match ? match[1].trim() : ''
}

/** Constant-time compare, so the service role key cannot be guessed by timing. */
function safelyEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

function pushErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null && 'statusCode' in err) {
    const code = (err as { statusCode?: unknown }).statusCode
    if (typeof code === 'number') return code
  }
  return undefined
}

/** Payload the service worker reads in its `push` listener. */
function payloadFor(r: Reminder): string {
  return JSON.stringify({
    title: r.title,
    body: r.body,
    tag: `${r.kind}:${r.item_id}`,
    icon: r.icon || DEFAULT_ICON,
    data: {
      reminderId: r.id,
      kind: r.kind,
      itemId: r.item_id,
      date: r.local_date,
      cat: r.cat,
      url: './',
    },
  })
}

async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const projectUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!projectUrl || !serviceRoleKey) {
    console.error('send-due: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not available in this runtime')
    return json({ error: 'server misconfigured' }, 500)
  }

  if (!safelyEqual(bearerToken(req.headers.get('authorization')), serviceRoleKey)) {
    console.warn('send-due: rejected a request without a valid service role bearer token')
    return json({ error: 'unauthorized' }, 401)
  }

  const vapidPublicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? ''
  const vapidPrivateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? ''
  const vapidSubject = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:no-reply@daywin.app'
  if (!vapidPublicKey || !vapidPrivateKey) {
    console.error('send-due: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY missing. Run: supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com')
    return json({ error: 'vapid secrets missing' }, 500)
  }
  try {
    webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey)
  } catch (err) {
    console.error('send-due: VAPID keys rejected:', errorMessage(err))
    return json({ error: 'vapid secrets invalid' }, 500)
  }

  const sb = createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // `claim_due_reminders` stamps `sent_at` in the very same statement that claims, so a reminder
  // whose push never left the building would be lost for good. Clearing the stamp puts the row
  // back in the queue; the 30-minute window inside `claim_due_reminders` stops the retries by
  // itself, so an endpoint that is permanently broken cannot loop forever.
  const reopen = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return
    const { error } = await sb.from('reminders').update({ sent_at: null }).in('id', ids)
    if (error) console.error('send-due: could not reopen undelivered reminders for retry:', error.message)
  }

  try {
    // Claims and marks sent_at in one atomic statement (skip locked), so overlapping runs
    // cannot deliver the same reminder twice.
    const { data, error } = await sb.rpc('claim_due_reminders', { p_limit: CLAIM_LIMIT })
    if (error) {
      console.error('send-due: claim_due_reminders failed:', error.message)
      return json({ error: 'could not claim due reminders' }, 500)
    }

    const reminders = (data ?? []) as Reminder[]
    const summary = {
      claimed: reminders.length,
      delivered: 0,
      failed: 0,
      removed: 0,
      no_subscription: 0,
      unsupported: 0,
      retry: 0,
    }
    if (reminders.length === 0) return json(summary, 200)

    const userIds = [...new Set(reminders.map((r) => r.user_id))]
    const { data: subData, error: subError } = await sb
      .from('push_subscriptions')
      .select('id, user_id, kind, endpoint, p256dh, auth')
      .in('user_id', userIds)
    if (subError) {
      console.error('send-due: could not read push_subscriptions:', subError.message)
      await reopen(reminders.map((r) => r.id))
      return json({ ...summary, retry: reminders.length, error: 'could not read push_subscriptions' }, 500)
    }

    const byUser = new Map<string, PushSub[]>()
    for (const sub of (subData ?? []) as PushSub[]) {
      const list = byUser.get(sub.user_id)
      if (list) list.push(sub)
      else byUser.set(sub.user_id, [sub])
    }

    const jobs: Job[] = []
    for (const reminder of reminders) {
      const subs = byUser.get(reminder.user_id) ?? []
      if (subs.length === 0) {
        summary.no_subscription++
        continue
      }
      for (const sub of subs) {
        if (sub.kind !== 'webpush') {
          summary.unsupported++
          console.warn(`send-due: skipped subscription ${sub.id}: kind "${sub.kind}" is not implemented yet`)
          continue
        }
        if (!sub.p256dh || !sub.auth) {
          summary.unsupported++
          console.warn(`send-due: skipped subscription ${sub.id}: p256dh/auth are empty`)
          continue
        }
        jobs.push({ reminder, sub })
      }
    }

    const deliveredIds: string[] = []
    const deadIds: string[] = []
    const deliveredReminders = new Set<string>()

    for (let i = 0; i < jobs.length; i += SEND_CONCURRENCY) {
      const results = await Promise.all(
        jobs.slice(i, i + SEND_CONCURRENCY).map(async ({ reminder, sub }) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh!, auth: sub.auth! } },
              payloadFor(reminder),
              { TTL: MESSAGE_TTL_SECONDS, urgency: 'high' },
            )
            return { reminder, sub, ok: true as const }
          } catch (err) {
            return { reminder, sub, ok: false as const, status: pushErrorStatus(err), message: errorMessage(err) }
          }
        }),
      )

      for (const result of results) {
        if (result.ok) {
          deliveredIds.push(result.sub.id)
          deliveredReminders.add(result.reminder.id)
          continue
        }
        if (result.status !== undefined && DEAD_ENDPOINT_STATUSES.has(result.status)) {
          deadIds.push(result.sub.id)
          continue
        }
        summary.failed++
        console.error(
          `send-due: push to subscription ${result.sub.id} failed${result.status ? ` (HTTP ${result.status})` : ''}: ${result.message}`,
        )
      }
    }

    summary.delivered = deliveredIds.length

    if (deliveredIds.length > 0) {
      const { error: touchError } = await sb
        .from('push_subscriptions')
        .update({ last_ok_at: new Date().toISOString() })
        .in('id', deliveredIds)
      if (touchError) console.error('send-due: could not update last_ok_at:', touchError.message)
    }

    // 404/410 means the push service retired the endpoint, so forget it instead of retrying.
    if (deadIds.length > 0) {
      const { data: removed, error: deleteError } = await sb
        .from('push_subscriptions')
        .delete()
        .in('id', deadIds)
        .select('id')
      if (deleteError) {
        summary.failed += deadIds.length
        console.error('send-due: could not delete dead subscriptions:', deleteError.message)
      } else {
        summary.removed = (removed ?? []).length
        console.log(`send-due: removed ${summary.removed} expired subscription(s)`)
      }
    }

    // A reminder only counts as sent once it reached at least one device. Everything else goes
    // back into the queue so the next run can try again.
    const undelivered = reminders.filter((r) => !deliveredReminders.has(r.id)).map((r) => r.id)
    summary.retry = undelivered.length
    if (summary.retry > 0) {
      console.warn(`send-due: reopening ${summary.retry} reminder(s) that were not delivered for a retry`)
      await reopen(undelivered)
    }

    return json(summary, 200)
  } catch (err) {
    console.error('send-due: unexpected failure:', errorMessage(err))
    return json({ error: 'unexpected failure' }, 500)
  }
}

export default { fetch: handler }
