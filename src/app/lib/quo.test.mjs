import { createHmac } from "node:crypto"
import { test } from "node:test"
import assert from "node:assert/strict"
import { sendQuoSms, syncQuoContact, validQuoSignature } from "./quo.js"
import { sendSms } from "./sms.js"
import { buildBookingConfirmation, segments } from "./smsRules.js"

const secret = Buffer.from("quo-test-signing-key")
process.env.QUO_API_KEY = "test-key"
process.env.QUO_PHONE_NUMBER_ID = "PNtest"
process.env.QUO_WEBHOOK_KEY = `whsec_${secret.toString("base64")}`

test("searches Quo by exact normalized number and creates only missing contacts", async t => {
  const calls = []
  const customer = { phone: "(615) 555-0100", firstName: "Ana", lastName: "López" }
  let exists = false
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: new URL(url), options })
    return options.method === "GET"
      ? Response.json({ data: exists ? [{ id: "existing" }] : [] })
      : Response.json({ data: { id: "new" } }, { status: 201 })
  })
  await syncQuoContact(customer)
  exists = true
  await syncQuoContact(customer)

  assert.deepEqual(calls.map(({ url }) => url.pathname), ["/contacts/search", "/v1/contacts", "/contacts/search"])
  assert.equal(calls[0].url.searchParams.get("phoneNumber"), "+16155550100")
  assert.deepEqual(JSON.parse(calls[1].options.body), {
    source: "primetv-crm",
    externalId: "primetv:+16155550100",
    defaultFields: { firstName: "Ana", lastName: "López", phoneNumbers: [{ name: "Mobile", value: "+16155550100" }] },
  })
})

test("Quo sends from the configured inbox and never sends in dry-run", async t => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.quo.com/messages")
    assert.equal(options.headers["Quo-Api-Version"], "2026-03-30")
    assert.deepEqual(JSON.parse(options.body), { from: "PNtest", to: ["+16155550100"], content: "PrimeTV: Hello" })
    return Response.json({ data: { id: "ACtest", status: "queued" } }, { status: 202 })
  })
  const message = { to: "+16155550100", body: "PrimeTV: Hello" }
  const previous = { SMS_PROVIDER: process.env.SMS_PROVIDER, SMS_MODE: process.env.SMS_MODE }
  try {
    process.env.SMS_PROVIDER = "quo"
    process.env.SMS_MODE = "dry-run"
    assert.equal((await sendSms(message)).status, "dry-run")
    assert.equal(globalThis.fetch.mock.callCount(), 0)
    process.env.SMS_MODE = "live"
    const sent = await sendSms(message)
    assert.equal(sent.provider, "quo")
    assert.equal(sent.sid, "ACtest")
    assert.equal(sent.status, "queued")
    assert.equal(globalThis.fetch.mock.callCount(), 1)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test("an unclear API response does not report the message as safe to retry", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 502 }))
  assert.equal((await sendQuoSms({ to: "+16155550100", body: "Hello" })).status, "unknown")
})

test("signature verification authenticates the raw bytes and rejects stale events", () => {
  const raw = Buffer.from('{"text":"Sí"}')
  const now = Date.now()
  const timestamp = String(Math.floor(now / 1000))
  const signature = createHmac("sha256", secret).update(`event-id.${timestamp}.`).update(raw).digest("base64")
  const headers = new Headers({ "webhook-id": "event-id", "webhook-timestamp": timestamp, "webhook-signature": `v1,${signature}` })
  assert.equal(validQuoSignature(raw, headers, now), true)
  assert.equal(validQuoSignature(Buffer.from('{"text":"No"}'), headers, now), false)
  assert.equal(validQuoSignature(raw, headers, now + 301_000), false)
})

test("booking confirmations fit the appointment, email and changes in one SMS", () => {
  const body = buildBookingConfirmation({ firstName: "Ana", date: "2026-12-12", timePref: "2:00 PM", clientEmailSent: true })
  assert.equal(body, "PrimeTV: Hi Ana, we received your booking for Dec 12, 2-2:30 PM CT. Check your email for details. Reply with any changes. Reply STOP to opt out.")
  assert.equal(segments(body).parts, 1)

  const long = buildBookingConfirmation({ firstName: "MaximillianTest", date: "2026-09-30", timePref: "11:45 AM", clientEmailSent: true })
  assert.match(long, /Sep 30, 11:45 AM-12:15 PM CT\. Check your email for details\. Reply with any changes\. Reply STOP to opt out\.$/)
  assert.equal(segments(long).parts, 1)
})
