import Image from "next/image"
import Link from "next/link"
import { ArrowDownRight, ArrowRight, ShieldCheck, Star, Wrench } from "lucide-react"
import BlackFridayHero from "./BlackFridayHero"
import { ButtonLink } from "./ui/Section"
import { BLACK_FRIDAY_ON } from "../lib/blackFriday"
import { homeFormLinks } from "../lib/homeFormLinks"
import { PHOTOS } from "../lib/photos"

export default function HeroSection() {
  if (BLACK_FRIDAY_ON) return <BlackFridayHero><HeroProof /></BlackFridayHero>

  const photo = PHOTOS.fireplaceShiplap

  return (
    <section aria-labelledby="hero-title" className="w-full">
      <div className="bg-[#171719] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-7 px-4 py-7 sm:px-6 sm:py-10 lg:grid-cols-[1fr_1.12fr] lg:gap-12 lg:py-14">
          <div className="min-w-0">
            <h1 id="hero-title" className="max-w-xl text-balance text-[clamp(2.3rem,7.5vw,4rem)] leading-[1.02] font-black tracking-tight">
              TV mounting in Nashville
            </h1>
            <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-200 sm:text-lg">
              We mount standard and Frame TVs, install multiple TVs in one visit, and hide cables for a clean finish.
            </p>
            <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-sm text-zinc-300">
              <strong className="text-xl font-extrabold text-white">From $110 per TV</strong>
              <span>for standard mounting</span>
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:gap-3">
              <ButtonLink href={homeFormLinks.booking} size="sm" className="whitespace-nowrap sm:text-base">
                Book online <ArrowRight aria-hidden="true" size={16} className="hidden sm:block" />
              </ButtonLink>
              <ButtonLink href={homeFormLinks.quote} variant="outlineDark" size="sm" className="whitespace-nowrap sm:text-base">
                Free quote
              </ButtonLink>
            </div>
          </div>

          <figure className="min-w-0 overflow-hidden rounded-2xl bg-[#29292c] ring-1 ring-white/15 sm:rounded-3xl">
            <div className="relative aspect-[16/10] lg:aspect-[5/4]">
              <Image src={photo.src} alt={photo.alt} fill preload
                sizes="(max-width: 1023px) calc(100vw - 32px), 570px"
                className="object-cover object-[50%_35%] lg:object-[50%_42%]" />
            </div>
            <figcaption className="px-3.5 sm:px-5">
              <Link href="#our-work" className="inline-flex min-h-11 w-full items-center justify-between gap-3 text-sm font-semibold text-white hover:underline">
                See our Nashville installations <ArrowDownRight aria-hidden="true" size={17} />
              </Link>
            </figcaption>
          </figure>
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
