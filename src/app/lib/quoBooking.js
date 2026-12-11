import { runAfterResponse } from "./afterResponse.js"
import { quoContactsEnabled, syncQuoContact } from "./quo.js"
import { ensureSmsTables, logSmsResult, phoneConsentLiveEnabled, sendSms, smsMode, smsProvider } from "./sms.js"
import { BOOKING_PHONE_CONSENT_VERSION, SMS_CONSENT_VERSION } from "./smsConfig.js"
import { buildBookingConfirmation, toE164 } from "./smsRules.js"

export function scheduleQuoBooking(sql, bookingId, contact, { confirmationOptIn, clientEmailSent }) {
  if (!bookingId || !quoContactsEnabled()) return
  runAfterResponse(async () => {
    const results = await Promise.allSettled([
      syncQuoContact(contact),
      confirmationOptIn && smsProvider() === "quo" ? sendConfirmation(sql, bookingId, clientEmailSent) : null,
    ])
    const operations = ["contact sync", "booking confirmation"]
    for (const [index, result] of results.entries()) {
      if (result.status === "rejected") {
        console.error(`Quo ${operations[index]} failed for booking ${bookingId}`, result.reason?.message)
      }
    }
  })
}

async function sendConfirmation(sql, bookingId, clientEmailSent) {
  await ensureSmsTables(sql)
  const [booking] = await sql`
    SELECT first_name, phone, date, time_pref FROM bookings
    WHERE id = ${bookingId} AND COALESCE(status, 'pending') IN ('pending', 'confirmed')
  `
  const to = toE164(booking?.phone)
  if (!to) return

  const mode = smsMode()
  const sentBy = "Booking confirmation"
  const body = buildBookingConfirmation({ firstName: booking.first_name, date: booking.date, timePref: booking.time_pref, clientEmailSent })
  const [claim] = await sql`
    INSERT INTO sms_messages (booking_id, kind, to_phone, body, sent_by, mode, status, status_at)
    SELECT b.id, 'confirmation', ${to}, ${body}, ${sentBy}, ${mode}, 'sending', NOW()
    FROM bookings b
    WHERE b.id = ${bookingId} AND b.phone = ${booking.phone} AND b.date IS NOT DISTINCT FROM ${booking.date}
      AND b.time_pref IS NOT DISTINCT FROM ${booking.time_pref} AND COALESCE(b.status, 'pending') IN ('pending', 'confirmed')
      AND NOT EXISTS (SELECT 1 FROM sms_optouts WHERE phone = ${to})
      AND EXISTS (
        SELECT 1 FROM sms_consents WHERE booking_id = b.id AND phone = ${to}
          AND (method = 'booking_form' AND consent_version = ${SMS_CONSENT_VERSION}
            OR method = 'booking_phone' AND consent_version = ${BOOKING_PHONE_CONSENT_VERSION} AND ${phoneConsentLiveEnabled()})
      )
    ON CONFLICT (booking_id) WHERE kind = 'confirmation' DO NOTHING
    RETURNING id
  `
  if (!claim) return
  const result = await sendSms({ to, body })
  await logSmsResult(sql, { bookingId, kind: "confirmation", to, body, sentBy, result, claimId: claim.id })
}
