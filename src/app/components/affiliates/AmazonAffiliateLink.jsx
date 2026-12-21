import { ExternalLink } from "lucide-react"
import { clickData } from "@/app/lib/affiliates/tracking"

export default function AmazonAffiliateLink({ slug, href, product, placement }) {
  const label = <>View on Amazon <ExternalLink aria-hidden="true" className="size-4" /></>
  const style = "mt-4 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-ink px-5 text-sm font-bold text-ink"
  if (!href) return <button type="button" className={style} disabled>{label} (Preview)</button>
  return (
    <a href={href} target="_blank" rel="sponsored nofollow noopener"
      className={`${style} transition-colors hover:bg-ink hover:text-white`}
      data-guide-click={clickData(slug, null, product, placement)}>
      {label}
    </a>
  )
}
