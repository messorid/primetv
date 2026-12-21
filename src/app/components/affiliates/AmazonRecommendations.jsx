import { MapPin } from "lucide-react"
import { getRecommendations } from "@/app/lib/affiliates/recommendations"
import Script from "next/script"
import { ButtonLink } from "@/app/components/ui/Section"
import { clickData, trackingScript } from "@/app/lib/affiliates/tracking"
import AmazonProductCard from "@/app/components/affiliates/AmazonProductCard"
import LgGuideIntro from "@/app/components/affiliates/LgGuideIntro"

export default function AmazonRecommendations({ slug, group, intro }) {
  const recommendation = getRecommendations(slug, group)
  if (!recommendation) return null
  const { serviceTitle, serviceDescription, tvModel, items } = recommendation
  if (intro) {
    if (group !== "lg-c6-65-tv") return null
    return <LgGuideIntro slug={slug} tvModel={tvModel} title={serviceTitle}
      tv={items.find(product => product.category === "television")} />
  }

  return (
    <aside className="not-prose my-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      <prime-guide-actions className="block">
        <section className="bg-soft p-5 sm:p-8">
          <div className="flex items-start gap-3">
            <MapPin aria-hidden="true" className="mt-1 size-6 shrink-0 text-brand-dark" />
            <h3 className="text-2xl font-extrabold tracking-tight text-ink">{serviceTitle}</h3>
          </div>
          <p className="mt-3 text-[17px] leading-relaxed text-body">{serviceDescription}</p>
          <ButtonLink href="/book" className="mt-5 w-full sm:w-auto" prefetch={false}
            data-guide-click={clickData(slug, tvModel)}>
            Book Installation
          </ButtonLink>
        </section>
        {items.map(product => <AmazonProductCard key={product.id} slug={slug} product={product} />)}
      </prime-guide-actions>
      <Script id="prime-guide-actions" strategy="afterInteractive">{trackingScript}</Script>
    </aside>
  )
}
