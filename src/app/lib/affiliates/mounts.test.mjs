import { test } from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { compile } from "@mdx-js/mdx"
import remarkGfm from "remark-gfm"
import { products } from "./products.js"
import { mounts, mountTypes } from "./mounts.js"
import { validDirectLink, canShowProduct, canShowEditorialMount, isVerified } from "./validation.js"
import { passesMountRequirements, matchesTv } from "./compatibility.js"
import { getRecommendations } from "./recommendations.js"
import { clickData } from "./tracking.js"
import { getPostBySlug } from "../blog.js"

test("mount catalog preserves unique identifiers, category assignments and US links", () => {
  const expected = {
    fixed: ["B00QOQU95K", "B06XDS57JB", "B0CXRGFVBN"],
    tilting: ["B00NKZ5R28", "B07SGZRBQM", "B01N1SSOUC"],
    "full-motion": ["B00SFSU53G", "B073QX1ZMS", "B004LQCX5E"],
    corner: ["B08D2JNZ96", "B07KX7Z4TS", "B07SFWDXBW"],
  }
  for (const key of ["id", "asin"]) assert.equal(new Set(products.map(p => p[key])).size, products.length)
  assert.equal(mounts.length, 12)
  const linkIds = new Set()
  for (const p of mounts) {
    assert.ok(products.includes(p))
    assert.ok(expected[p.mountType].includes(p.asin))
    assert.equal(p.category, p.mountType + "-mount")
    assert.ok(validDirectLink(p))
    const url = new URL(p.affiliateUrl)
    assert.deepEqual(url.searchParams.getAll("tag"), ["primetvnashvi-20"])
    assert.equal(url.searchParams.get("linkCode"), "ll2")
    assert.equal(url.searchParams.getAll("linkId").length, 1)
    assert.match(url.searchParams.get("linkId"), /^[a-f0-9]{32}$/)
    linkIds.add(url.searchParams.get("linkId"))
    assert.equal(matchesTv(p, "65QM6K"), false)
    assert.equal(canShowProduct({ ...p, active: true, model: p.candidateModel }, "development"), false)
  }
  assert.equal(linkIds.size, 12)
  assert.equal(mounts.find(p => p.candidateModel === "MD2380").specifications.maxLoadLbs, null)
})

test("owner review authorizes only the original guide listing, never a TV pairing", () => {
  for (const p of mounts) {
    assert.equal(p.editorial.reviewedOn, "2026-12-23")
    assert.equal(canShowEditorialMount(p), true)
    assert.equal(p.verificationStatus, "pending")
    assert.equal(isVerified(p), false)
    assert.equal(canShowProduct(p, "production"), false)
    assert.equal(passesMountRequirements(p, {}), false)
    assert.equal(matchesTv(p, "65QM6K", [{
      status: "verified", checkedOn: "2026-12-23", productId: p.id, tvModel: "65QM6K",
      asin: p.asin, accessoryModel: p.model, sources: [p.manualUrl],
    }]), false)
    for (const change of [{ active: false }, { editorial: null }, { listing: null },
      { editorial: { ...p.editorial, approved: false } }, { mountType: "other" },
      { affiliateUrl: p.affiliateUrl + "&extra=1" }, { asin: "0000000000" }]) {
      assert.equal(canShowEditorialMount({ ...p, ...change }), false)
    }
  }
  assert.equal(mounts[1].name, "SANUS Fixed TV Wall Mount")
  assert.equal(mounts[1].listing.capacity, null)
  assert.equal(mounts[6].listing.capacity, 110)
  assert.equal(mounts[6].manufacturerReference.maxLoadLbs, 99)
  assert.ok(mounts[6].disputed.includes("capacity"))
  assert.deepEqual(mounts[10].listing.size, [37, 70])
})

for (const type of mountTypes) {
  const slug = `best-${type}-tv-wall-mounts`
  test(`${slug} has three editorial listings and keeps booking when disabled`, async () => {
    const { data, content } = getPostBySlug(slug)
    assert.deepEqual(data.amazon, { enabled: true, group: type })
    assert.ok(existsSync("public" + data.image))
    assert.ok(data.faq.length >= 3)
    assert.equal(content.split("<AmazonRecommendations />").length, 2)
    assert.doesNotMatch(content, /amazon\.com|amzn\.to|link\.amazon/)
    const output = String(await compile(content, { remarkPlugins: [remarkGfm] }))
    assert.match(output, /components.table/)
    assert.match(output, /AmazonRecommendations/)
    for (const enabled of [true, false]) {
      const result = getRecommendations(slug, type, enabled)
      assert.deepEqual(result.items, enabled ? mounts.filter(p => p.mountType === type) : [])
      assert.equal(result.items.length, enabled ? 3 : 0)
      assert.match(result.serviceTitle, /Nashville/)
      const booking = JSON.parse(clickData(slug, result.tvModel))
      assert.equal(booking.event, "blog_book_installation_click")
      assert.deepEqual(booking.params, { article_slug: slug, placement: "article_inline", send_to: "G-QJMH27JB3N" })
    }
    assert.equal(getRecommendations("different", type), null)
  })
}

test("reviewed fixture requires exact documentation, VESA, loads, wall and reach", () => {
  const source = mounts[0]
  const p = { ...source, active: true, model: source.candidateModel, verificationStatus: "verified",
    verification: { checkedOn: "2026-12-23", asin: source.asin, model: source.candidateModel,
      usVariant: true, directUrl: source.affiliateUrl, manualUrl: source.manualUrl,
      manufacturerUrl: source.manufacturerUrl, specificationsReviewed: true } }
  const request = { screenInches: 50, vesaMm: [200, 200], loadLbs: 40, minimumBracketLbs: 60,
    wallMaterial: "wood studs", studSpacingInches: 16, requiredExtensionInches: 0, corner: false }
  assert.ok(passesMountRequirements(p, request))
  for (const key of ["maxLoadLbs", "screenRangeInches", "vesaPatternsMm", "wallMaterials", "studCount"]) {
    assert.equal(passesMountRequirements({ ...p, specifications: { ...p.specifications, [key]: null } }, request), false)
  }
  for (const change of [{ screenInches: 80 }, { vesaMm: [350, 350] }, { loadLbs: 101 }, { minimumBracketLbs: 200 },
    { studSpacingInches: 24 }, { wallMaterial: "drywall" }, { requiredExtensionInches: 10 }, { corner: true }]) {
    assert.equal(passesMountRequirements(p, { ...request, ...change }), false)
  }
  for (const change of [{ manualUrl: null }, { available: false }, { verification: null },
    { verificationStatus: "pending" }, { affiliateUrl: p.affiliateUrl + "&tag=other" }]) {
    assert.equal(canShowProduct({ ...p, ...change }, "production"), false)
  }
  const click = JSON.parse(clickData("best-fixed-tv-wall-mounts", null, p))
  assert.equal(click.event, "amazon_affiliate_click")
  assert.equal(click.params.mount_type, "fixed")
  assert.equal(click.params.asin, p.asin)
  assert.equal(click.params.product_id, p.id)
  assert.equal(click.params.placement, "article_inline")
  assert.equal(click.params.send_to, "G-QJMH27JB3N")
})
