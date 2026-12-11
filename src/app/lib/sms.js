// ─────────────────────────────────────────────────────────────────────────────
// SMS — the server side of every outgoing text: consent and opt-out records,
// the message log, provider selection, and delivery reports.
//
// SMS_MODE decides what "send" does:
//   (unset) / "dry-run"  nothing leaves the server; the message is logged as
//                        what WOULD have been sent. The default.
//   "test"               Twilio test credentials and Twilio's test number, to
//                        check the API path. Nothing is delivered or billed.
//   "live"               real texts through the configured provider.
// ─────────────────────────────────────────────────────────────────────────────

import { createHmac, timingSafeEqual } from "node:crypto"
import { BRAND } from "./emailLayout.js"
import { sendQuoSms } from "./quo.js"

export const smsProvider = () => process.env.SMS_PROVIDER?.trim().toLowerCase() === "quo" ? "quo" : "twilio"

export const smsMode = () => {
  const m = String(process.env.SMS_MODE || "").trim().toLowerCase()
  return m === "live" || (m === "test" && smsProvider() === "twilio") ? m : "dry-run"
}

// Twilio's test number: with test credentials it "sends" without delivering.
const TEST_FROM = "+15005550006"

export const statusCallbackUrl = () => `${process.env.SITE_URL || BRAND.site}/api/sms/status`
// The number's "A message comes in" webhook. Set exactly this URL in Twilio:
// the signature is checked against it.
export const inboundUrl = () => `${process.env.SITE_URL || BRAND.site}/api/sms/inbound`

// ── Tables ──────────────────────────────────────────────────────────────────

export async function ensureSmsTables(sql) {
  // Consent is kept per phone number, with how and when it was given and the
  // exact words agreed to. Rows are never edited; a new consent is a new row.
  await sql`
    CREATE TABLE IF NOT EXISTS sms_consents (
      id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      phone           TEXT NOT NULL,
      method          TEXT NOT NULL,
      consent_text    TEXT,
      consent_version TEXT,
      given_at        TIMESTAMPTZ NOT NULL,
      recorded_at     TIMESTAMPTZ DEFAULT NOW(),
      recorded_by     TEXT,
      booking_id      UUID,
      ip              TEXT,
      user_agent      TEXT,
      note            TEXT
    )
  `
  await sql`CREATE INDEX IF NOT EXISTS sms_consents_phone_idx ON sms_consents (phone)`
  // An opt-out (STOP) per phone. A consent given after it lifts it.
  await sql`
    CREATE TABLE IF NOT EXISTS sms_optouts (
      phone        TEXT PRIMARY KEY,
      opted_out_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      source       TEXT,
      recorded_by  TEXT,
      note         TEXT
    )
  `
  // Every text sent (or, in dry-run, that would have been sent).
  await sql`
    CREATE TABLE IF NOT EXISTS sms_messages (
      id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      booking_id    UUID,
      kind          TEXT NOT NULL,
      to_phone      TEXT NOT NULL,
      body          TEXT NOT NULL,
      sent_by       TEXT,
      mode          TEXT NOT NULL,
      twilio_sid    TEXT,
      status        TEXT,
      error_code    INT,
      error_message TEXT,
      created_at    TIMESTAMPTZ DEFAULT NOW(),
      status_at     TIMESTAMPTZ
    )
  `
  // Texts customers send us are rows too: direction 'in', from_phone is theirs,
  // read_at is when someone opened the conversation.
  await sql`
    ALTER TABLE sms_messages
      ADD COLUMN IF NOT EXISTS direction  TEXT NOT NULL DEFAULT 'out',
      ADD COLUMN IF NOT EXISTS from_phone TEXT,
      ADD COLUMN IF NOT EXISTS read_at    TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS media      JSONB,
      ADD COLUMN IF NOT EXISTS quo_message_id TEXT
  `
  await sql`CREATE INDEX IF NOT EXISTS sms_messages_booking_idx ON sms_messages (booking_id, kind)`
  await sql`CREATE INDEX IF NOT EXISTS sms_messages_sid_idx ON sms_messages (twilio_sid)`
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS sms_messages_quo_id_idx ON sms_messages (quo_message_id)`
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS sms_messages_confirmation_idx ON sms_messages (booking_id) WHERE kind = 'confirmation'`
}

// ── Consent ─────────────────────────────────────────────────────────────────

// Whether a phone may be texted, and why not if it can't.
export function consentState(consent, optout) {
  if (!consent) return { allowed: false, reason: "No SMS consent on file. The customer can opt in on the booking form or through their booking confirmation email." }
  if (optout && (smsProvider() === "quo" || ["booking_email", "booking_phone"].includes(consent.method) || new Date(optout.opted_out_at) >= new Date(consent.given_at))) {
    return { allowed: false, reason: `Opted out (STOP) on ${new Date(optout.opted_out_at).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/Chicago" })}.` }
  }
  return { allowed: true, reason: null }
}

