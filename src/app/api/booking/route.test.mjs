// Reproduces the production incident: the business email goes out, the customer
// confirmation fails (mistyped address), and we assert the booking is still saved
// and the caller gets a success rather than a 500.
import { test } from "node:test"
import assert from "node:assert/strict"
import { mock } from "node:test"
import { SMS_CONSENT_VERSION } from "../../lib/smsConfig.js"

process.env.EMAIL_USER = "test@example.com"
process.env.EMAIL_PASS = "x"
process.env.DATABASE_URL = "postgres://fake"

const sent = []
let inserts = 0
let lastInsertValues
let failClientEmail = true
let failInsert = false
const bookingId = "75fba71d-33b2-41c6-958c-e13b4206dc79"
let confirmationAllowed = false

mock.module("nodemailer", {
  defaultExport: {
    createTransport: () => ({
      verify: async () => true,
      sendMail: async (opts) => {
        const to = String(opts.to || "")
        const subject = String(opts.subject || "")
        if (failClientEmail && to === "bad-address@@invalid") {
          throw new Error("550 5.1.1 recipient rejected")
        }
        sent.push({ to, subject, html: String(opts.html || ""),
                    from: String(opts.from || ""), bcc: String(opts.bcc || "") })
        return { messageId: "ok" }
      },
    }),
  },
})

// Stands in for the real table. cableIsBoolean reproduces the production
// column that ADD COLUMN IF NOT EXISTS never converted from BOOLEAN to INT:
// it accepts 0 and 1 but rejects 2, exactly as Postgres did.
let cableIsBoolean = false
let migrated = false

mock.module("@neondatabase/serverless", {
  namedExports: {
    neon: () => async (strings, ...values) => {
      const sql = strings.join(" ")
      if (/ALTER COLUMN cable_concealment TYPE INTEGER/i.test(sql)) {
        migrated = true
        cableIsBoolean = false
        return []
      }
      if (/INSERT INTO bookings/i.test(sql)) {
        if (failInsert) throw new Error("connection timeout")
        if (cableIsBoolean) {
          const cable = values[17]
          if (typeof cable === "number" && cable !== 0 && cable !== 1) {
            throw new Error(`invalid input syntax for type boolean: "${cable}"`)
          }
        }
        inserts++
        lastInsertValues = values
        return [{ id: bookingId }]
      }
      if (/INSERT INTO sms_consents/.test(sql)) confirmationAllowed = values.includes(SMS_CONSENT_VERSION) && values.includes(bookingId)
      if (/SELECT first_name, phone, date, time_pref FROM bookings/.test(sql)) {
        return [{ first_name: "Test", phone: "615-555-0100", date: "2026-10-01", time_pref: "9:00 AM" }]
      }
      if (/INSERT INTO sms_messages/.test(sql) && /'confirmation'/.test(sql) && confirmationAllowed) return [{ id: bookingId }]
      return []
    },
  },
})

// after() is replaced by a queue, so a test can run the WhatsApp alert on demand.
const deferred = []
mock.module("../../lib/afterResponse.js", {
  namedExports: { runAfterResponse: task => deferred.push(task) },
})

const { POST } = await import(
  "./route.js"
)

function payload(email, cable = 0) {
  return {
    date: "2026-10-01",
    timePreference: "9:00 AM",
    bookingMode: "standard",
    tvs: [{ model: "standard", size: "55", wallType: "Drywall", comments: "" }],
    cableConcealment: cable,
    address: { street: "1 Main St", apt: "", city: "Franklin", state: "TN", zip: "37064" },
    info: {
      firstName: "Test", lastName: "Customer", email,
      phone: "615-555-0100", referral: "Google", payment: "Cash", agreed: true,
    },
  }
}

const call = (email, cable = 0) =>
  POST(new Request("https://x/api/booking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload(email, cable)),
  }))

test("customer email bounces -> booking STILL saved, no 500", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  const res = await call("bad-address@@invalid")
  const json = await res.json()

  assert.equal(res.status, 200, "must not return 500")
  assert.equal(json.ok, true)
  assert.equal(inserts, 1, "booking must be inserted")
  assert.equal(json.saved, true)
  assert.equal(json.clientNotified, false, "client email failed")
  assert.equal(json.businessNotified, true, "business email still went out")

  const subjects = sent.map(s => s.subject).join(" | ")
  assert.match(subjects, /CUSTOMER DID NOT GET THEIR CONFIRMATION/,
    "office must be alerted to call the customer")
})

test("happy path -> saved and both emails sent", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  const res = await call("good@example.com")
  const json = await res.json()

  assert.equal(res.status, 200)
  assert.equal(inserts, 1)
  assert.equal(json.saved, true)
  assert.equal(json.clientNotified, true)
  assert.equal(json.businessNotified, true)
  assert.ok(!sent.some(s => /⚠️/.test(s.subject)), "no alert emails on the happy path")
})

