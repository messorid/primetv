import { canShowProduct } from "./validation.js"

// A shortlist filter only. A pass still requires a documented model-specific
// match, a structural assessment and a clearance check at the installation site.
export function passesMountRequirements(mount, requirements) {
  if (!mount?.mountType || !canShowProduct(mount, "production") || !requirements) return false
  const { screenInches, vesaMm, loadLbs, minimumBracketLbs, wallMaterial,
    studSpacingInches, requiredExtensionInches, corner } = requirements
  const s = mount.specifications
  const [min, max] = s.screenRangeInches
  if (![screenInches, loadLbs, minimumBracketLbs].every(v => Number.isFinite(v) && v > 0) ||
    screenInches < min || screenInches > max || Math.max(loadLbs, minimumBracketLbs) > s.maxLoadLbs ||
    !Array.isArray(vesaMm) || vesaMm.length !== 2 ||
    !s.vesaPatternsMm.some(([w, h]) => w === vesaMm[0] && h === vesaMm[1]) ||
    !s.wallMaterials?.includes(wallMaterial) || typeof corner !== "boolean" ||
    (corner && s.cornerCapable !== true)) return false
  if (wallMaterial.endsWith("studs")) {
    if (!s.studCount) return false
    if (s.studCount === 2) {
      const [low, high] = s.studSpacingRangeInches ?? []
      if (!Number.isFinite(studSpacingInches) || !(s.studSpacingInches?.includes(studSpacingInches) ||
        (studSpacingInches >= low && studSpacingInches <= high))) return false
    }
  }
  return Number.isFinite(requiredExtensionInches) && requiredExtensionInches >= 0 &&
    (requiredExtensionInches === 0 || requiredExtensionInches <= s.maxExtensionInches)
}

// An accessory requires separate evidence for this exact TV and accessory model.
export const compatibility = []

export function matchesTv(product, tvModel, records = compatibility) {
  if (!tvModel) return false
  if (product.category === "television") return product.model === tvModel
  if (product.mountType && !canShowProduct(product, "production")) return false
  return records.some(record =>
    record.tvModel === tvModel && record.productId === product.id &&
    record.accessoryModel === product.model && record.asin === product.asin &&
    record.status === "verified" && Boolean(record.checkedOn) &&
    Array.isArray(record.sources) && record.sources.length > 0 &&
    record.sources.every(url => URL.canParse(url) && new URL(url).protocol === "https:")
  )
}
