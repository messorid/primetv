import { MapPin } from "lucide-react"
import { getRecommendations } from "@/app/lib/affiliates/recommendations"
import Script from "next/script"
import { ButtonLink } from "@/app/components/ui/Section"
import { clickData, trackingScript } from "@/app/lib/affiliates/tracking"
import AmazonProductCard from "@/app/components/affiliates/AmazonProductCard"
import TvGuideIntro from "@/app/components/affiliates/TvGuideIntro"

export default function AmazonRecommendations({ slug, group, intro }) {
  const recommendation = getRecommendations(slug, group)
  if (!recommendation) return null
  const { serviceTitle, serviceDescription, tvModel, items } = recommendation
  if (intro) {
    return <TvGuideIntro slug={slug} tvModel={tvModel} title={serviceTitle}
      tv={items.find(product => product.category === "television")} />
  }

  return (
    <aside data-mount-guide={recommendation.mountType} className="not-prose my-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
      {recommendation.mountType && (
        <style>{`
          @media (max-width: 36rem) {
            article:has(> aside[data-mount-guide]) table {
              min-width: 0;
              table-layout: fixed;
              font-size: .875rem;
              line-height: 1.45;
              overflow-wrap: anywhere;
            }
            article:has(> aside[data-mount-guide]) :is(th, td) {
              padding: .75rem .5rem;
              vertical-align: top;
            }
          }
        `}</style>
      )}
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
        {recommendation.mountType && items.length > 0 && (
          <div className="p-5 sm:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight text-ink">Mounts to compare</h2>
            <p className="mt-3 text-sm leading-relaxed text-body">
              These are editorial selections. Figures come from Amazon US listings and may vary by version.
              We omit figures that conflict with manufacturer documentation.
            </p>
            <p className="mt-3 text-base font-bold text-ink">
              Always confirm your TV&apos;s exact model, VESA pattern, weight, manufacturer requirements, and wall structure before purchasing a mount.
            </p>
          </div>
        )}
        {recommendation.mountType && items.length === 0 && (
          <p className="p-5 text-sm leading-relaxed text-muted">
            As an Amazon Associate I earn from qualifying purchases. This guide currently compares mount designs and contains no paid product links.
          </p>
        )}
        {items.map(product => <AmazonProductCard key={product.id} slug={slug} product={product} />)}
      </prime-guide-actions>
      <Script id="prime-guide-actions" strategy="afterInteractive">{trackingScript}</Script>
    </aside>
  )
}
