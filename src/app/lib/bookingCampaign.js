const FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "utm_id"]
const STORAGE_KEY = "primetv-booking-campaign"

export function cleanBookingCampaign(value) {
  const campaign = {}
  for (const field of FIELDS) {
    const text = value?.[field]
    if (typeof text === "string" && text.trim()) campaign[field] = text.trim().slice(0, 200)
  }
  return Object.keys(campaign).length ? campaign : null
}

export function readBookingCampaign() {
  const query = new URLSearchParams(window.location.search)
  const campaign = cleanBookingCampaign(Object.fromEntries(query))
  try {
    if (campaign) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(campaign))
    else return cleanBookingCampaign(JSON.parse(window.sessionStorage.getItem(STORAGE_KEY)))
  } catch {
    // The current landing URL still works when storage is disabled.
  }
  return campaign
}
