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
//    CARD_HMAC_SECRET                                      - for action button tokens (optional)
//    PUBLIC_APP_URL                                        - for absolute icon/image URLs (optional)
//
//  Web Push is handled by `@negrel/webpush` (JSR), which implements RFC 8291/8292 on Web Crypto
//  and `fetch` alone, instead of the Node `web-push` package. The VAPID secrets stay in the
//  base64url raw format that `npx web-push generate-vapid-keys` prints and that the client
//  already passes to `applicationServerKey` (see src/lib/notif/push.ts).
//
//  This function only reads and writes the rows the notification schema already defines
//  (public.reminders, public.push_subscriptions). It creates, alters and drops nothing, and
//  it never touches application data: the app keeps its state in localStorage (daywin.v2).
// ============================================================================

// Explicit `npm:` / `jsr:` prefixes, never a bare specifier: Supabase Edge Functions only resolve
// prefixed remote specifiers, and a bare `web-push` fails to bundle with
// `Relative import path "web-push" not prefixed with /, ./, or ../`. Pinned here so the file
// resolves in the dashboard editor too, without depending on the import map in deno.json.
// `no-import-prefix` wants the opposite (a bare specifier backed by that import map) -- which is
// exactly the form Supabase rejects -- so it is suppressed deliberately.
// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'
// deno-lint-ignore no-import-prefix
import * as webpush from 'jsr:@negrel/webpush@0.5.0'

const CLAIM_LIMIT = 200
const SEND_CONCURRENCY = 10
const MESSAGE_TTL_SECONDS = 60 * 60
const DEAD_ENDPOINT_STATUSES = new Set([404, 410])
const DEFAULT_ICON = '/icons/icon-192.v3.png'
const CATEGORY_KEYS = new Set(['Health', 'Startup', 'Career', 'Education', 'Learning', 'Personal', 'Spiritual', 'Mental', 'Water', 'Other'])
// `npx web-push generate-vapid-keys` prints raw keys: a 65 byte uncompressed P-256 public point
// and a 32 byte private scalar.
const VAPID_PUBLIC_KEY_BYTES = 65
const VAPID_PRIVATE_KEY_BYTES = 32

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

/** Generate HMAC-SHA256 signature for action tokens. */
async function hmacSign(message: string, secret: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const signature = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  return Array.from(new Uint8Array(signature))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

/** `PushMessageError` keeps its message in `toString()`, so fall back to that when `message` is empty. */
function errorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message
  return String(err)
}

/**
 * The push service's HTTP status, when the failure came back as a response. `@negrel/webpush`
 * throws a `PushMessageError` holding the `Response`; a DNS/TLS failure throws before there is
 * any response, and counts as a plain failure rather than a dead endpoint.
 */
