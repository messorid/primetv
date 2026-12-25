import Image from "next/image"
import Link from "next/link"
import { ArrowRight, ShieldCheck, Star, Wrench } from "lucide-react"
import BlackFridayHero from "./BlackFridayHero"
import { BLACK_FRIDAY_ON } from "../lib/blackFriday"
import { PHOTOS } from "../lib/photos"

export default function HeroSection() {
  if (BLACK_FRIDAY_ON) return <BlackFridayHero><HeroProof /></BlackFridayHero>

  const photo = PHOTOS.theaterTvSurround

  return (
    <section aria-labelledby="hero-title" className="w-full">
      <div className="relative flex min-h-[540px] w-full items-center justify-center overflow-hidden bg-[#0B0B0C] px-4 py-16 text-white sm:min-h-[600px] sm:px-6 sm:py-20 lg:min-h-[660px] lg:py-24">
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          preload
          sizes="100vw"
          className="object-cover object-center"
        />

        {/* Dark gradient overlay for crisp text contrast over the photo */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/75 via-black/60 to-black/80"
        />

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/45 px-4 py-1.5 text-xs font-semibold tracking-wide text-white backdrop-blur-sm sm:text-sm">
            <span className="inline-flex items-center gap-0.5 text-amber-400" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
              ))}
            </span>
            <span>5-Star Rated Service</span>
          </div>

          <h1
            id="hero-title"
            className="mt-6 max-w-3xl text-balance text-[clamp(2.3rem,7.5vw,4rem)] leading-[1.02] font-black tracking-tight text-white"
          >
            TV mounting in Nashville
          </h1>

          <p className="mt-5 max-w-xl text-pretty text-base leading-relaxed text-zinc-200 sm:text-lg">
            We mount standard and Frame TVs, install multiple TVs in one visit, and hide cables for a clean finish.
          </p>

          <p className="mt-4 flex flex-wrap items-baseline justify-center gap-x-2 text-sm text-zinc-300">
            <strong className="text-xl font-extrabold text-white">From $110 per TV</strong>
            <span>for standard mounting</span>
          </p>

          <div className="mt-8 flex w-full max-w-xs flex-col items-center justify-center gap-3 sm:max-w-none sm:flex-row sm:gap-4">
            <Link
              href="/book"
              className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-lg bg-brand px-7 text-base font-bold text-white shadow-lg shadow-black/30 transition-colors hover:bg-brand-dark sm:w-auto"
            >
              Book online <ArrowRight aria-hidden="true" size={16} />
            </Link>
            <Link
              href="/quick-quote"
              className="inline-flex min-h-[50px] w-full items-center justify-center rounded-lg border border-white/40 bg-black/40 px-7 text-base font-bold text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white/15 sm:w-auto"
            >
              Free quote
            </Link>
          </div>
        </div>
      </div>
      <HeroProof />
    </section>
  )
}

function HeroProof() {
  const points = [
    { icon: Star, label: "Google reviews", href: "#reviews" },
    { icon: ShieldCheck, label: "Licensed & insured" },
    { icon: Wrench, label: "Workmanship warranty" },
  ]

  return (
    <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 border-y border-zinc-200 bg-soft px-4 py-2 text-sm font-bold text-ink sm:gap-x-10 sm:py-3">
      {points.map(({ icon: Icon, label, href }) => (
        <li key={label} className="inline-flex min-h-8 items-center gap-1.5">
          <Icon aria-hidden="true" size={17} className="shrink-0 text-brand-dark" />
          {href ? <Link href={href} className="inline-flex min-h-8 items-center underline underline-offset-4">{label}</Link> : label}
        </li>
      ))}
    </ul>
  )
}
