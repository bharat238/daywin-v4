// ============================================================================
//  DayWin - Edge Function `reminder-action`
// ============================================================================
//  Handles Done and Snooze actions from notification buttons.
//  The service worker calls this with a signed token; this function verifies
//  the token with CARD_HMAC_SECRET and applies the action.
//
//  Authentication: verify_jwt = false (see supabase/config.toml). The action
//  is authorized by an HMAC-SHA256 token signed by send-due using CARD_HMAC_SECRET.
//
//  Secrets:
//    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY - injected automatically
//    CARD_HMAC_SECRET - long random string, set via supabase secrets set
//    ALLOWED_ORIGIN - CORS origin, default https://daywin.vercel.app
//
//  Body: { reminderId: string, action: 'done' | 'snooze', exp: number, sig: string }
// ============================================================================

// deno-lint-ignore no-import-prefix
import { createClient } from 'npm:@supabase/supabase-js@2'

const TOKEN_EXPIRY_SECONDS = 2 * 60 * 60 // 2 hours

type ActionRequest = {
  reminderId: string
  action: 'done' | 'snooze'
  exp: number
  sig: string
}

const json = (body: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json',
      'Access-Control-Allow-Origin': origin,
      'Vary': 'Origin',
    },
  })

function corsHeaders(origin: string): Headers {
  const headers = new Headers()
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  headers.set('Vary', 'Origin')
  return headers
}

/** Constant-time HMAC-SHA256 compare. */
async function hmacVerify(message: string, signature: string, secret: string): Promise<boolean> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  )
  const expected = await globalThis.crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message))
  const expectedSig = Array.from(new Uint8Array(expected))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
  // Constant-time compare
  if (signature.length !== expectedSig.length) return false
  let diff = 0
  for (let i = 0; i < signature.length; i++) diff |= signature.charCodeAt(i) ^ expectedSig.charCodeAt(i)
  return diff === 0
}

async function handler(req: Request): Promise<Response> {
  const origin = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://daywin.vercel.app'

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders(origin) })
  }

  if (req.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405, origin)
  }

  const projectUrl = Deno.env.get('SUPABASE_URL') ?? ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  if (!projectUrl || !serviceRoleKey) {
    console.error('reminder-action: SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing')
    return json({ error: 'server misconfigured' }, 500, origin)
  }

  const cardHmacSecret = Deno.env.get('CARD_HMAC_SECRET')
  if (!cardHmacSecret) {
    console.error('reminder-action: CARD_HMAC_SECRET missing')
    return json({ error: 'secret missing' }, 500, origin)
  }

  let body: ActionRequest
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid json' }, 400, origin)
  }

  const { reminderId, action, exp, sig } = body
  if (!reminderId || !action || !exp || !sig) {
    return json({ error: 'missing fields' }, 400, origin)
  }

  if (action !== 'done' && action !== 'snooze') {
    return json({ error: 'invalid action' }, 400, origin)
  }

  // Check expiry
  const now = Math.floor(Date.now() / 1000)
  if (exp < now) {
    console.warn('reminder-action: token expired')
    return json({ error: 'token expired' }, 401, origin)
  }

  // Verify signature: HMAC-SHA256 of "reminderId.action.exp"
  const message = `${reminderId}.${action}.${exp}`
  const valid = await hmacVerify(message, sig, cardHmacSecret)
  if (!valid) {
    console.warn('reminder-action: invalid signature')
    return json({ error: 'invalid signature' }, 401, origin)
  }

  const sb = createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  // Look up the reminder
  const { data: reminder, error: lookupError } = await sb
    .from('reminders')
    .select('id, user_id, local_date, item_id, kind')
    .eq('id', reminderId)
    .single()

  if (lookupError || !reminder) {
    console.error('reminder-action: reminder not found', reminderId)
    return json({ error: 'reminder not found' }, 404, origin)
  }

  try {
    if (action === 'done') {
      // Insert into task_done
      const { error: doneError } = await sb.from('task_done').insert({
        user_id: reminder.user_id,
        local_date: reminder.local_date,
        item_id: reminder.item_id,
      })
      if (doneError) {
        console.error('reminder-action: failed to insert task_done', doneError.message)
        return json({ error: 'failed to mark done' }, 500, origin)
      }

      // Insert into pending_actions so the app applies it on next open
      const { error: pendingError } = await sb.from('pending_actions').insert({
        user_id: reminder.user_id,
        action: 'done',
        local_date: reminder.local_date,
        item_id: reminder.item_id,
      })
      if (pendingError) {
        console.error('reminder-action: failed to insert pending_actions', pendingError.message)
        // Not critical: task_done is already written
      }
    } else if (action === 'snooze') {
      // Set snoozed_to and clear sent_at
      const snoozeUntil = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const { error: snoozeError } = await sb
        .from('reminders')
        .update({ snoozed_to: snoozeUntil, sent_at: null })
        .eq('id', reminderId)
      if (snoozeError) {
        console.error('reminder-action: failed to snooze', snoozeError.message)
        return json({ error: 'failed to snooze' }, 500, origin)
      }
    }

    return json({ ok: true }, 200, origin)
  } catch (err) {
    console.error('reminder-action: unexpected error', err)
    return json({ error: 'unexpected error' }, 500, origin)
  }
}

export default { fetch: handler }
