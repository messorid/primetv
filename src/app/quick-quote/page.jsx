import QuickQuoteWizard from "./preview/QuickQuoteWizard"

export const metadata = {
  title: "Quick Quote | TV Mounting Nashville | PrimeTvNashville",
  description: "Get a quick quote for TV mounting or home installation services in Nashville TN. Fast response, upfront pricing.",
  robots: { index: false },
}

export default function QuickQuotePage() {
  return (
    <div className="min-h-[calc(100dvh-6.25rem)] bg-[#f4f5f7] px-4 py-6 text-ink sm:px-8 sm:py-8">
      <QuickQuoteWizard preview={false} />
    </div>
  )
}
