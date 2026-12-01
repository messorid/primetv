import { cleanBookingCampaign } from "./bookingCampaign.js"
import { isValidEmail, isValidName, isValidUSPhone, isValidZip, MESSAGES, validate } from "./formValidation.js"
import { CABLE_RUN_PRICE, priceHintForSize } from "./tvSizes.js"

const sizes = [
  ["small", "42″ and under", 42],
  ["medium", "43–55″", 55],
  ["large", "56–69″", 69],
  ["70-to-75", "70–75″", 75],
  ["80-to-85", "80–85″", 85],
  ["100", "100″", 100],
  ["other", "Other size", 0],
  ["unsure", "Not sure", 0],
]
export const WIZARD_MODELS = [
  { value: "standard", label: "Standard TV" },
  { value: "frame", label: "Frame TV", desc: "Samsung The Frame or a similar picture-frame TV" },
]
export const WIZARD_SIZES = sizes.map(([value, label, priceSize]) => {
  const hint = priceHintForSize(priceSize)
  return { value, label, amount: Number(hint.match(/\$(\d+)/)?.[1]) || null }
})
export const WIZARD_MOUNTS = [
  "I have a mount", "Fixed mount", "Tilting mount", "Full-motion mount", "Not sure",
]
const FRAME_MOUNTS = ["I have a mount", "I need a Frame TV mount", "Not sure"]
export const wizardMounts = model => model === "frame" ? FRAME_MOUNTS : WIZARD_MOUNTS
const DRYWALL = "Drywall"
export const WIZARD_WALLS = [DRYWALL, "Brick / Stone", "Concrete", "Tile", "Metal / Steel", "Not sure"]
export const WIZARD_CABLES = [
  { value: "visible", label: "Keep wires visible", desc: "Included", amount: 0 },
  { value: "raceway", label: "Hide wires with a surface raceway", desc: "+$40 per cable run", amount: 40, quantityLabel: "Number of cable runs" },
  { value: "drywall-routing", label: "In-wall cable routing", desc: `+$${CABLE_RUN_PRICE} per run. Two openings to pass cables behind the wall. Drywall only.`, amount: CABLE_RUN_PRICE, quantityLabel: "Number of cable runs", drywallOnly: true },
  { value: "in-wall-kit", label: "In-wall cable concealment kit", desc: "+$250 per kit, installation included. Available for Frame TVs.", amount: 250, quantityLabel: "Number of kits" },
  { value: "unsure", label: "Not sure", desc: "Price to confirm", amount: null },
]
export const wizardCableOption = value => WIZARD_CABLES.find(option => option.value === value)
export const wizardCableRunLimit = (option, tvs) => option?.drywallOnly
  ? tvs.filter(tv => tv?.wall === DRYWALL).length
  : tvs.length

export function bookingWireSummary(tvs) {
  const service = Array.isArray(tvs) ? tvs[0]?.wireService : undefined
  const option = wizardCableOption(service?.option)
  if (!option || option.amount === 0) return ""
  if (option.amount === null) return "Wire concealment to confirm"
  const quantity = service.quantity
  return Number.isInteger(quantity) && quantity > 0 && quantity <= WIZARD_MAX_TVS
    ? `${option.label} × ${quantity} (+$${option.amount * quantity})`
    : ""
}
export const WIZARD_EXTRAS = ["Soundbar mounting", "Remove an existing TV", "Mount above a fireplace"]
export const WIZARD_MAX_TVS = 100

const nashvilleDate = new Intl.DateTimeFormat("en-CA", {
  year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Chicago",
})
export function nashvilleToday(now = new Date()) {
  return nashvilleDate.format(now)
}

const text = (value, limit = 120) => typeof value === "string" ? value.trim().slice(0, limit) : ""
const isSlot = value => /^(?:7|8|9|10|11):(?:00|30) AM$|^(?:12|[1-7]):(?:00|30) PM$|^8:00 PM$/.test(value)
const isDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value)
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value && value >= nashvilleToday()
}

function tvChecks(step, tv, index) {
  if (step === 0) {
    if (!WIZARD_MODELS.some(model => model.value === tv?.model)) {
      return [[`model-${index}`, false, `Choose the type of TV ${index + 1}.`]]
    }
    return [[`size-${index}`, WIZARD_SIZES.some(item => item.value === tv.size), `Choose a size for TV ${index + 1}.`]]
  }
  return [
    [`mount-${index}`, wizardMounts(tv?.model).includes(tv?.mount), `Choose a mount option for TV ${index + 1}.`],
    [`wall-${index}`, WIZARD_WALLS.includes(tv?.wall), `Choose a wall type for TV ${index + 1}.`],
  ]
}