test("the live wizard validates the draft before saving and sends the actual kit price", async () => {
  sent.length = 0; inserts = 0; failInsert = false; cableIsBoolean = false
  const post = wizardDraft => POST(new Request("https://x/api/booking", {
    method: "POST",
    body: JSON.stringify({ wizardDraft }),
  }))
  const draft = {
    ...payload("good@example.com"), date: "2099-06-20", time: "9:00 AM",
    tvs: [{ model: "frame", size: "70-to-75", wall: "Drywall", mount: "I have a mount" }],
    cables: "in-wall-kit", runs: 1, extras: [],
  }
  assert.equal((await post({ ...draft, runs: 2 })).status, 400)
  assert.equal(inserts, 0)
  assert.equal(sent.length, 0)

  const result = await (await post(draft)).json()
  assert.equal(result.saved, true)
  assert.equal(result.clientNotified, true)
  assert.equal(inserts, 1)
  const tvs = JSON.parse(lastInsertValues[13])
  assert.deepEqual(tvs[0].wireService, { option: "in-wall-kit", quantity: 1 })
  assert.equal(lastInsertValues[17], 0)
  assert.equal(sent.length, 2)
  for (const mail of sent) assert.match(mail.html, /In-wall cable concealment kit.*\$250/)
})

test("a booking from an already-open form ignores the expired Black Friday coupon", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  const res = await POST(new Request("https://x/api/booking", {
    method: "POST",
    body: JSON.stringify({
      ...payload("good@example.com"),
      couponCode: "blackfriday10",
      appliedCouponLabel: "Black Friday — 10% off your service",
    }),
  }))

  assert.equal((await res.json()).saved, true)
  assert.equal(sent.length, 2)
  for (const message of sent) assert.doesNotMatch(message.html, /black friday|blackfriday10/i)
})

test("database down -> alert email fires, still no 500", async () => {
  sent.length = 0; inserts = 0; failInsert = true
  const res = await call("good@example.com")
  const json = await res.json()

  assert.equal(res.status, 200)
  assert.equal(json.saved, false)
  const subjects = sent.map(s => s.subject).join(" | ")
  assert.match(subjects, /BOOKING NOT SAVED TO DATABASE/)
})

test("cable concealment x2 on the legacy boolean column -> migrates and saves", async () => {
  // Reproduces the Casey Sherwin booking: two cable runs against a column that
  // was still BOOLEAN, which is what rejected the insert in production.
  sent.length = 0; inserts = 0; failInsert = false
  cableIsBoolean = true; migrated = false

  const res = await call("good@example.com", 2)
  const json = await res.json()

  assert.equal(res.status, 200)
  assert.equal(migrated, true, "the boolean->int migration must run")
  assert.equal(json.saved, true, "booking must be saved after the migration")
  assert.equal(inserts, 1)
  assert.ok(!sent.some(s => /NOT SAVED TO DATABASE/.test(s.subject)),
    "no data-loss alert once the migration lets the retry through")
})

test("cable concealment x1 still fine on the legacy column", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  cableIsBoolean = true; migrated = false

  const json = await (await call("good@example.com", 1)).json()
  assert.equal(json.saved, true)
  assert.equal(migrated, false, "1 is valid for a boolean column, no migration needed")
})

test("client confirmation keeps its content after the shared-module extraction", async () => {
  sent.length = 0; inserts = 0; failInsert = false; cableIsBoolean = false
  await call("good@example.com", 2)

  const mail = sent.find(m => m.to === "good@example.com")
  assert.ok(mail, "client email must be sent")
  assert.equal(mail.subject, "Booking Confirmed — PrimeTvNashville")

  for (const needle of [
    "Your Booking is Confirmed!",
    "Hi Test,",
    "Booking Summary",
    "1 Main St",
    "Franklin",
    "Cable Concealment ×2",
    "Wall Liability Notice",
    "primetvnashville.com/terms",
  ]) {
    assert.ok(mail.html.includes(needle), `client email must still contain: ${needle}`)
  }
})

test("hidden cable runs are charged at $70 each in both booking emails", async () => {
  sent.length = 0; inserts = 0; failInsert = false; cableIsBoolean = false
  await call("good@example.com", 2)

  const client   = sent.find(m => m.to === "good@example.com")
  const business = sent.find(m => /^New Booking/.test(m.subject))
  assert.match(client.html, /Cable Concealment ×2[^<]*\+\$140/)
  assert.match(business.html, /×2 — \$140/)
})