function pushErrorStatus(err: unknown): number | undefined {
  if (typeof err !== 'object' || err === null || !('response' in err)) return undefined
  const response = (err as { response?: unknown }).response
  if (typeof response !== 'object' || response === null || !('status' in response)) return undefined
  const status = (response as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

/** base64url -> bytes. The VAPID secrets, Web Crypto and the stored subscription keys all use it. */
function fromBase64Url(value: string): Uint8Array {
  const base64 = value.trim().replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i])
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Turn the raw base64url VAPID secrets into the CryptoKeyPair `@negrel/webpush` expects, which it
 * imports from JWK. The public key is an uncompressed P-256 point (`0x04 || X || Y`) and the
 * private key is the matching 32 byte scalar, so the JWK is those bytes re-labelled -- which is
 * also why the same secrets keep working for the client's `applicationServerKey`.
 */
async function vapidKeysFromEnv(publicKey: string, privateKey: string): Promise<CryptoKeyPair> {
  const rawPublic = fromBase64Url(publicKey)
  if (rawPublic.length !== VAPID_PUBLIC_KEY_BYTES || rawPublic[0] !== 0x04) {
    throw new Error(`VAPID_PUBLIC_KEY must be a ${VAPID_PUBLIC_KEY_BYTES} byte uncompressed P-256 point, got ${rawPublic.length} bytes`)
  }
  const rawPrivate = fromBase64Url(privateKey)
  if (rawPrivate.length !== VAPID_PRIVATE_KEY_BYTES) {
    throw new Error(`VAPID_PRIVATE_KEY must be a ${VAPID_PRIVATE_KEY_BYTES} byte P-256 scalar, got ${rawPrivate.length} bytes`)
  }
  const x = toBase64Url(rawPublic.subarray(1, 33))
  const y = toBase64Url(rawPublic.subarray(33, 65))
  return await webpush.importVapidKeys({
    publicKey: { kty: 'EC', crv: 'P-256', x, y },
    privateKey: { kty: 'EC', crv: 'P-256', x, y, d: toBase64Url(rawPrivate) },
  })
}

/**
 * Where a tap on the notification should land. A task reminder opens that task; everything else
 * just opens the app. The app reads `open` once while it starts up and expands the task on the
 * Today tab (see openFromLink() in src/App.tsx), so an already running window is sent here too
 * by the service worker.
 */
function tapUrl(r: Reminder): string {
  if (r.kind !== 'task_due' && r.kind !== 'task_lead') return './'
  return `./?open=task:${encodeURIComponent(r.item_id)}&d=${encodeURIComponent(r.local_date)}`
}

/** Clip text to max characters, adding ellipsis if truncated. */
function clip(text: string | null | undefined, max: number): string {
  const value = String(text == null ? '' : text).trim()
  if (value.length <= max) return value
  return value.slice(0, max - 1).replace(/\s+\S*$/, '').trim() + '\u2026'
}

/** Payload the service worker reads in its `push` listener. */
async function payloadFor(r: Reminder, sb: any): Promise<string> {
  const baseUrl = (Deno.env.get('PUBLIC_APP_URL') ?? 'https://daywin.vercel.app').replace(/\/+$/, '')

  // Determine the card image key based on kind and category
  let imageKey = 'Other'
  if (r.kind === 'water') {
    imageKey = 'Water'
  } else if (r.kind === 'nudge') {
    imageKey = 'Nudge'
  } else if (r.cat && CATEGORY_KEYS.has(r.cat)) {
    imageKey = r.cat
  }

  let title = r.title
  let body = r.body

  // Dynamic nudge body: calculate at send time
  if (r.kind === 'nudge') {
    try {
      const now = new Date()
      // Count task_due reminders for this local_date with no task_done
      const { data: tasks, error: tasksError } = await sb
        .from('reminders')
        .select('item_id, title, fire_at')
        .eq('user_id', r.user_id)
        .eq('local_date', r.local_date)
        .eq('kind', 'task_due')
        .gt('fire_at', now.toISOString())

      if (tasksError) {
        console.error('send-due: could not fetch tasks for nudge:', tasksError.message)
      } else if (tasks && tasks.length > 0) {
        // Get the IDs of completed tasks
        const { data: doneItems, error: doneError } = await sb
          .from('task_done')
          .select('item_id')
          .eq('user_id', r.user_id)
          .eq('local_date', r.local_date)

        const doneIds = new Set((doneItems ?? []).map((d: any) => d.item_id))
        const pending = tasks.filter((t: any) => !doneIds.has(t.item_id))

        if (pending.length === 0) {
          title = 'All done today'
          body = 'Nice work. Everything is checked off.'
        } else {
          const next = pending.sort((a: any, b: any) => new Date(a.fire_at).getTime() - new Date(b.fire_at).getTime())[0]
          const label = clip(next.title, 40)
          const time = new Date(next.fire_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
          body = `${pending.length} task${pending.length === 1 ? '' : 's'} left today. Next: ${label} at ${time}`
        }
      } else {
        // No tasks planned, skip sending
        console.log(`send-due: skipping nudge ${r.id}, no tasks planned for ${r.local_date}`)
        return '' // Signal to skip
      }
    } catch (err) {
      console.error('send-due: dynamic nudge calculation failed, falling back to static body:', errorMessage(err))
      // Fall back to stored static body
    }
  }

  const payload: Record<string, unknown> = {
    title,
    body,
    tag: `${r.kind}:${r.item_id}`,
    icon: `${baseUrl}/icons/notif-192.v1.png`,
    image: `${baseUrl}/cards/${imageKey}.v1.png`,
    data: {
      reminderId: r.id,
      kind: r.kind,
      itemId: r.item_id,
      date: r.local_date,
      cat: r.cat,
      url: tapUrl(r),
    },
  }

  // Add action buttons for task_due, task_lead, and water if CARD_HMAC_SECRET is set
  const cardHmacSecret = Deno.env.get('CARD_HMAC_SECRET')
  if (cardHmacSecret && (r.kind === 'task_due' || r.kind === 'task_lead' || r.kind === 'water')) {
    const exp = Math.floor(Date.now() / 1000) + 2 * 60 * 60 // 2 hours
    const doneSig = await hmacSign(`${r.id}.done.${exp}`, cardHmacSecret)
    const snoozeSig = await hmacSign(`${r.id}.snooze.${exp}`, cardHmacSecret)

    payload.actions = [
      { action: 'done', title: 'Done' },
      { action: 'snooze', title: 'Snooze 10 min' },
    ]
    payload.data.act = {
      url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/reminder-action`,
      exp,
      doneSig,
      snoozeSig,
    }
  } else if (!cardHmacSecret && (r.kind === 'task_due' || r.kind === 'task_lead' || r.kind === 'water')) {
    console.warn('send-due: CARD_HMAC_SECRET not set, skipping action buttons')
  }

  return JSON.stringify(payload)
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
  // One ApplicationServer per run: it holds the sender's ECDH keypair, whose public half travels
  // in every payload header so the push service can decrypt what we encrypt.
  let appServer: webpush.ApplicationServer
  try {
    appServer = await webpush.ApplicationServer.new({
      contactInformation: vapidSubject,
      vapidKeys: await vapidKeysFromEnv(vapidPublicKey, vapidPrivateKey),
    })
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

    // Reminders that had nothing to be delivered to at all (no push subscription for that user).
    // They are declared before the loop below because the loop fills them in.
    const consumedReminders = new Set<string>()

    const jobs: Job[] = []
    for (const reminder of reminders) {
      // Skip nudges with no tasks planned (payloadFor returns empty string)
      if (reminder.kind === 'nudge') {
        const payload = await payloadFor(reminder, sb)
        if (payload === '') {
          summary.claimed--
          consumedReminders.add(reminder.id)
          continue
        }
      }

      const subs = byUser.get(reminder.user_id) ?? []
      if (subs.length === 0) {
        // There is nothing to push to, so this is not a delivery failure. Reopening the row would
        // re-claim it every minute for the whole 30 minute window
        // (claimed:1 delivered:0 no_subscription:1 retry:1) and never deliver anything. The row
        // keeps its `sent_at` and counts as consumed.
        summary.no_subscription++
        consumedReminders.add(reminder.id)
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
            const subscriber = appServer.subscribe({
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh!, auth: sub.auth! },
            })
            const payload = await payloadFor(reminder, sb)
            if (payload === '') {
              // Skip nudges with no tasks planned
              return { reminder, sub, ok: true as const, skipped: true as const }
            }
            await subscriber.pushTextMessage(payload, {
              ttl: MESSAGE_TTL_SECONDS,
              urgency: webpush.Urgency.High,
            })
            return { reminder, sub, ok: true as const }
          } catch (err) {
            return { reminder, sub, ok: false as const, status: pushErrorStatus(err), message: errorMessage(err) }
          }
        }),
      )

      for (const result of results) {
        if (result.ok) {
          if ((result as any).skipped) {
            // Nudge skipped due to no tasks, count as delivered
            deliveredReminders.add(result.reminder.id)
          } else {
            deliveredIds.push(result.sub.id)
            deliveredReminders.add(result.reminder.id)
          }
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

    // A reminder only counts as sent once it reached at least one device. A reminder with nowhere
    // to go is already consumed (see above) and is left alone. Everything else goes back into the
    // queue so the next run can try again.
    const undelivered = reminders
      .filter((r) => !deliveredReminders.has(r.id) && !consumedReminders.has(r.id))
      .map((r) => r.id)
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