export function smsConsentBlocker(status, kind) {
  if (!status.allowed) return status.reason
  if (kind !== "reminder" && ["booking_email", "booking_phone"].includes(status.consent?.method)) {
    return "This customer opted in to appointment reminders only."
  }
  return null
}

// The latest consent and any opt-out for each phone in the list.
export async function smsStatusFor(sql, phones) {
  const list = [...new Set(phones.filter(Boolean))]
  const out = new Map()
  if (!list.length) return out
  const consents = await sql`
    SELECT DISTINCT ON (phone) phone, method, given_at, recorded_by, note, consent_version
    FROM sms_consents WHERE phone = ANY(${list}) AND method <> 'booking_phone'
    ORDER BY phone, given_at DESC
  `
  const optouts = await sql`SELECT phone, opted_out_at, source FROM sms_optouts WHERE phone = ANY(${list})`
  const c = new Map(consents.map(r => [r.phone, r]))
  const o = new Map(optouts.map(r => [r.phone, r]))
  for (const p of list) {
    const consent = c.get(p) || null, optout = o.get(p) || null
    out.set(p, { consent, optout, ...consentState(consent, optout) })
  }
  return out
}

export function bookingReminderConsent(status, booking, consent, phoneLiveEnabled) {
  if (booking.choice === "declined") {
    return { ...status, consent: null, allowed: false, reason: "The customer declined texts for this appointment." }
  }
  if (!consent || consent.phone !== booking.phone) return status
  const verbal = { ...status, consent, ...consentState(consent, status.optout) }
  if (!verbal.allowed) return verbal
  if (phoneLiveEnabled) return verbal
  if (status.allowed) return status
  const provider = smsProvider() === "quo" ? "Quo" : "Twilio"
  return { ...verbal, allowed: false, reason: `Phone consent is recorded. Live sending needs the ${provider} campaign to include phone opt-ins.` }
}

export function phoneConsentLiveEnabled() {
  return smsMode() !== "live" || (smsProvider() === "quo"
    ? process.env.QUO_PHONE_CONSENT_LIVE === "true"
    : process.env.SMS_PHONE_CONSENT_LIVE === "true")
}

// Permission from a booking call applies to that appointment and phone only.
export async function smsReminderStatuses(sql, bookings) {
  const byPhone = await smsStatusFor(sql, bookings.map(booking => booking.phone))
  const phoneBookings = bookings.filter(booking => booking.choice === "phone" && booking.phone)
  const rows = phoneBookings.length ? await sql`
    SELECT DISTINCT ON (booking_id) booking_id, phone, method, given_at, recorded_by
    FROM sms_consents
    WHERE booking_id = ANY(${phoneBookings.map(booking => booking.id)}::uuid[]) AND method = 'booking_phone'
    ORDER BY booking_id, given_at DESC
  ` : []
  const byBooking = new Map(rows.map(row => [row.booking_id, row]))
  const phoneLiveEnabled = phoneConsentLiveEnabled()
  return new Map(bookings.filter(booking => booking.phone).map(booking => [
    booking.id,
    bookingReminderConsent(byPhone.get(booking.phone), booking, byBooking.get(booking.id), phoneLiveEnabled),
  ]))
}

export function recordConsent(sql, { phone, method, consentText, consentVersion, givenAt, recordedBy, bookingId, ip, userAgent, note }) {
  return sql`
    INSERT INTO sms_consents (phone, method, consent_text, consent_version, given_at, recorded_by, booking_id, ip, user_agent, note)
    VALUES (${phone}, ${method}, ${consentText || null}, ${consentVersion || null}, ${givenAt || new Date().toISOString()},
            ${recordedBy || null}, ${bookingId || null}, ${ip || null}, ${userAgent || null}, ${note || null})
  `
}

export async function recordOptout(sql, { phone, source, recordedBy, note }) {
  await sql`
    INSERT INTO sms_optouts (phone, opted_out_at, source, recorded_by, note)
    VALUES (${phone}, NOW(), ${source || null}, ${recordedBy || null}, ${note || null})
    ON CONFLICT (phone) DO UPDATE SET opted_out_at = NOW(), source = EXCLUDED.source,
      recorded_by = EXCLUDED.recorded_by, note = EXCLUDED.note
  `
}

// START after a STOP: the customer agreed on the booking form before, so that
// consent applies again. Without an earlier consent it changes nothing.
export async function liftOptout(sql, phone) {
  const [c] = await sql`SELECT 1 FROM sms_consents WHERE phone = ${phone} LIMIT 1`
  if (!c) return false
  await sql`DELETE FROM sms_optouts WHERE phone = ${phone}`
  return true
}

