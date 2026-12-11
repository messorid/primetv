import { createHmac, timingSafeEqual } from "node:crypto"
import { toE164 } from "./smsRules.js"

const API_URL = "https://api.quo.com"
export const QUO_API_VERSION = "2026-03-30"
export const quoNumberId = () => process.env.QUO_PHONE_NUMBER_ID?.trim() || ""
export const quoContactsEnabled = () => Boolean(process.env.QUO_API_KEY?.trim())

async function quoRequest(path, body) {
  const headers = { Authorization: process.env.QUO_API_KEY.trim() }
  if (!path.startsWith("/v1/")) headers["Quo-Api-Version"] = QUO_API_VERSION
  if (body) headers["Content-Type"] = "application/json"
  return fetch(`${API_URL}${path}`, {
    method: body ? "POST" : "GET",
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  })
}

export async function syncQuoContact({ phone, firstName, lastName }) {
  if (!quoContactsEnabled()) return
  const number = toE164(phone)
  const first = String(firstName || "").trim()
  const last = String(lastName || "").trim()
  if (!number || (!first && !last)) return

  const lookup = await quoRequest(`/contacts/search?${new URLSearchParams({ phoneNumber: number })}`)
  if (!lookup.ok) throw new Error(`Quo contact lookup returned HTTP ${lookup.status}`)
  const { data: contacts } = await lookup.json()
  if (!Array.isArray(contacts)) throw new Error("Quo contact lookup returned an invalid response")
  if (contacts.length) return

  // v1 creates the name and phone together. Try the same external ID if an
  // overlapping reservation searches before the first contact is indexed.
  const created = await quoRequest("/v1/contacts", {
    source: "primetv-crm",
    externalId: `primetv:${number}`,
    defaultFields: {
      firstName: first || last,
      ...(first && last ? { lastName: last } : {}),
      phoneNumbers: [{ name: "Mobile", value: number }],
    },
  })
  if (!created.ok && created.status !== 409) throw new Error(`Quo contact creation returned HTTP ${created.status}`)
}

export function quoWebhookConfigured() {
  return Boolean(quoNumberId() && /^whsec_[A-Za-z0-9+/]+=*$/.test(process.env.QUO_WEBHOOK_KEY || ""))
}

export async function sendQuoSms({ to, body }) {
  const failed = errorMessage => ({ sid: null, status: "failed", errorCode: null, errorMessage })
  if (!quoContactsEnabled() || !quoWebhookConfigured()) {
    return failed("Quo requires an API key, sender number ID and webhook signing key.")
  }
  try {
    const response = await quoRequest("/messages", { from: quoNumberId(), to: [to], content: body })
    const { data } = await response.json().catch(() => ({}))
    if (response.status >= 500) return { ...failed(`Quo returned HTTP ${response.status}. Check Quo before resending.`), status: "unknown" }
    if (!response.ok) return failed(`Quo rejected the request (HTTP ${response.status}).`)
    if (!data?.id) return { ...failed("Quo did not return a message ID. Check Quo before resending."), status: "unknown" }
    const status = data.status || "accepted"
    return {
      sid: data.id, status, errorCode: null,
      errorMessage: ["failed", "undelivered"].includes(status) ? "Quo could not send this message." : null,
    }
  } catch {
    return { ...failed("Quo did not respond. Check the conversation in Quo before resending."), status: "unknown" }
  }
}

export function validQuoSignature(raw, headers, now = Date.now()) {
  if (!quoWebhookConfigured()) return false
  const id = headers.get("webhook-id")
  const timestamp = headers.get("webhook-timestamp")
  const signatures = headers.get("webhook-signature")
  if (!id || !/^\d+$/.test(timestamp || "") || !signatures || Math.abs(now / 1000 - Number(timestamp)) > 300) return false
  const key = Buffer.from(process.env.QUO_WEBHOOK_KEY.slice(6), "base64")
  if (!key.length) return false
  const expected = createHmac("sha256", key).update(`${id}.${timestamp}.`).update(raw).digest()
  return signatures.split(/\s+/).some(entry => {
    const [version, encoded] = entry.split(",")
    if (version !== "v1" || !encoded) return false
    const actual = Buffer.from(encoded, "base64")
    return actual.length === expected.length && timingSafeEqual(actual, expected)
  })
}
