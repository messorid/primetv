import { codeFor, getSeries, HOW_TO_GUIDES } from "../tvModels.js"
import { amazonConfig } from "./amazonConfig.js"
import { products } from "./products.js"
import { matchesTv } from "./compatibility.js"
import { canShowProduct } from "./validation.js"

const groups = {
  "lg-c6-65-tv": {
    slug: "how-to-mount-lg-oled-c6-65-inch",
    productIds: ["lg-c6-oled-65"],
    serviceTitle: "Need help mounting your LG C6?",
    serviceDescription: "We provide professional OLED TV mounting throughout Nashville and Middle Tennessee. Send us your TV model and a photo of your wall, and we'll help you choose the right mount and plan your installation.",
  },
  "tcl-qm6k-65-tv": {
    slug: "how-to-mount-tcl-qm6k-65-inch",
    tvModel: "65QM6K",
    productIds: ["tcl-qm6k-65"],
    serviceTitle: "Need help mounting your TCL QM6K?",
    serviceDescription: "We provide professional TCL TV mounting throughout Nashville and Middle Tennessee. Send us your TV model and a photo of your wall, and we'll help you plan your installation and choose the right mounting setup.",
  },
  "hisense-u7-75-tv": {
    slug: "how-to-mount-hisense-u7-75-inch",
    tvModel: "75U7SG",
    productIds: ["hisense-u7-75"],
    affiliateEnabled: true,
    serviceTitle: "Need help mounting your Hisense U7?",
    serviceDescription: "We provide professional Hisense TV mounting throughout Nashville and Middle Tennessee. Send us your TV model and a photo of your wall, and we'll help you plan the mounting height, cable placement and installation.",
  },
}

export function getRecommendations(slug, group, enabled = amazonConfig.enabled) {
  const entry = groups[group]
  if (!entry || entry.slug !== slug) return null
  const guide = HOW_TO_GUIDES.find(item => item.slug === slug)
  const series = guide && getSeries(guide.seriesId)
  // Some series in the shared installation catalog have no size-specific code.
  const tvModel = series && (codeFor(series, guide.size) ?? entry.tvModel)
  if (!tvModel || (entry.tvModel && entry.tvModel !== tvModel)) return null

  const items = enabled === true && entry.affiliateEnabled !== false ? entry.productIds
    .map(id => products.find(product => product.id === id))
    .filter(product => canShowProduct(product) && matchesTv(product, tvModel)) : []
  return { ...entry, tvModel, items }
}
