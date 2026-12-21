// An accessory requires separate evidence for this exact TV and accessory model.
export const compatibility = []

export function matchesTv(product, tvModel, records = compatibility) {
  if (!tvModel) return false
  if (product.category === "television") return product.model === tvModel
  return records.some(record =>
    record.tvModel === tvModel && record.productId === product.id &&
    record.accessoryModel === product.model && record.asin === product.asin &&
    record.status === "verified" && Boolean(record.checkedOn) &&
    Array.isArray(record.sources) && record.sources.length > 0 &&
    record.sources.every(url => URL.canParse(url) && new URL(url).protocol === "https:")
  )
}
