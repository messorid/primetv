import assert from "node:assert/strict"
import test from "node:test"
import { estimateBooking, prepareWizardBooking, validateWizardStep } from "./bookingWizard.js"

const draft = {
  tvs: [{ size: "medium", mount: "I have a mount", wall: "Drywall" }, { size: "unsure", mount: "Not sure", wall: "Not sure" }],
  cables: "Hide wires in the wall",
  runs: 2,
  extras: ["Soundbar mounting"],
  address: { zip: "37209", street: "101 Test Road", apt: "", city: "Nashville", state: "TN" },
  date: "2099-12-01",
  time: "9:00 AM",
  info: { firstName: "Test", lastName: "Guest", phone: "6155550142", email: "guest@example.com", agreed: true },
  campaign: { utm_source: " facebook ", utm_campaign: "winter", private_field: "discard" },
}

test("the estimate handles two runs and leaves the unknown TV for a quote", () => {
  assert.deepEqual(estimateBooking(draft), { amount: 250, cable: 140, confirm: true })
  assert.ok(validateWizardStep(2, { ...draft, runs: 3 }).runs)
})

test("the booking shape preserves choices and campaign tags with optional SMS off", () => {
  const { booking } = prepareWizardBooking(draft)
  assert.equal(booking.cableConcealment, 2)
  assert.match(booking.tvs[0].comments, /Soundbar mounting/)
  assert.equal(booking.tvs[1].size, "Not sure")
  assert.equal(booking.info.smsConsent, false)
  assert.equal(booking.info.payment, "")
  assert.deepEqual(booking.campaign, { utm_source: "facebook", utm_campaign: "winter" })
  assert.equal(prepareWizardBooking({ ...draft, date: "2099-02-31" }).step, 3)
  assert.equal(prepareWizardBooking({ ...draft, date: "2020-03-20" }).step, 3)
  assert.equal(prepareWizardBooking({ ...draft, info: { ...draft.info, agreed: false } }).step, 4)
})
