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
const tclSlug = "how-to-mount-tcl-qm6k-65-inch"
const tclGroup = "tcl-qm6k-65-tv"

const u7Slug = "how-to-mount-hisense-u7-75-inch"
const u7Group = "hisense-u7-75-tv"
const u7 = products.find(item => item.id === "hisense-u7-75")

test("only the three authorized guides contain both placements for their own model", () => {
  const guides = {
    [slug]: [group, "The Bracket Decision Nobody Mentions in the Shop"],
    [tclSlug]: [tclGroup, "Step 2: Understand the Depth Before You Buy a Bracket"],
    [u7Slug]: [u7Group, "Step 2: Now, About the Depth"],
  }
  const posts = getAllPosts().filter(post => !/^best-(fixed|tilting|full-motion|corner)-tv-wall-mounts$/.test(post.slug))
  assert.deepEqual(posts.filter(post => post.amazon?.enabled).map(post => post.slug).sort(), Object.keys(guides).sort())
  for (const post of posts) {
    const { content } = getPostBySlug(post.slug)
    const guide = guides[post.slug]
    assert.equal(content.split("<AmazonRecommendations").length - 1, guide ? 2 : 0)
    for (const [key] of Object.values(guides)) {
      if (key !== guide?.[0]) assert.equal(getRecommendations(post.slug, key), null)
    }
    if (!guide) {
      assert.equal(post.amazon, undefined)
      continue
    }
    const [key, heading] = guide
    assert.deepEqual(post.amazon, { enabled: true, group: key })
    assert.ok(content.trimStart().startsWith("<AmazonRecommendations intro />"))
    const section = content.split(/^## /m).find(text => text.startsWith(heading))
    assert.ok(section.includes("<AmazonRecommendations />"))
  }
  assert.equal(getRecommendations(slug, undefined), null)
})

test("Hisense direct link preserves the approved URL and requires a reviewed US listing", () => {
  assert.equal(u7.affiliateUrl, "https://www.amazon.com/dp/B0GR9NR9XV?th=1&linkCode=ll2&tag=primetvnashvi-20&linkId=6e20b9abcb596166c582cc2f04ee7446&language=en_US&gaOptInStatus=true&ref_=as_li_ss_tl")
  assert.equal(u7.model, "75U7SG")
  assert.equal(u7.asin, "B0GR9NR9XV")
  const pending = { ...u7, verificationStatus: "pending" }
  assert.equal(canShowProduct(pending, "production"), false)
  assert.equal(canShowProduct(pending, "development"), true)
  const verification = {
    checkedOn: "2026-12-22", directUrl: u7.affiliateUrl, year: 2026, screenInches: 75,
    host: "www.amazon.com", tag: "primetvnashvi-20", language: "en_US",
    asin: "B0GR9NR9XV", model: "75U7SG", available: true, usVariant: true,
  }
  const reviewed = { ...u7, verificationStatus: "verified", verification }
  assert.equal(canShowProduct(reviewed, "production"), true)
  for (const key of Object.keys(verification)) {
    assert.equal(canShowProduct({ ...reviewed, verification: { ...verification, [key]: null } }, "production"), false)
  }
  for (const affiliateUrl of [
    u7.affiliateUrl.replace("https:", "http:"), u7.affiliateUrl.replace(".com/", ".com.example.org/"),
    u7.affiliateUrl.replace("www.", "user@www."), u7.affiliateUrl.replace(u7.asin, tv.asin),
    u7.affiliateUrl.replace("en_US", "es_US"), u7.affiliateUrl.replace("primetvnashvi", "other"),
    u7.affiliateUrl + "&tag=primetvnashvi-20", "invalid",
  ]) {
    assert.equal(canShowProduct({ ...pending, affiliateUrl }, "development"), false)
    assert.equal(canShowProduct({ ...reviewed, affiliateUrl, verification: { ...verification, directUrl: affiliateUrl } }, "production"), false)
  }
  assert.equal(canShowProduct({ ...reviewed, affiliateUrl: u7.affiliateUrl + "&extra=1" }, "production"), false)
})

test("Hisense booking stays available independently of the product", () => {
  const result = getRecommendations(u7Slug, u7Group)
  assert.equal(result.tvModel, "75U7SG")
  assert.equal(result.serviceTitle, "Need help mounting your Hisense U7?")
  assert.deepEqual(result.items, [u7])
  assert.deepEqual(getRecommendations(u7Slug, u7Group, false), { ...result, items: [] })
  assert.equal(canShowProduct({ ...u7, active: false }, "development"), false)
})

test("the TCL card uses the verified US listing and the net weight from TCL", () => {
  const { tvModel, items } = getRecommendations(tclSlug, tclGroup)
  assert.equal(tvModel, "65QM6K")
  assert.equal(items.length, 1)
  const [item] = items
  assert.equal(item.id, "tcl-qm6k-65")
  assert.equal(item.category, "television")
  assert.equal(item.model, tvModel)
  assert.equal(item.asin, "B0DSRSTJ54")
  assert.equal(item.affiliateUrl, "https://link.amazon/B048Dfw02")
  assert.equal(item.verification.tag, "primetvnashvi-20")
  assert.equal(canShowProduct(item, "production"), true)
  assert.deepEqual(item.specifications.vesaMm, [300, 300])
  assert.equal(item.specifications.refreshRateHz, 144)
  assert.equal(item.specifications.weightWithoutStandLbs * 5, 187)
  const { content } = getPostBySlug(tclSlug)
  assert.match(content, /37\.4 lbs × 5 = 187 lbs/)
  assert.doesNotMatch(content, /nothing in between|40 to 60 lb/)
})

test("both GA4 actions distinguish hero from inline on each guide", () => {
  for (const [article, key] of [[slug, group], [tclSlug, tclGroup], [u7Slug, u7Group]]) {
    const { tvModel, items: [product] } = getRecommendations(article, key)
    for (const placement of ["article_hero", "article_inline"]) {
      for (const item of [article === u7Slug ? u7 : product, null]) {
        const { event, params } = JSON.parse(clickData(article, tvModel, item, placement))
        assert.equal(event, item ? "amazon_affiliate_click" : "blog_book_installation_click")
        if (item === u7) {
          assert.equal(params.product_brand, "Hisense")
          assert.equal(params.asin, "B0GR9NR9XV")
          assert.equal(params.product_id, "hisense-u7-75")
        }
        assert.equal(params.article_slug, article)
        assert.equal(params.placement, placement)
        assert.equal(params.send_to, "G-QJMH27JB3N")
        assert.equal(item ? params.product_model : params.tv_model, tvModel)
      }
    }
  }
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
