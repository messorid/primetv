import { WIZARD_MAX_TVS, WIZARD_MODELS, WIZARD_SIZES } from "./bookingWizard.js"
import { isValidEmail, isValidName, isValidUSPhone, isValidZip, MESSAGES, validate } from "./formValidation.js"
import { INSTALLATION_SERVICE_LABELS } from "./quoteServices.js"

export const QUOTE_SERVICES = [
  { value: "tv", label: "TV mounting" },
  ...Object.entries(INSTALLATION_SERVICE_LABELS).map(([value, label]) => ({ value, label })),
]
export const QUOTE_TV_TYPES = [
  ...WIZARD_MODELS.map(model => model.value === "frame" ? { ...model, desc: "Samsung The Frame or similar" } : model),
  { value: "mixed", label: "Standard and Frame TVs" },
  { value: "unsure", label: "Not sure" },
]
export const QUOTE_TV_SIZES = [
  ...WIZARD_SIZES,
  { value: "mixed", label: "Different sizes" },
]
export const QUOTE_TV_QUANTITIES = Array.from({ length: WIZARD_MAX_TVS }, (_, index) => String(index + 1))

const clean = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : ""

export function validateQuoteStep(step, draft) {
  if (step === 0) {
    const service = QUOTE_SERVICES.some(option => option.value === draft.service)
    if (draft.service !== "tv") return validate([
      ["service", service, MESSAGES.choose("a service")],
      ["notes", draft.service !== "other" || clean(draft.notes, 1000).length >= 3, "Tell us what you need installed."],
    ])
    const quantity = Number(draft.quantity)
    return validate([
      ["quantity", QUOTE_TV_QUANTITIES.includes(draft.quantity), "Select the number of TVs."],
      ["type", QUOTE_TV_TYPES.some(option => option.value === draft.type) && (quantity !== 1 || draft.type !== "mixed"), MESSAGES.choose("a TV type")],
      ["size", QUOTE_TV_SIZES.some(option => option.value === draft.size) && (quantity !== 1 || draft.size !== "mixed"), MESSAGES.choose("a TV size")],
    ])
  }
  const location = clean(draft.location, 100)
  const email = clean(draft.email, 160)
  return validate([
    ["location", isValidZip(location) || (location.length >= 2 && /\p{L}{2}/u.test(location)), "Enter your ZIP code or city, like 37209 or Franklin."],
    ["name", isValidName(clean(draft.name, 120)), MESSAGES.name],
    ["phone", isValidUSPhone(clean(draft.phone, 40)), MESSAGES.phone],
    ["email", (draft.service === "tv" && !email) || isValidEmail(email), MESSAGES.email],
  ])
}

export function prepareQuickQuote(draft) {
  if (!draft || typeof draft !== "object") return { step: 0, errors: { service: MESSAGES.choose("a service") } }
  for (const step of [0, 1]) {
    const errors = validateQuoteStep(step, draft)
    if (Object.keys(errors).length) return { step, errors }
  }
  const location = clean(draft.location, 100)
  const contact = {
    zip: isValidZip(location) ? location : "",
    address: isValidZip(location) ? "" : location,
    name: clean(draft.name, 120),
    phone: clean(draft.phone, 40),
    email: clean(draft.email, 160),
  }
  const notes = clean(draft.notes, 1000)
  if (draft.service !== "tv") return {
    endpoint: "/api/installation-quote",
    payload: { service: draft.service, answers: { description: notes }, contact },
  }
  const service = `TV Mounting · ${Number(draft.quantity)} ${Number(draft.quantity) === 1 ? "TV" : "TVs"}`
  const tvSize = QUOTE_TV_SIZES.find(option => option.value === draft.size).label
  const type = QUOTE_TV_TYPES.find(option => option.value === draft.type).label
  return {
    endpoint: "/api/quote",
    payload: { ...contact, service, tvSize, notes: [`TV type: ${type}`, notes].filter(Boolean).join("\n") },
  }
}