// Whether this number got a real text with the STOP ending in the last
// `days` days, so a reply can go without it.
export async function recentOptOutNotice(sql, phone, days = 30) {
  const provider = smsProvider()
  const [r] = await sql`
    SELECT 1 FROM sms_messages
    WHERE direction <> 'in' AND to_phone = ${phone} AND mode = 'live'
      AND status NOT IN ('failed', 'undelivered') AND body LIKE ${"%Reply STOP to opt out."}
      AND NOT (status IN ('sending', 'unknown') AND twilio_sid IS NULL AND quo_message_id IS NULL)
      AND (${provider} = 'quo' AND quo_message_id IS NOT NULL OR ${provider} = 'twilio' AND twilio_sid IS NOT NULL)
      AND created_at > NOW() - make_interval(days => ${days})
    LIMIT 1
  `
  return !!r
}

// ── Sending ─────────────────────────────────────────────────────────────────

// Twilio error 21610: the number replied STOP to our Messaging Service.
export const UNSUBSCRIBED = 21610

// Returns a provider outcome for the CRM message log.
export async function sendSms({ to, body }) {
  const mode = smsMode()
  const provider = smsProvider()
  if (mode === "dry-run") return { mode, sid: null, status: "dry-run", errorCode: null, errorMessage: null }
  if (provider === "quo") return { mode, provider, ...await sendQuoSms({ to, body }) }

  const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN
  const service = process.env.TWILIO_MESSAGING_SERVICE_SID
  if (!sid || !token || (mode === "live" && !service)) {
    return { mode, sid: null, status: "failed", errorCode: null, errorMessage: "Twilio is not configured on the server" }
  }
  const form = new URLSearchParams({ To: to, Body: body })
  if (mode === "live") {
    form.set("MessagingServiceSid", service)
    form.set("StatusCallback", statusCallbackUrl())
  } else {
    form.set("From", TEST_FROM) // test credentials can't use a Messaging Service
  }
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return { mode, sid: null, status: "failed", errorCode: data.code ?? null, errorMessage: data.message || `HTTP ${res.status}` }
    return { mode, sid: data.sid, status: data.status || "queued", errorCode: data.error_code ?? null, errorMessage: data.error_message ?? null }
  } catch (err) {
    return { mode, sid: null, status: "failed", errorCode: null, errorMessage: `Could not reach Twilio: ${err.message}` }
  }
}

export async function logSmsResult(sql, { bookingId, kind, to, body, sentBy, result, claimId }) {
  const twilioSid = result.provider === "quo" ? null : result.sid
  const quoId = result.provider === "quo" ? result.sid : null
  if (claimId) {
    const [row] = await sql`
      UPDATE sms_messages SET twilio_sid = ${twilioSid}, quo_message_id = ${quoId}, status = ${result.status},
        error_code = ${result.errorCode}, error_message = ${result.errorMessage}, status_at = NOW()
      WHERE id = ${claimId}
      RETURNING created_at, sent_by, mode, status, error_code, error_message, body
    `
    return row
  }
  const [row] = await sql`
    INSERT INTO sms_messages (booking_id, kind, to_phone, body, sent_by, mode, twilio_sid, quo_message_id, status, error_code, error_message, status_at)
    VALUES (${bookingId}, ${kind}, ${to}, ${body}, ${sentBy}, ${result.mode}, ${twilioSid}, ${quoId}, ${result.status},
            ${result.errorCode}, ${result.errorMessage}, NOW())
    RETURNING created_at, sent_by, mode, status, error_code, error_message, body
  `
  return row
}

// ── Delivery reports ────────────────────────────────────────────────────────

// Twilio signs each callback: HMAC-SHA1, keyed with the auth token, over the
// full URL followed by every POST parameter (sorted by name) as name+value,
// base64-encoded in the X-Twilio-Signature header.
export function twilioSignature(authToken, url, params) {
  const data = url + Object.keys(params).sort().map(k => k + params[k]).join("")
  return createHmac("sha1", authToken).update(Buffer.from(data, "utf-8")).digest("base64")
}

export function validTwilioSignature(authToken, signature, url, params) {
  if (!authToken || !signature) return false
  const expected = Buffer.from(twilioSignature(authToken, url, params))
  const given = Buffer.from(String(signature))
  return expected.length === given.length && timingSafeEqual(expected, given)
}

// Statuses can arrive out of order; a later one never overwrites a final one.
const RANK = { "dry-run": 0, accepted: 1, queued: 1, sending: 2, sent: 3, delivered: 4, undelivered: 4, failed: 4, read: 5 }
export const statusRank = s => RANK[s] ?? 0
