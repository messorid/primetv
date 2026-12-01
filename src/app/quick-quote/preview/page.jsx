import Link from "next/link"
import { Phone } from "lucide-react"
import { BASE, PHONE_HREF } from "@/app/lib/tvModels"
import QuickQuoteWizard from "./QuickQuoteWizard"

export const metadata = {
  title: "Quick quote preview | PrimeTV Nashville",
  robots: { index: false, follow: false },
}

export default function QuickQuotePreviewPage() {
  return (
    <>
      <a href="#quote-preview" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">
        Skip to quote
      </a>
      <header className="border-b border-white/10 bg-[#15171c] text-white">
        <div className="mx-auto flex min-h-17 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href={BASE} className="flex min-h-11 items-center gap-3 rounded-lg">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-brand text-xs font-black">TV</span>
            <span className="text-lg font-black">PrimeTV<span className="sr-only sm:not-sr-only"> Nashville</span></span>
          </Link>
          <a href={PHONE_HREF} className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-semibold">
            <Phone aria-hidden="true" size={16} /> Call us
          </a>
        </div>
      </header>
      <main id="quote-preview" tabIndex={-1} className="min-h-[calc(100dvh-4.25rem)] bg-[#f4f5f7] px-4 py-6 text-ink sm:px-8 sm:py-8">
        <QuickQuoteWizard />
      </main>
    </>
  )
}
