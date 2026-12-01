import assert from "node:assert/strict"
import test from "node:test"
import { bookingWireSummary, estimateBooking, prepareWizardBooking, validateWizardStep } from "./bookingWizard.js"

const draft = {
  tvs: [{ model: "standard", size: "medium", mount: "I have a mount", wall: "Drywall" }, { model: "standard", size: "unsure", mount: "Not sure", wall: "Not sure" }],
  cables: "in-wall-kit",
  runs: 2,
  extras: ["Soundbar mounting"],
  address: { zip: "37209", street: "101 Test Road", apt: "", city: "Nashville", state: "TN" },
  date: "2099-12-01",
  time: "9:00 AM",
  info: { firstName: "Test", lastName: "Guest", phone: "6155550142", email: "guest@example.com", agreed: true },
  campaign: { utm_source: " facebook ", utm_campaign: "winter", private_field: "discard" },
}

test("the estimate handles two runs and leaves the unknown TV for a quote", () => {
  assert.deepEqual(estimateBooking(draft), { amount: 610, cable: 500, confirm: true })
  assert.ok(validateWizardStep(2, { ...draft, runs: 3 }).runs)
})

test("a Frame TV keeps its model and measurements with no standard TV price", () => {
  const frame = { ...draft.tvs[1], model: "frame", size: "large", measurements: "57 in wide × 33 in high" }
  const mixed = { ...draft, tvs: [draft.tvs[0], frame] }
  assert.equal(estimateBooking(mixed).amount, 610)
  assert.equal(estimateBooking(mixed).confirm, true)
  const { booking } = prepareWizardBooking(mixed)
  assert.equal(booking.tvs[0].model, "standard")
  assert.equal(booking.tvs[1].model, "frame")
  assert.equal(booking.tvs[1].measurements, frame.measurements)
  assert.match(booking.tvs[0].comments, /In-wall cable concealment kit × 2/)
  assert.ok(validateWizardStep(0, { ...draft, tvs: [{ ...frame, model: "" }] })["model-0"])
})

test("the booking keeps each selected TV size and quotes sizes without a fixed price", () => {
  const tvs = [
    { ...draft.tvs[0], size: "large" },
    { ...draft.tvs[0], size: "70-to-75" },
    { ...draft.tvs[0], size: "80-to-85", model: "frame" },
    { ...draft.tvs[0], size: "100" },
  ]
  const bookingDraft = { ...draft, tvs, cables: "visible", extras: [] }
  assert.deepEqual(estimateBooking(bookingDraft), { amount: 150, cable: 0, confirm: true })
  const { booking } = prepareWizardBooking(bookingDraft)
  assert.deepEqual(booking.tvs.map(tv => tv.size), ["56–69″", "70–75″", "80–85″", "100″"])
})

test("a seven-TV request validates every TV and keeps all cable runs", () => {
  const tvs = Array.from({ length: 7 }, () => ({ ...draft.tvs[0] }))
  const largeBooking = { ...draft, tvs, runs: 7 }
  const { booking } = prepareWizardBooking(largeBooking)
  assert.equal(booking.tvs.length, 7)
  assert.equal(booking.cableConcealment, 0)
  assert.equal(bookingWireSummary(booking.tvs), "In-wall cable concealment kit × 7 (+$1750)")
  assert.deepEqual(estimateBooking(largeBooking), { amount: 2520, cable: 1750, confirm: true })

  tvs[6].size = ""
  assert.deepEqual(validateWizardStep(0, largeBooking, 0), {})
  assert.ok(validateWizardStep(0, largeBooking, 6)["size-6"])
  assert.ok(prepareWizardBooking(largeBooking).errors["size-6"])
})

test("surface raceways add $40 per run and record the chosen wire service", () => {
  const tv = draft.tvs[0]
  const bookingDraft = { ...draft, cables: "raceway", extras: [], tvs: [tv, tv] }
  assert.deepEqual(estimateBooking(bookingDraft), { amount: 300, cable: 80, confirm: false })
  const { booking } = prepareWizardBooking(bookingDraft)
  assert.equal(booking.cableConcealment, 0)
  assert.equal(bookingWireSummary(booking.tvs), "Hide wires with a surface raceway × 2 (+$80)")
  assert.match(booking.tvs[0].comments, /surface raceway × 2/)
  assert.ok(validateWizardStep(2, { ...bookingDraft, runs: 0 }).runs)
})

test("the $70 in-wall option charges only for runs behind drywall", () => {
  const drywall = draft.tvs[0]
  const brick = { ...drywall, wall: "Brick / Stone" }
  const routing = { ...draft, cables: "drywall-routing", runs: 2, extras: [], tvs: [drywall, brick, drywall] }
  assert.deepEqual(estimateBooking(routing), { amount: 470, cable: 140, confirm: true })
  const { booking } = prepareWizardBooking(routing)
  assert.equal(booking.cableConcealment, 2)
  assert.equal(bookingWireSummary(booking.tvs), "In-wall cable routing × 2 (+$140)")
  assert.match(booking.tvs[0].comments, /In-wall cable routing × 2/)
  assert.ok(prepareWizardBooking({ ...routing, runs: 3 }).errors.runs)
  assert.match(prepareWizardBooking({ ...routing, tvs: [brick] }).errors.cables, /drywall/)
})

test("the booking shape preserves choices and campaign tags with optional SMS off", () => {
  const { booking } = prepareWizardBooking(draft)
  assert.equal(booking.cableConcealment, 0)
  assert.equal(bookingWireSummary(booking.tvs), "In-wall cable concealment kit × 2 (+$500)")
  assert.match(booking.tvs[0].comments, /Soundbar mounting/)
  assert.equal(booking.tvs[1].size, "Not sure")
  assert.equal(booking.info.smsConsent, false)
  assert.equal(booking.info.payment, "")
  assert.deepEqual(booking.campaign, { utm_source: "facebook", utm_campaign: "winter" })
  assert.equal(prepareWizardBooking({ ...draft, date: "2099-02-31" }).step, 3)
  assert.equal(prepareWizardBooking({ ...draft, date: "2020-03-20" }).step, 3)
  assert.equal(prepareWizardBooking({ ...draft, info: { ...draft.info, agreed: false } }).step, 4)
})