// Every message a booking produces lands in the business inbox, and nothing is
// addressed to the two personal Gmail inboxes that used to receive them.
// Runs with the stale overrides production still had, so a revert to the old
// behaviour would show up here rather than as silence in the office.
test("every booking email goes to the business inbox, none to the old Gmail ones", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  const saved = { MAIL_FROM: process.env.MAIL_FROM, QUOTE_TO: process.env.QUOTE_TO }
  process.env.MAIL_FROM = "messoweb@gmail.com"
  process.env.QUOTE_TO  = "tvprimenashville@gmail.com"
  try {
    const res = await call("bad-address@@invalid")   // forces the alert too
    assert.equal(res.status, 200)

    const inbox = process.env.EMAIL_USER
    const business = sent.find(m => /^New Booking/.test(m.subject))
    const alert    = sent.find(m => /CUSTOMER DID NOT GET/.test(m.subject))
    assert.ok(business, "business notification was sent")
    assert.ok(alert, "failure alert was sent")
    assert.equal(business.to, inbox, "new bookings go to the business inbox")
    assert.equal(alert.to, inbox, "alerts go to the business inbox")

    for (const m of sent) {
      assert.ok(!/gmail\.com/i.test(m.to + " " + m.bcc), `addressed to Gmail: ${m.subject}`)
      assert.match(m.from, new RegExp(`<${inbox}>$`), `sent as the mailbox, not a stale MAIL_FROM: ${m.subject}`)
    }
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v
    }
  }
})

test("the customer confirmation copies the business inbox", async () => {
  sent.length = 0; inserts = 0; failInsert = false
  await call("good@example.com")
  const confirmation = sent.find(m => m.to === "good@example.com")
  assert.ok(confirmation, "customer got a confirmation")
  assert.equal(confirmation.bcc, process.env.EMAIL_USER, "a copy lands in the business inbox")
})

test("the owner gets a WhatsApp about every booking, after the response", async () => {
  sent.length = 0; inserts = 0; failInsert = false; deferred.length = 0
  const env = {
    WHATSAPP_TOKEN: "wa-token",
    WHATSAPP_PHONE_NUMBER_ID: "123",
    WHATSAPP_NOTIFY_TO: "584122061611",
  }
  const realFetch = globalThis.fetch
  const calls = []
  Object.assign(process.env, env)
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, body: JSON.parse(opts.body) })
    return new Response("{}", { status: 200 })
  }
  try {
    const res = await call("good@example.com")
    assert.equal(res.status, 200)
    assert.equal(calls.length, 0, "the customer must not wait for WhatsApp")

    await Promise.all(deferred.map(task => task()))
  } finally {
    globalThis.fetch = realFetch
    for (const k of Object.keys(env)) delete process.env[k]
  }

  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, "https://graph.facebook.com/v23.0/123/messages")
  assert.equal(calls[0].body.to, "584122061611")
  const [kind, customer, details] = calls[0].body.template.components[0].parameters.map(p => p.text)
  assert.equal(kind, "Nueva reservación")
  assert.equal(customer, "Test Customer · 615-555-0100")
  assert.match(details, /1 Main St, Franklin, TN, 37064/)
})

test("public reservations sync Quo contacts and text only after the current booking opt-in", async t => {
  failInsert = false
  failClientEmail = true
  const settings = {
    SMS_PROVIDER: "quo", SMS_MODE: "live", QUO_API_KEY: "test", QUO_PHONE_NUMBER_ID: "PNtest", QUO_WEBHOOK_KEY: "whsec_dGVzdA==",
  }
  const previous = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]))
  Object.assign(process.env, settings)
  const requests = []
  const confirmations = []
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = new URL(url).pathname
    requests.push(path)
    if (path === "/contacts/search") return Response.json({ data: [{ id: "existing" }] })
    assert.equal(path, "/messages")
    confirmations.push(JSON.parse(options.body).content)
    return Response.json({ data: { id: "ACtest", status: "accepted" } }, { status: 202 })
  })
  try {
    for (const [email, version] of [
      ["good@example.com", undefined],
      ["good@example.com", SMS_CONSENT_VERSION],
      ["bad-address@@invalid", SMS_CONSENT_VERSION],
    ]) {
      deferred.length = 0
      confirmationAllowed = false
      const body = payload(email)
      body.info.smsConsent = true
      body.smsConsentVersion = version
      const res = await POST(new Request("https://x/api/booking", {
        method: "POST", body: JSON.stringify(body),
      }))
      assert.equal((await res.json()).saved, true)
      await Promise.all(deferred.map(task => task()))
    }
    assert.deepEqual(requests, ["/contacts/search", "/contacts/search", "/messages", "/contacts/search", "/messages"])
    assert.match(confirmations[0], /we received your booking.*Check your email for details\. Reply with any changes\./)
    assert.match(confirmations[1], /we received your booking.*Reply with any changes\./)
    assert.doesNotMatch(confirmations[1], /Check your email/)
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})
