import { Tv } from "lucide-react"
import AmazonAffiliateLink from "@/app/components/affiliates/AmazonAffiliateLink"
import AmazonDisclosure from "@/app/components/affiliates/AmazonDisclosure"
import { canShowEditorialMount, isVerified } from "@/app/lib/affiliates/validation"

function listingFacts({ listing, disputed }) {
  const fields = [
    ["size", "TV Size", value => `${value.join("–")} inches`],
    ["capacity", "Listed Load", value => `${value} lb`],
    ["profileInches", "Profile", value => `${value} inches`],
    ["extensionInches", "Extension", value => `${value} inches`],
    ["tiltDegrees", "Tilt", value => `${value}°`],
    ["downTiltDegrees", "Downward Tilt", value => `${value}°`],
    ["maxVesaMm", "Max VESA", value => `${value.join(" × ")} mm`],
    ["studSpacingInches", "Stud Spacing", value => `${value} inches`],
  ]
  return fields.filter(([key]) => listing[key] != null && !disputed.includes(key))
    .map(([key, label, format]) => [label, format(listing[key])])
}

export default function AmazonProductCard({ slug, product }) {
  const { name, model, description, specifications: specs, category, affiliateUrl } = product
  const isTv = category === "television"
  if (product.mountType && !canShowEditorialMount(product)) return null
  const facts = isTv ? [
    ["Screen Size", `${specs.screenInches} inches`],
    ["Display", specs.displayLabel ?? `${specs.resolution} ${specs.display}`],
    ["VESA Pattern", `${specs.vesaMm.join(" × ")} mm`],
    ["Weight Without Stand", `${specs.weightWithoutStandLbs} lbs`],
  ] : product.mountType ? listingFacts(product) : []

  return (
    <section className="border-t border-zinc-200 p-5 sm:p-8">
      <p className="flex items-center gap-2 text-sm font-bold text-muted">
        {isTv && <Tv aria-hidden="true" className="size-4" />}
        {isTv ? "Featured TV" : product.position ?? "Featured accessory"}
      </p>
      <h3 className="mt-2 text-balance text-lg font-bold tracking-tight text-ink md:text-xl">{product.title ?? name}</h3>
      {model && <p className="mt-1 text-sm font-medium text-muted">
        {model}{isTv && ` · ${specs.year} Model`}
        {isTv && specs.nativeRefreshRateHz ? ` · ${specs.nativeRefreshRateHz} Hz native refresh rate` :
          isTv && specs.refreshRateHz && ` · ${specs.refreshRateHz} Hz refresh rate`}
      </p>}
      <p className="mt-4 text-base leading-relaxed text-body">{description}</p>
      {facts.length > 0 && (
        <dl className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-soft p-4 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="flex flex-col justify-between">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mt-1 text-base font-bold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <AmazonDisclosure />
      <AmazonAffiliateLink slug={slug} product={product}
        href={product.mountType || isVerified(product) ? affiliateUrl : null} />
    </section>
  )
}
