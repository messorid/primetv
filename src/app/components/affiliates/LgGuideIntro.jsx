import { ButtonLink } from "@/app/components/ui/Section"
import AmazonAffiliateLink from "@/app/components/affiliates/AmazonAffiliateLink"
import { clickData } from "@/app/lib/affiliates/tracking"
import { isVerified } from "@/app/lib/affiliates/validation"

// The photo belongs to the shared post header. Scope the framing to this
// adjacent intro so other uses of the same photo keep their original layout.
export default function LgGuideIntro({ slug, tvModel, title, tv }) {
  return (
    <section className="lg-c6-intro" aria-label="LG C6 installation and shopping">
      <style>{`
        div:has(> div > article > .lg-c6-intro) { padding-top: 1rem; }
        div:has(> article > .lg-c6-intro) > nav { margin-bottom: .5rem; }
        div:has(> article > .lg-c6-intro) > h1 {
          font-size: 1.625rem; line-height: 1.15; margin-bottom: .375rem;
        }
        div:has(> article > .lg-c6-intro) > h1 + p { margin-bottom: .75rem; }
        div:has(+ article > .lg-c6-intro) {
          height: auto; aspect-ratio: 2 / 1; margin-bottom: .75rem;
        }
        div:has(+ article > .lg-c6-intro) > img { object-position: 50% 36.5%; }
        .lg-c6-intro { display: flow-root; }
        .lg-c6-intro + * { clear: both; }
        .lg-c6-intro a, .lg-c6-intro button { margin-top: 0; width: 100%; }
        .lg-c6-intro h2 { display: none; }
        .lg-c6-intro .lg-model { margin-top: .75rem; }
        .lg-c6-intro .lg-notice {
          margin: .25rem 0 .5rem; font-size: .875rem; line-height: 1.3; color: var(--color-muted);
        }
        @media (max-height: 44rem) and (max-width: 41.99rem) {
          div:has(> div > article > .lg-c6-intro) { padding-top: .5rem; }
          div:has(> article > .lg-c6-intro) > h1 { font-size: 1.5rem; }
          div:has(+ article > .lg-c6-intro) { aspect-ratio: 2.2; margin-bottom: .5rem; }
          div:has(+ article > .lg-c6-intro) > img { object-position: 50% 33%; }
        }
        @media (min-width: 42rem) {
          div:has(> div > article > .lg-c6-intro) { padding-top: 2rem; }
          div:has(> article > .lg-c6-intro) > h1 { font-size: 1.875rem; }
          div:has(> article > .lg-c6-intro) > h1 + p { margin-bottom: 1.25rem; }
          div:has(+ article > .lg-c6-intro) {
            float: left; width: 46%; height: 24.5rem; margin: 0 1.75rem 1.5rem 0;
          }
          div:has(+ article > .lg-c6-intro) > img { object-position: 50% 61%; }
          .lg-c6-intro { min-height: 24.5rem; display: grid; align-items: center; }
          .lg-c6-intro h2 { display: block; margin-bottom: 1rem; }
          .lg-c6-intro .lg-model {
            border-top: 1px solid #e4e4e7; margin-top: 1.25rem; padding-top: 1.25rem;
          }
          .lg-c6-intro .lg-notice { margin: .5rem 0 .875rem; line-height: 1.5; }
        }
      `}</style>
      <prime-guide-actions className="block">
        <h2 className="text-balance text-2xl font-extrabold tracking-tight text-ink">{title}</h2>
        <ButtonLink href="/book" prefetch={false} data-guide-click={clickData(slug, tvModel)}>
          Book Installation
        </ButtonLink>
        {tv && (
          <div className="lg-model">
            <p className="text-base font-bold text-ink">{tv.name}</p>
            <p className="lg-notice">As an Amazon Associate I earn from qualifying purchases.</p>
            <AmazonAffiliateLink slug={slug} product={tv} href={isVerified(tv) ? tv.affiliateUrl : null} />
          </div>
        )}
      </prime-guide-actions>
    </section>
  )
}
