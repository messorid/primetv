import { test } from "node:test"
import assert from "node:assert/strict"
import { bookingSource, monthlyReports, reportRange, summarizeReport } from "./reporting.js"
import { nashvilleDate } from "./smsRules.js"

test("report dates use Nashville's day, calendar month and inclusive range", () => {
  const today = nashvilleDate(new Date("2026-06-01T02:30:00Z"))
  assert.equal(today, "2026-05-31")
  assert.deepEqual(reportRange({ period: "This Week", today }), { from: "2026-05-31", to: "2026-05-31", label: "This Week" })
  assert.deepEqual(reportRange({ month: "2028-02" }), { from: "2028-02-01", to: "2028-02-29", label: "February 2028" })
})

test("monthly activity uses the date of each event and separates click, call, and SMS outcomes", () => {
  const data = {
    bookings: [{ booked_on: "2026-05-31", completed_on: "2026-06-01", amount_charged: "250.00", company_profit: "125.50" }],
    leads: [{ day: "2026-06-01", count: 2 }],
    messages: [
      { day: "2026-06-01", direction: "in", kind: "inbound", status: "received", count: 4 },
      { day: "2026-06-01", direction: "out", kind: "confirmation", status: "delivered", count: 1 },
      { day: "2026-06-03", direction: "out", kind: "review", status: "undelivered", count: 2 },
    ],
    calls: [{ day: "2026-06-30", status: "missed", count: 3 }],
    clicks: [{ day: "2026-06-30", count: 7 }],
  }
  const months = monthlyReports(data, "2026")
  assert.equal(months[4].booked, 1)
  assert.equal(months[4].revenue, 0)
  assert.equal(months[5].booked, 0)
  assert.equal(months[5].completed, 1)
  assert.equal(months[5].revenue, 250)
  assert.equal(months[5].jobProfit, 125.5)
  assert.equal(months[5].textIn, 4)
  assert.equal(months[5].textOut, 3)
  assert.equal(months[5].delivered, 1)
  assert.equal(months[5].failed, 2)
  assert.equal(months[5].incomingCalls, 3)
  assert.equal(months[5].callClicks, 7)
  assert.equal(summarizeReport(data, { from: "2026-06-01", to: "2026-06-01" }).total.textOut, 1)
})

test("ambiguous Google referrals stay unknown and explicit campaign tags identify the channel", () => {
  assert.equal(bookingSource({ referral: "Google" }), "Google · Channel unknown")
  assert.equal(bookingSource({ campaign: { utm_source: "google", utm_medium: "cpc" } }), "Google Ads")
  assert.equal(bookingSource({ campaign: { utm_source: "Google", utm_medium: "organic" } }), "Google Organic")
  assert.equal(bookingSource({ campaign: { utm_source: "google", utm_medium: "organic", utm_campaign: "gbp" } }), "Google Business Profile")
})
