import { amazonConfig, categories } from "./amazonConfig.js"

const shortLink = /^https:\/\/(?:amzn\.to|link\.amazon)\/[a-zA-Z0-9]+$/

function validDirectLink({ affiliateUrl, asin }) {
  if (!URL.canParse(affiliateUrl)) return false
  const url = new URL(affiliateUrl)
  const single = (key, value) => url.searchParams.getAll(key).length === 1 && url.searchParams.get(key) === value
  return url.origin === "https://www.amazon.com" && !url.username && !url.password &&
    url.pathname === `/dp/${asin}` && !url.hash && url.href === affiliateUrl &&
    single("tag", amazonConfig.storeId) && single("language", "en_US")
}

export function isVerified(product) {
  const check = product?.verification
  return product?.verificationStatus === "verified" && Boolean(check?.checkedOn) &&
    check.host === "www.amazon.com" && check.tag === amazonConfig.storeId && check.language === "en_US" &&
    check.asin === product.asin && check.model === product.model &&
    (shortLink.test(product.affiliateUrl) ? check.shortUrl === product.affiliateUrl :
      validDirectLink(product) && check.directUrl === product.affiliateUrl &&
      check.screenInches === product.specifications?.screenInches &&
      check.year === product.specifications?.year && check.usVariant === true && check.available === true)
}

export function canShowProduct(product, environment = process.env.NODE_ENV) {
  if (product?.active !== true || !categories.includes(product.category)) return false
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
