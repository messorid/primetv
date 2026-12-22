import { ButtonLink } from "@/app/components/ui/Section"
import AmazonAffiliateLink from "@/app/components/affiliates/AmazonAffiliateLink"
import { clickData } from "@/app/lib/affiliates/tracking"
import { isVerified } from "@/app/lib/affiliates/validation"

// The photo belongs to the shared post header. Scope the framing to this
// adjacent intro so other uses of the same photo keep their original layout.
export default function TvGuideIntro({ slug, tvModel, title, tv }) {
  return (
    <section className="tv-guide-intro" data-model={tvModel} aria-label={`${tvModel} installation and shopping`}>
      <style>{`
        div:has(> div > article > .tv-guide-intro) { padding-top: 1rem; }
        div:has(> article > .tv-guide-intro) > nav { margin-bottom: .5rem; }
        div:has(> article > .tv-guide-intro) > h1 {
          font-size: 1.625rem; line-height: 1.15; margin-bottom: .375rem;
        }
        div:has(> article > .tv-guide-intro) > h1 + p { margin-bottom: .75rem; }
        div:has(+ article > .tv-guide-intro) {
          height: auto; aspect-ratio: 2 / 1; margin-bottom: .75rem;
        }
        div:has(+ article > .tv-guide-intro) > img { object-position: 50% 36.5%; }
        .tv-guide-intro { display: flow-root; }
        .tv-guide-intro + * { clear: both; }
        .tv-guide-intro a, .tv-guide-intro button { margin-top: 0; width: 100%; }
        .tv-guide-intro h2 { display: none; }
        .tv-guide-intro .guide-model { margin-top: .75rem; }
        .tv-guide-intro .guide-notice {
          margin: .25rem 0 .5rem; font-size: .875rem; line-height: 1.3; color: var(--color-muted);
        }
        @media (max-height: 44rem) and (max-width: 41.99rem) {
          div:has(> div > article > .tv-guide-intro) { padding-top: .5rem; }
          div:has(> article > .tv-guide-intro) > h1 { font-size: 1.5rem; }
          div:has(+ article > .tv-guide-intro) { aspect-ratio: 2.2; margin-bottom: .5rem; }
          div:has(+ article > .tv-guide-intro) > img { object-position: 50% 33%; }
        }
        @media (min-width: 42rem) {
          div:has(> div > article > .tv-guide-intro) { padding-top: 2rem; }
          div:has(> article > .tv-guide-intro) > h1 { font-size: 1.875rem; }
          div:has(> article > .tv-guide-intro) > h1 + p { margin-bottom: 1.25rem; }
          div:has(+ article > .tv-guide-intro) {
            float: left; width: 46%; height: 24.5rem; margin: 0 1.75rem 1.5rem 0;
          }
          div:has(+ article > .tv-guide-intro) > img { object-position: 50% 61%; }
          .tv-guide-intro { min-height: 24.5rem; display: grid; align-items: center; }
          .tv-guide-intro h2 { display: block; margin-bottom: 1rem; }
          .tv-guide-intro .guide-model {
            border-top: 1px solid #e4e4e7; margin-top: 1.25rem; padding-top: 1.25rem;
          }
          .tv-guide-intro .guide-notice { margin: .5rem 0 .875rem; line-height: 1.5; }
        }
        div:has(+ article > .tv-guide-intro[data-model="65QM6K"]) > img { object-position: 50% 39%; }
        @media (max-width: 41.99rem) {
          .tv-guide-intro[data-model="65QM6K"] .guide-model > p:first-child {
            font-size: .9375rem; letter-spacing: -.02em;
          }
        }
      `}</style>
      {tvModel === "75U7SG" && <style>{`
        div:has(+ article > .tv-guide-intro[data-model="75U7SG"]) > img {
          object-position: 50% 12%;
        }
        @media (min-width: 42rem) {
          div:has(+ article > .tv-guide-intro[data-model="75U7SG"]) > img {
            object-position: center top;
            transform-origin: 46% top;
            transform: scale(1.45);
          }
        }
      `}</style>}
      <prime-guide-actions className="block">
        <h2 className="text-balance text-2xl font-extrabold tracking-tight text-ink">{title}</h2>
        <ButtonLink href="/book" prefetch={false} data-guide-click={clickData(slug, tvModel, null, "article_hero")}>
          Book Installation
        </ButtonLink>
        {tv && (
          <div className="guide-model">
            <p className="text-base font-bold text-ink">{tv.title ?? tv.name}</p>
            <p className="guide-notice">As an Amazon Associate I earn from qualifying purchases.</p>
            <AmazonAffiliateLink slug={slug} product={tv} placement="article_hero" href={isVerified(tv) ? tv.affiliateUrl : null} />
          </div>
        )}
      </prime-guide-actions>
    </section>
  )
}
