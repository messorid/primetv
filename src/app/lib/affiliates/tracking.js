const measurementId = "G-QJMH27JB3N"

export function clickData(slug, tvModel, product, placement = "article_inline") {
  const common = { article_slug: slug, placement, send_to: measurementId }
  return JSON.stringify(product ? {
    event: "amazon_affiliate_click",
    params: {
      ...common, product_id: product.id, product_model: product.model,
      ...(product.trackBrand ? { product_brand: product.brand } : {}),
      ...(product.mountType ? { mount_type: product.mountType } : {}),
      product_category: product.category, asin: product.asin, affiliate_network: "amazon_us",
    },
  } : {
    event: "blog_book_installation_click",
    params: { ...common, tv_model: tvModel },
  })
}

// A client import in the shared [slug] route ships to every article. Only the
// opted-in block emits this static script. Link data stays in React-escaped HTML.
// Custom elements also upgrade after client navigation, without document listeners.
export const trackingScript = `
  if (!customElements.get("prime-guide-actions")) {
    customElements.define("prime-guide-actions", class extends HTMLElement {
      connectedCallback() { this.addEventListener("click", this) }
      disconnectedCallback() { this.removeEventListener("click", this) }
      handleEvent(e) {
        const link = e.target.closest("a[data-guide-click]")
        if (!link || !this.contains(link)) return
        try {
          const { event, params } = JSON.parse(link.dataset.guideClick)
          if (!window["ga-disable-" + params.send_to]) window.gtag?.("event", event, params)
        } catch {
          // The link must still work if analytics is unavailable.
        }
      }
    })
  }
`
