import { test } from "node:test"
import assert from "node:assert/strict"
import { getAllPosts, getPostBySlug } from "../blog.js"
import { products } from "./products.js"
import { getRecommendations } from "./recommendations.js"
import { matchesTv } from "./compatibility.js"
import { canShowProduct, isVerified } from "./validation.js"
import { runInNewContext } from "node:vm"
import { clickData, trackingScript } from "./tracking.js"

const slug = "how-to-mount-lg-oled-c6-65-inch"
const group = "lg-c6-65-tv"
const tv = products.find(item => item.id === "lg-c6-oled-65")

test("only the LG guide has quick actions under the photo and a full card before Step 1", () => {
  for (const post of getAllPosts()) {
    const { content } = getPostBySlug(post.slug)
    const tags = content.match(/<AmazonRecommendations\b/g) || []
    assert.equal(tags.length, post.slug === slug ? 2 : 0)
    if (post.slug === slug) {
      assert.deepEqual(post.amazon, { enabled: true, group })
      assert.match(content.trimStart(), /^<AmazonRecommendations intro \/>/)
      assert.match(content, /full-motion arm[^]*<AmazonRecommendations \/>[^]*## Step 1: Find and Confirm Two Studs/)
    } else {
      assert.equal(post.amazon, undefined)
      assert.equal(getRecommendations(post.slug, group), null)
    }
  }
  assert.equal(getRecommendations(slug, undefined), null)
})

test("the service CTA survives the system and product switches", () => {
  const result = getRecommendations(slug, group)
  assert.equal(result.tvModel, "OLED65C6PUA")
  assert.deepEqual(result.items, [tv])
  assert.deepEqual(getRecommendations(slug, group, false), { ...result, items: [] })
  const active = tv.active
  try {
    tv.active = false
    assert.deepEqual(getRecommendations(slug, group), { ...result, items: [] })
  } finally {
    tv.active = active
  }
})

test("pending products have an inert development preview and fail closed in production", () => {
  const pending = { ...tv, verificationStatus: "pending", verification: undefined }
  assert.equal(isVerified(pending), false)
  assert.equal(canShowProduct(pending, "development"), true)
  assert.equal(canShowProduct(pending, "production"), false)
  assert.equal(canShowProduct({ ...pending, active: false }, "development"), false)
})

test("only the reviewed short link and exact product can go live", () => {
  assert.equal(tv.affiliateUrl, "https://link.amazon/B0880dHeG")
  assert.equal(canShowProduct(tv, "production"), true)
  assert.equal(canShowProduct({ ...tv, verification: { ...tv.verification, language: "es_US" } }, "production"), false)
  const untrusted = tv.affiliateUrl.replace("link.amazon", "link.amazon.example.org")
  assert.equal(canShowProduct({ ...tv, affiliateUrl: untrusted, verification: { ...tv.verification, shortUrl: untrusted } }, "production"), false)
  for (const change of [
    { asin: "" }, { asin: tv.asin.toLowerCase() }, { affiliateUrl: "" },
    { affiliateUrl: tv.affiliateUrl + "?utm_source=test" }, { category: "unknown" },
    { model: "" }, { sources: [] }, { specifications: {} }, { verificationStatus: "needs-review" },
    ...["asin", "model", "shortUrl", "tag", "host", "checkedOn"].map(key =>
      ({ verification: { ...tv.verification, [key]: "" } })),
  ]) assert.equal(canShowProduct({ ...tv, ...change }, "production"), false)
})

test("TV identity and documented accessory compatibility are independent", () => {
  assert.equal(matchesTv(tv, tv.model), true)
  assert.equal(matchesTv(tv, "different"), false)
  const fixture = { category: "fixed-mount", id: "test", model: "test", asin: "test" }
  const match = { tvModel: tv.model, productId: fixture.id, accessoryModel: fixture.model,
    asin: fixture.asin, status: "verified", sources: ["https://example.org/"], checkedOn: "2026-12-21" }
  assert.equal(matchesTv(fixture, tv.model), false)
  assert.equal(matchesTv(fixture, tv.model, [match]), true)
  for (const change of [{ tvModel: "" }, { accessoryModel: "" }, { asin: "" }, { sources: [] },
    { checkedOn: "" }, { status: "pending" }]) {
    assert.equal(matchesTv(fixture, tv.model, [{ ...match, ...change }]), false)
  }
})

test("one GA4-only event per action with no customer data or link parameters", () => {
  const calls = []
  const common = { article_slug: slug, placement: "article_inline", send_to: "G-QJMH27JB3N" }
  const window = { gtag: (...args) => calls.push(args) }
  let component
  const customElements = {
    get: () => component,
    define: (name, element) => { component = element },
  }
  runInNewContext(trackingScript, { window, customElements, HTMLElement: class {} })
  const block = new component()
  block.contains = () => true
  const click = product => {
    const link = { dataset: { guideClick: clickData(slug, tv.model, product) } }
    block.handleEvent({ target: { closest: () => link } })
  }
  click(tv)
  click()
  window["ga-disable-G-QJMH27JB3N"] = true
  click()
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [
    ["event", "amazon_affiliate_click", { ...common, product_id: "lg-c6-oled-65",
      product_model: "OLED65C6PUA", product_category: "television", asin: "B0GRK5D3RW", affiliate_network: "amazon_us" }],
    ["event", "blog_book_installation_click", { ...common, tv_model: "OLED65C6PUA" }],
  ])
  window["ga-disable-G-QJMH27JB3N"] = false
  window.gtag = () => { throw new Error("blocked") }
  assert.doesNotThrow(() => click(tv))
  delete window.gtag
  assert.doesNotThrow(() => click())
})