export function validateWizardStep(step, draft, tvIndex) {
  const items = Array.isArray(draft.tvs) ? draft.tvs : []
  if (step < 2) {
    if (!items.length || items.length > WIZARD_MAX_TVS) return { tvs: `Enter a quantity from 1 to ${WIZARD_MAX_TVS}.` }
    return validate(tvIndex === undefined
      ? items.flatMap((tv, index) => tvChecks(step, tv, index))
      : tvChecks(step, items[tvIndex], tvIndex))
  }
  if (step === 2) {
    const option = wizardCableOption(draft.cables)
    const maxRuns = wizardCableRunLimit(option, items)
    const available = !option?.drywallOnly || maxRuns > 0
    return validate([
      ["cables", Boolean(option) && available, available ? "Choose a wire option." : "In-wall cable routing requires a TV on drywall. Choose another wire option or edit your wall type."],
      ["runs", !available || !option?.quantityLabel || (Number.isInteger(draft.runs) && draft.runs >= 1 && draft.runs <= maxRuns), `Choose the ${option?.quantityLabel?.toLowerCase()}.`],
    ])
  }
  if (step === 3) return validate([
    ["street", text(draft.address?.street).length >= 3, "Enter the street address."],
    ["city", text(draft.address?.city).length >= 2, "Enter the city."],
    ["state", /^[A-Z]{2}$/.test(draft.address?.state || ""), "Enter the two-letter state."],
    ["zip", isValidZip(draft.address?.zip), MESSAGES.zip],
    ["date", isDate(draft.date), "Choose an upcoming installation date."],
    ["time", isSlot(draft.time), "Choose a time."],
  ])
  return validate([
    ["firstName", isValidName(draft.info?.firstName), "Enter your first name."],
    ["lastName", isValidName(draft.info?.lastName), "Enter your last name."],
    ["phone", isValidUSPhone(draft.info?.phone), MESSAGES.phone],
    ["email", isValidEmail(draft.info?.email), MESSAGES.email],
    ["agreed", draft.info?.agreed === true, "Accept the terms to continue."],
  ])
}

export function estimateBooking(draft) {
  const quoted = draft.tvs.map(tv => tv.model === "frame" ? null : WIZARD_SIZES.find(size => size.value === tv.size))
  const option = wizardCableOption(draft.cables)
  const validRuns = Number.isInteger(draft.runs) && draft.runs >= 1 && draft.runs <= wizardCableRunLimit(option, draft.tvs)
  const cable = option?.amount && validRuns ? option.amount * draft.runs : 0
  const confirm = draft.tvs.some((tv, index) =>
    tv.model === "frame" || (tv.size && quoted[index]?.amount == null) || (tv.mount && tv.mount !== WIZARD_MOUNTS[0]) ||
    (tv.wall && tv.wall !== WIZARD_WALLS[0]),
  ) || (option?.amount === null || (Boolean(option?.quantityLabel) && !validRuns)) || draft.extras.length > 0
  return { amount: quoted.reduce((total, item) => total + (item?.amount ?? 0), cable), cable, confirm }
}

export function prepareWizardBooking(draft) {
  if (!draft || typeof draft !== "object") return { errors: { tvs: "Choose your TV setup." } }
  for (let step = 0; step < 5; step++) {
    const errors = validateWizardStep(step, draft)
    if (Object.keys(errors).length) return { step, errors }
  }
  const extras = WIZARD_EXTRAS.filter(extra => Array.isArray(draft.extras) && draft.extras.includes(extra))
  const option = wizardCableOption(draft.cables)
  const cableQuantity = option.quantityLabel ? draft.runs : 0
  const wireNote = option.amount === 0 ? "" : `Wires: ${option.label}${cableQuantity ? ` × ${cableQuantity}` : ""}`
  const notes = [wireNote, ...extras].filter(Boolean)
  return { booking: {
    bookingMode: "standard",
    tvs: draft.tvs.map((tv, index) => ({
      model: tv.model,
      size: WIZARD_SIZES.find(size => size.value === tv.size).label,
      measurements: tv.model === "frame" ? text(tv.measurements) : "",
      wallType: tv.wall,
      comments: [`Mount: ${tv.mount}`, ...(index === 0 ? notes : [])].join(" · "),
      ...(index === 0 && option.amount !== 0 ? { wireService: { option: option.value, quantity: cableQuantity } } : {}),
    })),
    // Older records use this count for the $70 service. Other choices travel with the TV details.
    cableConcealment: option.drywallOnly ? cableQuantity : 0,
    address: {
      zip: text(draft.address.zip), street: text(draft.address.street), apt: text(draft.address.apt),
      city: text(draft.address.city), state: text(draft.address.state),
    },
    date: draft.date,
    timePreference: draft.time,
    info: {
      firstName: text(draft.info.firstName), lastName: text(draft.info.lastName),
      phone: text(draft.info.phone, 32), email: text(draft.info.email, 254),
      payment: "", referral: text(draft.info.referral, 32), agreed: true, smsConsent: draft.info.smsConsent === true,
    },
    campaign: cleanBookingCampaign(draft.campaign),
  } }
}
