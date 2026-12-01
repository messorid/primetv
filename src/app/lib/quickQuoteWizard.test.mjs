import assert from "node:assert/strict"
import test from "node:test"
import { prepareQuickQuote } from "./quickQuoteWizard.js"

const contact = { location: " 37209 ", name: "Test Guest", phone: "6155550142", email: "" }

test("a mixed multi-TV quote keeps the quantity and details in the Quick Quote payload", () => {
  const draft = { ...contact, service: "tv", quantity: "5", type: "mixed", size: "mixed", notes: "One is 75 inches" }
  const { endpoint, payload } = prepareQuickQuote(draft)
  assert.equal(endpoint, "/api/quote")
  assert.equal(payload.service, "TV Mounting · 5 TVs")
  assert.equal(payload.tvSize, "Different sizes")
  assert.equal(payload.notes, "TV type: Standard and Frame TVs\nOne is 75 inches")
  assert.equal(payload.zip, "37209")
  assert.equal(payload.email, "")
  assert.ok(prepareQuickQuote({ ...draft, quantity: "1" }).errors.size)
})

test("other installations use the existing installation quote contract", () => {
  const draft = { ...contact, location: "Franklin", service: "other", notes: "Hang a whiteboard" }
  assert.ok(prepareQuickQuote(draft).errors.email)
  assert.ok(prepareQuickQuote({ ...draft, notes: "" }).errors.notes)
  const quote = prepareQuickQuote({ ...draft, email: "guest@example.com" })
  assert.equal(quote.endpoint, "/api/installation-quote")
  assert.deepEqual(quote.payload.answers, { description: "Hang a whiteboard" })
  assert.equal(quote.payload.contact.address, "Franklin")
})
