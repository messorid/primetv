import { amazonConfig, categories } from "./amazonConfig.js"
import { mountTypes } from "./mounts.js"

const shortLink = /^https:\/\/(?:amzn\.to|link\.amazon)\/[a-zA-Z0-9]+$/

export function validDirectLink({ affiliateUrl, asin }) {
  if (!URL.canParse(affiliateUrl)) return false
  const url = new URL(affiliateUrl)
  const single = (key, value) => url.searchParams.getAll(key).length === 1 && url.searchParams.get(key) === value
  return url.origin === "https://www.amazon.com" && !url.username && !url.password &&
    url.pathname === `/dp/${asin}` && !url.hash && url.href === affiliateUrl &&
    single("tag", amazonConfig.storeId) && single("language", "en_US")
}

// Only general buying guides may use this gate. TV matching still requires isVerified.
export function canShowEditorialMount(product) {
  const review = product?.editorial
  if (review?.approved !== true || !review.reviewedOn || product.active !== true ||
    !mountTypes.includes(product.mountType) || review.mountType !== product.mountType ||
    product.category !== `${product.mountType}-mount` || !product.name || !product.position ||
    !product.listing || !Array.isArray(product.disputed) || !product.description ||
    review.asin !== product.asin || !/^[A-Z0-9]{10}$/.test(product.asin) ||
    review.url !== product.affiliateUrl || !validDirectLink(product)) return false
  const params = new URL(product.affiliateUrl).searchParams
  return params.getAll("linkId").length === 1 && /^[a-f0-9]{32}$/.test(params.get("linkId")) &&
    params.getAll("linkCode").length === 1 && params.get("linkCode") === "ll2"
}

export function isVerified(product) {
  const check = product?.verification
  if (product?.mountType) {
    const specs = product.specifications
    const range = specs?.screenRangeInches
    const patterns = specs?.vesaPatternsMm
    const pair = values => Array.isArray(values) && values.length === 2 &&
      values.every(n => Number.isFinite(n) && n > 0)
    return product.verificationStatus === "verified" && Boolean(check?.checkedOn) &&
      product.model === product.candidateModel && check.model === product.model &&
      check.asin === product.asin && check.directUrl === product.affiliateUrl &&
      check.usVariant === true && check.manualUrl === product.manualUrl &&
      check.manufacturerUrl === product.manufacturerUrl && check.specificationsReviewed === true &&
      [product.manualUrl, product.manufacturerUrl].every(url => URL.canParse(url) && new URL(url).protocol === "https:") &&
      validDirectLink(product) && /^[a-f0-9]{32}$/.test(new URL(product.affiliateUrl).searchParams.get("linkId")) &&
      pair(range) && range[0] <= range[1] && Number.isFinite(specs.maxLoadLbs) && specs.maxLoadLbs > 0 &&
      Array.isArray(patterns) && patterns.length > 0 && patterns.every(pair)
  }
  return product?.verificationStatus === "verified" && Boolean(check?.checkedOn) &&
    check.host === "www.amazon.com" && check.tag === amazonConfig.storeId && check.language === "en_US" &&
    check.asin === product.asin && check.model === product.model &&
    (shortLink.test(product.affiliateUrl) ? check.shortUrl === product.affiliateUrl :
      validDirectLink(product) && check.directUrl === product.affiliateUrl &&
      check.screenInches === product.specifications?.screenInches &&
      check.year === product.specifications?.year && check.usVariant === true && check.available === true)
}

export function canShowProduct(product, environment = process.env.NODE_ENV) {
  if (product?.active !== true) return false
  if (product.mountType) {
    if (!mountTypes.includes(product.mountType) || product.category !== `${product.mountType}-mount` ||
      product.available === false || !isVerified(product)) return false
  } else if (!categories.includes(product.category)) return false
  if (![product.id, product.name, product.brand, product.model, product.description]
    .every(value => typeof value === "string" && value.trim())) return false
  if (!/^[A-Z0-9]{10}$/.test(product.asin)) return false
  if (!shortLink.test(product.affiliateUrl) && !validDirectLink(product)) return false
  if (!Array.isArray(product.sources) || !product.sources.length ||
    !product.sources.every(url => URL.canParse(url) && new URL(url).protocol === "https:")) return false
  if (product.category === "television") {
    const specs = product.specifications
    if (!specs?.display || !specs.resolution || !Array.isArray(specs.vesaMm) || specs.vesaMm.length !== 2 ||
      ![specs.year, specs.screenInches, specs.weightWithoutStandLbs, ...specs.vesaMm]
        .every(value => Number.isFinite(value) && value > 0)) return false
  }
  return isVerified(product) || (environment === "development" && product.verificationStatus === "pending")
}
