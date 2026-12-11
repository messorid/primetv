import { nashvilleDate } from "./smsRules.js"

export const REPORT_PERIODS = ["Today", "This Week", "This Month", "This Year", "All Time"]

const calendarDate = day => new Date(`${day}T12:00:00Z`)
const isoDate = day => day.toISOString().slice(0, 10)
const monthFormat = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "long", year: "numeric" })
const PROFILE_TAG = /^(?:gbp|gmb|google[ _-](?:business(?:[ _-]profile)?|maps))$/i

export function monthLabel(month) {
  return monthFormat.format(calendarDate(`${month}-01`))
}

function monthRange(month) {
  const end = calendarDate(`${month}-01`)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  return { from: `${month}-01`, to: isoDate(end) }
}

export function reportRange({ period, month, from, to, today = nashvilleDate() }) {
  if (/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) return { ...monthRange(month), label: monthLabel(month) }
  if (from || to) return { from, to, label: `${from || "Earliest"} through ${to || "Latest"}` }
  if (period === "Today") return { from: today, to: today, label: period }
  if (period === "This Week") {
    const start = calendarDate(today)
    start.setUTCDate(start.getUTCDate() - start.getUTCDay())
    return { from: isoDate(start), to: today, label: period }
  }
  if (period === "This Month") return { from: `${today.slice(0, 7)}-01`, to: today, label: period }
  if (period === "This Year") return { from: `${today.slice(0, 4)}-01-01`, to: today, label: period }
  return { from: "", to: "", label: period }
}

export function inReportRange(day, { from, to }) {
  return typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && (!from || day >= from) && (!to || day <= to)
}

export const bookingWeekday = day => calendarDate(day).getUTCDay()

export function summarizeReport({ bookings, leads, messages, calls, clicks }, range) {
  const booked = bookings.filter(booking => inReportRange(booking.booked_on, range))
  const completed = bookings.filter(booking => inReportRange(booking.completed_on, range))
  const total = {
    booked: booked.length, completed: completed.length, revenue: 0, jobProfit: 0,
    leads: 0, textIn: 0, textOut: 0, delivered: 0, failed: 0,
    confirmations: 0, reminders: 0, reviews: 0, replies: 0,
    incomingCalls: 0, answeredCalls: 0, missedCalls: 0, callClicks: 0,
  }

  for (const job of completed) {
    total.revenue += Number(job.amount_charged) || 0
    total.jobProfit += Number(job.company_profit) || 0
  }
  for (const lead of leads) if (inReportRange(lead.day, range)) total.leads += lead.count
  for (const click of clicks) if (inReportRange(click.day, range)) total.callClicks += click.count
  for (const call of calls) {
    if (!inReportRange(call.day, range)) continue
    total.incomingCalls += call.count
    if (call.status === "answered") total.answeredCalls += call.count
    if (call.status === "missed") total.missedCalls += call.count
  }
  for (const message of messages) {
    if (!inReportRange(message.day, range)) continue
    if (message.direction === "in") {
      total.textIn += message.count
      continue
    }
    total.textOut += message.count
    if (message.status === "delivered" || message.status === "read") total.delivered += message.count
    if (message.status === "failed" || message.status === "undelivered") total.failed += message.count
    if (message.kind === "confirmation") total.confirmations += message.count
    if (message.kind === "reminder") total.reminders += message.count
    if (message.kind === "review") total.reviews += message.count
    if (message.kind === "reply") total.replies += message.count
  }

  return { booked, total }
}

export function monthlyReports(data, year) {
  return Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, "0")}`
    return { month, ...summarizeReport(data, monthRange(month)).total }
  })
}

export function bookingSource(booking) {
  const source = booking.campaign?.utm_source?.trim() || ""
  const medium = booking.campaign?.utm_medium?.trim().toLowerCase() || ""
  const campaign = booking.campaign?.utm_campaign?.trim().toLowerCase() || ""
  const referral = booking.referral?.trim() || ""
  const google = /^google$/i.test(source)
  if (PROFILE_TAG.test(source) || (google && (PROFILE_TAG.test(medium) || PROFILE_TAG.test(campaign)))) return "Google Business Profile"
  if (google && /^(?:cpc|ppc|paid|paid[ _-]search)$/.test(medium)) return "Google Ads"
  if (google && medium === "organic") return "Google Organic"
  if (google || (!source && /^google$/i.test(referral))) return "Google · Channel unknown"
  return source || referral || "Not recorded"
}
