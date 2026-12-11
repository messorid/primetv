import { neon } from "@neondatabase/serverless"
import { QUO_API_VERSION, quoNumberId, validQuoSignature } from "@/app/lib/quo.js"
import { ensureSmsTables, recordOptout, UNSUBSCRIBED } from "@/app/lib/sms.js"
import { inboundKeyword, toE164 } from "@/app/lib/smsRules.js"

export const runtime = "nodejs"

const deliveryStatuses = {
  "message.delivered": "delivered",
  "message.failed": "failed",
  "message.undelivered": "undelivered",
}
const ack = () => new Response(null, { status: 204 })

export async function POST(request) {
  const raw = Buffer.from(await request.arrayBuffer())
  if (!validQuoSignature(raw, request.headers)) return new Response("Forbidden", { status: 403 })
  let event
  try { event = JSON.parse(raw.toString("utf8")) } catch { return new Response("Invalid JSON", { status: 400 }) }

  const { resource, context } = event?.data || {}
  if (event?.apiVersion !== QUO_API_VERSION || context?.phoneNumberId !== quoNumberId() || !resource?.id) return ack()
  const inbound = event.type === "message.received"
  const status = Object.hasOwn(deliveryStatuses, event.type) ? deliveryStatuses[event.type] : null
  if (!inbound && !status) return ack()

  try {
    const sql = neon(process.env.DATABASE_URL)
    await ensureSmsTables(sql)
    if (inbound) {
      await recordIncoming(sql, resource, context)
    } else {
      const row = await updateDelivery(sql, resource, status)
      const eventAge = Date.now() - Date.parse(event.createdAt)
      // Quo may report delivery before the send request has logged its ID.
      if (!row && eventAge >= 0 && eventAge < 60_000) return new Response(null, { status: 503 })
    }
    return ack()
  } catch (err) {
    console.error("Quo SMS webhook failed", err.message)
    return new Response("Error", { status: 500 })
  }
}

async function recordIncoming(sql, message, context) {
  const from = toE164(context.senderIdentifier)
  if (!from) return
  const to = toE164(context.recipientIdentifiers?.[0]) || context.phoneNumberId
  const body = String(message.text || "")
  const media = Array.isArray(message.media) ? message.media.filter(item => typeof item?.url === "string") : []
  const receivedAt = Number.isFinite(Date.parse(message.createdAt)) ? message.createdAt : new Date().toISOString()
  const keyword = inboundKeyword(body)

  await sql`
    WITH received AS (
      INSERT INTO sms_messages (booking_id, kind, direction, to_phone, from_phone, body, mode,
        quo_message_id, status, media, status_at, created_at)
      VALUES ((SELECT id FROM bookings WHERE right(regexp_replace(COALESCE(phone, ''), '[^0-9]', '', 'g'), 10) = ${from.slice(-10)}
               ORDER BY created_at DESC LIMIT 1),
        'inbound', 'in', ${to}, ${from}, ${body}, 'live', ${message.id}, 'received',
        ${media.length ? JSON.stringify(media) : null}, NOW(), ${receivedAt})
      ON CONFLICT (quo_message_id) DO NOTHING RETURNING from_phone, created_at
    ), stopped AS (
      INSERT INTO sms_optouts (phone, opted_out_at, source, note)
      SELECT from_phone, created_at, 'quo_stop', ${body.slice(0, 100)} FROM received WHERE ${keyword}::text = 'stop'
      ON CONFLICT (phone) DO UPDATE SET opted_out_at = EXCLUDED.opted_out_at,
        source = EXCLUDED.source, note = EXCLUDED.note, recorded_by = NULL
      WHERE sms_optouts.opted_out_at <= EXCLUDED.opted_out_at
    )
    DELETE FROM sms_optouts optout USING received
    WHERE ${keyword}::text = 'start' AND optout.phone = received.from_phone AND optout.opted_out_at <= received.created_at
      AND EXISTS (SELECT 1 FROM sms_consents WHERE phone = received.from_phone)
  `
}

async function updateDelivery(sql, message, status) {
  const code = /^\d{1,9}$/.test(String(message.errorCode || "")) ? Number(message.errorCode) : null
  const error = status === "delivered" ? null : `Quo reported the message as ${status}${code ? ` (${code})` : ""}.`
  const [row] = await sql`
    UPDATE sms_messages
    SET status = ${status}, error_code = ${code}, error_message = ${error}, status_at = NOW()
    WHERE quo_message_id = ${message.id} AND direction = 'out' AND (status <> 'delivered' OR ${status} = 'delivered')
    RETURNING to_phone
  `
  if (row && code === UNSUBSCRIBED) await recordOptout(sql, { phone: row.to_phone, source: "quo_21610" })
  return row
}
