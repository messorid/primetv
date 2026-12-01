"use client"

import { useEffect, useRef, useState } from "react"
import { ArrowLeft, ArrowRight, Check, ChevronDown } from "lucide-react"
import { ChoiceGroup, EmailField, ErrorSummary, FormAlert, PhoneField, SelectField, TextAreaField, TextField } from "@/app/components/forms/FormKit"
import { prepareQuickQuote, QUOTE_SERVICES, QUOTE_TV_QUANTITIES, QUOTE_TV_SIZES, QUOTE_TV_TYPES, validateQuoteStep } from "@/app/lib/quickQuoteWizard"

const STEPS = ["Your project", "Your contact"]
const EMPTY_QUOTE = {
  service: "tv", quantity: "1", type: "", size: "", notes: "",
  location: "", name: "", phone: "", email: "",
}
const BUTTON = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 font-bold"

export default function QuickQuoteWizard({ preview = true }) {
  const [draft, setDraft] = useState(EMPTY_QUOTE)
  const [step, setStep] = useState(0)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState("idle")
  const heading = useRef(null)
  const focusHeading = useRef(false)
  const isTv = draft.service === "tv"
  const multipleTvs = Number(draft.quantity) > 1
  const sending = status === "sending"
  const done = status === "done"

  useEffect(() => {
    if (!focusHeading.current) return
    focusHeading.current = false
    heading.current?.focus()
  }, [step, done])

  function update(field, value) {
    setErrors(current => {
      const next = { ...current }
      delete next[field]
      return next
    })
    setDraft(current => ({ ...current, [field]: value }))
  }

  function updateQuantity(value) {
    update("quantity", value)
    if (Number(value) <= 1) {
      setDraft(current => ({
        ...current,
        type: current.type === "mixed" ? "" : current.type,
        size: current.size === "mixed" ? "" : current.size,
      }))
    }
  }

  function goTo(next) {
    setErrors({})
    setStatus("idle")
    focusHeading.current = true
    setStep(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (sending) return
    const issues = validateQuoteStep(step, draft)
    setErrors(issues)
    if (Object.keys(issues).length) return
    if (step === 0) {
      goTo(1)
      return
    }

    setStatus("sending")
    try {
      const quote = prepareQuickQuote(draft)
      if (quote.errors) {
        goTo(quote.step)
        setErrors(quote.errors)
        return
      }
      const response = await fetch(preview ? "/api/quote/preview" : quote.endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preview ? draft : quote.payload),
      })
      const result = await response.json()
      if (response.ok && result.ok) {
        if (!preview && isTv) window.gtag?.("event", "quote_form_submit", { event_category: "lead", event_label: "quick_quote" })
        focusHeading.current = true
        setStatus("done")
      } else if (result.errors) {
        if (result.step !== step) goTo(result.step)
        else setStatus("idle")
        setErrors(result.errors)
      } else {
        setStatus("error")
      }
    } catch {
      setStatus("error")
    }
  }

  const field = name => ({
    id: `quote-${name}`, value: draft[name], error: errors[name],
    onChange: value => update(name, value),
  })
  const notes = (
    <TextAreaField {...field("notes")} label={isTv ? "Anything else?" : "What do you need installed?"}
      optional={draft.service !== "other"} required={draft.service === "other"} rows={3} maxLength={1000}
      placeholder={isTv ? "e.g. 65-inch TV on drywall, with wires hidden" : "e.g. a large mirror in the hallway"} />
  )

  if (done) return (
    <section className="mx-auto max-w-2xl rounded-2xl border border-[#d9dde3] bg-white p-5 sm:p-8">
      <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl bg-red-50 text-brand-dark"><Check aria-hidden="true" /></span>
      <h1 ref={heading} tabIndex={-1} className="text-3xl font-black tracking-tight">
        {preview ? "Your test quote is complete" : "We received your quote request"}
      </h1>
      <p className="mt-2 text-muted">{preview ? "This preview did not save a quote or send any messages."
        : "Our team will contact you about pricing and availability."}</p>
      <button type="button" onClick={() => { setDraft(EMPTY_QUOTE); setDetailsOpen(false); goTo(0) }}
        className={`${BUTTON} mt-6 bg-[#15171c] text-white`}>Start over</button>
    </section>
  )

  return (
    <div className="mx-auto max-w-2xl">
      {preview && <p className="mb-4 text-sm font-semibold text-muted">Quote preview <span className="font-normal">· Test submissions only</span></p>}
      <nav aria-label="Quote progress" className="mb-5">
        <ol className="grid grid-cols-2 gap-2.5">
          {STEPS.map((label, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined}>
              <span aria-hidden="true" className={`mb-1.5 block h-1.5 rounded-full ${index <= step ? "bg-brand" : "bg-[#d5d9de]"}`} />
              <span className={`text-sm ${index === step ? "font-bold" : "text-muted"}`}>{label}</span>
            </li>
          ))}
        </ol>
      </nav>
      <form noValidate onSubmit={submit} className="rounded-2xl border border-[#d9dde3] bg-white p-5 sm:p-8">
        <p className="mb-2 text-sm font-bold text-brand-dark">Step {step + 1} of {STEPS.length}</p>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-black tracking-tight sm:text-4xl">
          {step === 0 ? "What can we help you install?" : "Where should we send your quote?"}
        </h1>
        <fieldset disabled={sending} className={`mt-6 min-w-0 ${step === 0 ? "space-y-4 sm:space-y-5" : "space-y-5"}`}>
          <legend className="sr-only">{STEPS[step]}</legend>
          {step === 0 ? (
            <>
              <div className={isTv ? "grid items-end gap-3 min-[360px]:grid-cols-[minmax(0,1fr)_6.5rem]" : undefined}>
                <SelectField {...field("service")} label="Service" options={QUOTE_SERVICES} placeholder={null} required
                  onChange={value => { update("service", value); setErrors({}) }} />
                {isTv && <SelectField {...field("quantity")} label="Number of TVs" options={QUOTE_TV_QUANTITIES} placeholder={null}
                  className="max-w-40" required onChange={updateQuantity} />}
              </div>
              {isTv && (
                <>
                  <ChoiceGroup {...field("type")} legend="TV type" required columns={2} size="sm"
                    options={QUOTE_TV_TYPES.filter(option => multipleTvs || option.value !== "mixed")} />
                  <SelectField {...field("size")} label="TV size" required
                    options={QUOTE_TV_SIZES.filter(option => multipleTvs || option.value !== "mixed")} />
                </>
              )}
              {draft.service === "other" ? notes : (
                <details open={detailsOpen} onToggle={event => setDetailsOpen(event.currentTarget.open)} className="group">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 rounded-md text-sm font-semibold text-brand-dark underline underline-offset-2 [&::-webkit-details-marker]:hidden">
                    Add details (optional) <ChevronDown aria-hidden="true" size={16} className="group-open:rotate-180" />
                  </summary>
                  <div className="mt-2">{notes}</div>
                </details>
              )}
            </>
          ) : (
            <>
              <TextField {...field("location")} label="ZIP code or city" required maxLength={100} placeholder="e.g. 37209 or Franklin" />
              <TextField {...field("name")} label="Full name" required autoComplete="name" maxLength={120} />
              <PhoneField {...field("phone")} label="Phone" required hint="We’ll contact you about your quote." />
              <EmailField {...field("email")} label="Email" required={!isTv} optional={isTv} maxLength={160} />
            </>
          )}
        </fieldset>
        {Object.keys(errors).length > 0 && (
          <div className="mt-5"><ErrorSummary errors={errors} onJump={key => document.getElementById(`quote-${key}`)?.focus()} /></div>
        )}
        {status === "error" && <div className="mt-5"><FormAlert tone="error">Could not submit your quote. Your answers are still here.</FormAlert></div>}
        <div className={`flex flex-wrap gap-2.5 ${step === 0 ? "mt-3 sm:mt-6" : "mt-6"}`}>
          {step === 1 && (
            <button type="button" disabled={sending} onClick={() => goTo(0)} className={`${BUTTON} border border-[#b6bbc3]`}>
              <ArrowLeft aria-hidden="true" size={16} /> Back
            </button>
          )}
          <button type="submit" disabled={sending} className={`${BUTTON} flex-1 bg-brand text-white hover:bg-brand-dark disabled:opacity-70 sm:flex-none`}>
            {sending ? "Submitting…" : step === 0 ? "Continue" : preview ? "Submit test quote" : "Request quote"}
            {!sending && <ArrowRight aria-hidden="true" size={16} />}
          </button>
        </div>
      </form>
    </div>
  )
}
