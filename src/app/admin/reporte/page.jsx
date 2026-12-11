"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { REPORT_PERIODS, bookingSource, bookingWeekday, monthLabel, monthlyReports, reportRange, summarizeReport } from "@/app/lib/reporting.js"
import { nashvilleDate } from "@/app/lib/smsRules.js"

const EMPTY = { bookings: [], leads: [], messages: [], calls: [], clicks: [] }
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const STATUS = { pending: "Pending", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled" }
const NUMBER = new Intl.NumberFormat("en-US")
const DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const INPUT = "mt-1 block w-full min-h-10 rounded-lg border border-gray-300 bg-white px-2.5 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-300"

function sizeLabel(value) {
  const size = String(value)
  return /^\d+$/.test(size) ? `${size}\"` : size
}

function addCount(counts, label, count = 1) {
  counts.set(label, (counts.get(label) || 0) + count)
}

function ranked(counts) {
  return Array.from(counts, ([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
}

function bookingBreakdown(bookings) {
  const sizes = new Map(), walls = new Map(), sources = new Map(), statuses = new Map()
  const weekdays = WEEKDAYS.map(label => ({ label, count: 0 }))
  let tvCount = 0, unknownTvCount = 0

  for (const booking of bookings) {
    const tvs = Array.isArray(booking.tvs) ? booking.tvs : []
    addCount(sources, bookingSource(booking))
    addCount(statuses, Object.hasOwn(STATUS, booking.status) ? STATUS[booking.status] : "Other")
    weekdays[bookingWeekday(booking.booked_on)].count++

    for (const tv of tvs) {
      if (tv?.size) addCount(sizes, sizeLabel(tv.size))
      if (tv?.wallType) addCount(walls, tv.wallType)
    }
    if (booking.promo) addCount(sizes, booking.promo)
    if (booking.custom_quote && booking.custom_mode === "sized" && booking.custom_tv_size) {
      const qty = Number(booking.custom_tv_qty) || 1
      addCount(sizes, sizeLabel(booking.custom_tv_size), qty)
      tvCount += qty
    } else if (booking.custom_quote || booking.more_tvs || booking.booking_mode === "bundle") {
      unknownTvCount++
    } else if (booking.promo) {
      const qty = Array.from(String(booking.promo).matchAll(/(\d+)\s*TVs?/gi)).reduce((sum, match) => sum + Number(match[1]), 0)
      if (qty) tvCount += qty
      else unknownTvCount++
    } else {
      tvCount += tvs.length
    }
  }

  return { sizes: ranked(sizes).slice(0, 12), walls: ranked(walls), sources: ranked(sources), statuses: ranked(statuses), weekdays, tvCount, unknownTvCount }
}

export default function ReportePage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState("")
  const [refresh, setRefresh] = useState(0)
  const [selection, setSelection] = useState({ period: "This Month", month: "", from: "", to: "" })
  const today = nashvilleDate()
  const range = useMemo(() => reportRange({ ...selection, today }), [selection, today])
  const invalidRange = Boolean(range.from && range.to && range.from > range.to)
  const year = (selection.month || selection.to || selection.from || today).slice(0, 4)
  const report = useMemo(() => summarizeReport(data || EMPTY, range), [data, range])
  const monthly = useMemo(() => monthlyReports(data || EMPTY, year), [data, year])
  const breakdown = useMemo(() => bookingBreakdown(report.booked), [report.booked])

  useEffect(() => {
    const abort = new AbortController()
    async function load() {
      try {
        const response = await fetch("/api/reports", { signal: abort.signal })
        const result = await response.json()
        if (!response.ok || !result.ok) throw new Error(result.error || "Could not load the report.")
        setData(result)
        setError("")
      } catch (err) {
        if (!abort.signal.aborted) setError(err.message || "Could not load the report.")
      }
    }
    load()
    return () => abort.abort()
  }, [refresh])

  function selectMonth(month) {
    setSelection({ period: "This Month", month, from: "", to: "" })
  }

  const { total } = report
  const custom = selection.month || selection.from || selection.to

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-gray-900">Reporte</h1>
          <p className="mt-1 text-sm text-gray-600">Bookings, revenue, and customer activity · Nashville time</p>
        </div>
        <button type="button" onClick={() => setRefresh(n => n + 1)} className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50">Refresh</button>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-2" aria-label="Report period">
          {REPORT_PERIODS.map(period => (
            <button key={period} type="button" aria-pressed={!custom && selection.period === period}
              onClick={() => setSelection({ period, month: "", from: "", to: "" })}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${!custom && selection.period === period ? "bg-[#E50914] text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}>
              {period}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 sm:max-w-2xl">
          <label className="text-xs font-semibold text-gray-700">Choose a month
            <input type="month" value={selection.month} onChange={e => selectMonth(e.target.value)} className={INPUT} />
          </label>
          <label className="text-xs font-semibold text-gray-700">Custom start
            <input type="date" value={selection.from} onChange={e => setSelection({ ...selection, month: "", from: e.target.value })} className={INPUT} />
          </label>
          <label className="text-xs font-semibold text-gray-700">Custom end
            <input type="date" value={selection.to} onChange={e => setSelection({ ...selection, month: "", to: e.target.value })} className={INPUT} />
          </label>
        </div>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      {!data && !error && <p role="status" className="py-14 text-center text-sm text-gray-600">Loading report…</p>}
      {invalidRange && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">Choose an end date on or after the start date.</p>}

      {data && !invalidRange && (
        <>
          <section aria-label="Selected period" className="space-y-3">
            <h2 className="text-lg font-bold text-gray-900">{range.label}</h2>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Bookings received" value={NUMBER.format(total.booked)} />
              <Stat label="Jobs completed" value={NUMBER.format(total.completed)} />
              <Stat label="Recorded revenue" value={DOLLARS.format(total.revenue)} />
              <Stat label="Job profit" value={DOLLARS.format(total.jobProfit)} hint="Before general expenses" />
              <Stat label="Website quote requests" value={NUMBER.format(total.leads)} />
              <Stat label="Incoming SMS" value={NUMBER.format(total.textIn)} />
              <Stat label="Outgoing SMS" value={NUMBER.format(total.textOut)} hint={`${total.delivered} delivered · ${total.failed} failed`} />
              <Stat label="Incoming calls logged" value={NUMBER.format(total.incomingCalls)} hint={`${total.answeredCalls} answered · ${total.missedCalls} missed`} />
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-200 px-5 py-4">
              <h2 className="font-bold text-gray-900">Monthly activity · {year}</h2>
              <p className="mt-1 text-xs text-gray-600">Select a month to open its report. Revenue and profit follow the job completion date.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] whitespace-nowrap text-sm tabular-nums">
                <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                  <tr>
                    <th scope="col" className="px-5 py-3 text-left">Month</th>
                    {["Bookings", "Completed", "Revenue", "Job profit", "Quotes", "SMS in", "SMS out", "Calls logged"].map(label => <th scope="col" className="px-3 py-3 text-right" key={label}>{label}</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {monthly.map(row => (
                    <tr key={row.month} className={selection.month === row.month ? "bg-red-50" : "hover:bg-gray-50"}>
                      <th scope="row" className="px-5 py-2 text-left">
                        <button type="button" onClick={() => selectMonth(row.month)} className="py-1.5 text-left font-semibold text-brand-dark underline-offset-4 hover:underline">{monthLabel(row.month)}</button>
                      </th>
                      {[row.booked, row.completed, row.revenue, row.jobProfit, row.leads, row.textIn, row.textOut, row.incomingCalls].map((value, index) => (
                        <td key={index} className="px-3 py-2 text-right text-gray-700">{index === 2 || index === 3 ? DOLLARS.format(value) : NUMBER.format(value)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <RankedChart title="Booking sources" detail="Website campaign tags and customer-reported referrals." data={breakdown.sources} />
            <RankedChart title="Booking status" detail="Current status of bookings received during the selected period." data={breakdown.statuses} />

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold text-gray-900">Outgoing SMS by type</h2>
                <Link href="/admin/messages" className="text-sm font-semibold text-brand-dark underline">Open Messages</Link>
              </div>
              <p className="mt-1 text-xs text-gray-600">Live send attempts, including delivery failures.</p>
              <Breakdown rows={[["Booking confirmations", total.confirmations], ["Appointment reminders", total.reminders], ["Review requests", total.reviews], ["Replies", total.replies]]} />
            </section>

            <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-gray-900">Phone activity</h2>
              <p className="mt-1 text-xs text-gray-600">Registered calls come from the CRM call log. Quo voice calls are currently in Quo.</p>
              <Breakdown rows={[["Answered calls logged", total.answeredCalls], ["Missed calls logged", total.missedCalls], ["Tracked website call-button clicks", total.callClicks]]} />
            </section>

            <RankedChart title="TV sizes and packages" detail={`${NUMBER.format(breakdown.tvCount)} TVs with quantities recorded${breakdown.unknownTvCount ? ` · ${breakdown.unknownTvCount} jobs without a recorded TV count` : ""}`} data={breakdown.sizes} />
            <RankedChart title="Bookings by weekday" detail="Based on the day each booking was received." data={report.booked.length ? breakdown.weekdays : []} />
            <RankedChart title="Wall types" detail="Surfaces recorded on the booking." data={breakdown.walls} />
          </div>
        </>
      )}
    </div>
  )
}

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-gray-600">{label}</p>
      <p className="mt-1 break-words text-xl font-extrabold text-gray-900 tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-600">{hint}</p>}
    </div>
  )
}

function Breakdown({ rows }) {
  return (
    <dl className="mt-3 divide-y divide-gray-100 text-sm">
      {rows.map(([label, count]) => (
        <div key={label} className="flex justify-between gap-3 py-2.5">
          <dt className="text-gray-700">{label}</dt>
          <dd className="font-semibold tabular-nums text-gray-900">{NUMBER.format(count)}</dd>
        </div>
      ))}
    </dl>
  )
}

function RankedChart({ title, detail, data }) {
  const max = Math.max(1, ...data.map(row => row.count))
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-gray-900">{title}</h2>
      <p className="mt-1 text-xs text-gray-600">{detail}</p>
      {data.length ? (
        <ul className="mt-4 space-y-3">
          {data.map(({ label, count }) => (
            <li key={label}>
              <div className="mb-1 flex justify-between gap-3 text-sm">
                <span className="break-words font-medium text-gray-700">{label}</span>
                <span className="tabular-nums text-gray-800">{NUMBER.format(count)}</span>
              </div>
              <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-gray-100">
                <div className="h-full rounded-full bg-[#E50914]" style={{ width: `${100 * count / max}%` }} />
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 text-sm text-gray-600">No recorded activity for this period.</p>}
    </section>
  )
}
