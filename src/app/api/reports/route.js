import { neon } from "@neondatabase/serverless"
import { isAdminRequest, unauthorized } from "@/lib/adminSession"
import { SMS_TZ } from "@/app/lib/smsConfig.js"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request) {
  if (!(await isAdminRequest(request))) return unauthorized()

  try {
    const sql = neon(process.env.DATABASE_URL)
    const [tables] = await sql`
      SELECT to_regclass('bookings') IS NOT NULL AS bookings,
             to_regclass('quote_leads') IS NOT NULL AS leads,
             to_regclass('sms_messages') IS NOT NULL AS messages,
             to_regclass('calls') IS NOT NULL AS calls,
             to_regclass('contact_events') IS NOT NULL AS clicks
    `
    const [bookings, leads, messages, calls, clicks] = await Promise.all([
      tables.bookings ? sql`
        SELECT (created_at AT TIME ZONE ${SMS_TZ})::date::text AS booked_on,
          CASE WHEN status = 'completed' THEN COALESCE(
            ((to_jsonb(b)->>'completed_at')::timestamptz AT TIME ZONE ${SMS_TZ})::date::text,
            NULLIF(date, ''), (created_at AT TIME ZONE ${SMS_TZ})::date::text
          ) END AS completed_on,
          status, referral, promo,
          COALESCE((SELECT jsonb_agg(jsonb_build_object('size', tv->>'size', 'wallType', tv->>'wallType'))
            FROM jsonb_array_elements(CASE WHEN jsonb_typeof(tvs) = 'array' THEN tvs ELSE '[]'::jsonb END) AS tv
          ), '[]'::jsonb) AS tvs,
          to_jsonb(b)->'campaign_attribution' AS campaign,
          to_jsonb(b)->>'booking_mode' AS booking_mode,
          COALESCE((to_jsonb(b)->>'more_tvs')::boolean, FALSE) AS more_tvs,
          COALESCE((to_jsonb(b)->>'custom_quote')::boolean, FALSE) AS custom_quote,
          to_jsonb(b)->>'custom_mode' AS custom_mode,
          to_jsonb(b)->>'custom_tv_size' AS custom_tv_size,
          to_jsonb(b)->>'custom_tv_qty' AS custom_tv_qty,
          to_jsonb(b)->>'amount_charged' AS amount_charged,
          to_jsonb(b)->>'company_profit' AS company_profit
        FROM bookings b
      ` : [],
      tables.leads ? sql`
        SELECT (created_at AT TIME ZONE ${SMS_TZ})::date::text AS day, COUNT(*)::int AS count
        FROM quote_leads WHERE created_at IS NOT NULL GROUP BY 1
      ` : [],
      tables.messages ? sql`
        SELECT (created_at AT TIME ZONE ${SMS_TZ})::date::text AS day,
          COALESCE(to_jsonb(m)->>'direction', 'out') AS direction, kind, status, COUNT(*)::int AS count
        FROM sms_messages m WHERE mode = 'live' AND created_at IS NOT NULL GROUP BY 1, 2, 3, 4
      ` : [],
      tables.calls ? sql`
        SELECT (created_at AT TIME ZONE ${SMS_TZ})::date::text AS day, status, COUNT(*)::int AS count
        FROM calls WHERE direction = 'in' AND created_at IS NOT NULL GROUP BY 1, 2
      ` : [],
      tables.clicks ? sql`
        SELECT (created_at AT TIME ZONE ${SMS_TZ})::date::text AS day, COUNT(*)::int AS count
        FROM contact_events WHERE type = 'call_button' AND created_at IS NOT NULL GROUP BY 1
      ` : [],
    ])
    return Response.json({ ok: true, bookings, leads, messages, calls, clicks })
  } catch (error) {
    console.error("reports GET error", error)
    return Response.json({ ok: false, error: "Could not load the report." }, { status: 500 })
  }
}
