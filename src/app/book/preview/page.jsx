import Link from "next/link"
import { ArrowLeft, Phone } from "lucide-react"
import BookingWizard from "./BookingWizard"

export const metadata = {
  title: "TV mounting booking preview | PrimeTV Nashville",
  robots: { index: false, follow: false },
}

export default function BookingPreviewPage() {
  return (
    <>
      <a href="#booking-preview" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-3">
        Skip to booking
      </a>
      <header className="border-b border-white/10 bg-[#15171c] text-white">
        <div className="mx-auto flex min-h-17 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3 rounded-lg py-2">
            <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-lg bg-brand text-xs font-black tracking-tight">TV</span>
            <span className="text-lg font-black tracking-tight">PrimeTV<span className="sr-only font-medium text-white/75 sm:not-sr-only"> Nashville</span></span>
          </Link>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <Link href="https://www.primetvnashville.com/book" className="hidden min-h-11 items-center gap-1.5 text-white/80 hover:text-white sm:inline-flex">
              <ArrowLeft aria-hidden="true" size={15} /> Live booking form
            </Link>
            <a href="tel:+16156690251" className="flex min-h-11 items-center gap-2 rounded-lg px-1">
              <Phone aria-hidden="true" size={16} /> <span className="hidden sm:inline">(615) 669-0251</span><span className="sm:hidden">Call us</span>
            </a>
          </div>
        </div>
      </header>
      <main id="booking-preview" tabIndex={-1} className="min-h-[calc(100dvh-4.25rem)] bg-[#f4f5f7] text-ink">
        <BookingWizard />
      </main>
    </>
  )
}
