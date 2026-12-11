"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ArrowDown, ArrowLeft, ArrowRight, Check, Copy, RotateCcw, Tv } from "lucide-react"
import { MiniCalendar, TimeSlots } from "@/app/components/DateTimePicker"
import { BOOKING_DONE_EVENT } from "@/app/components/HideAfterBooking"
import {
  CheckboxField, ChoiceGroup, EmailField, ErrorSummary, FormAlert, PhoneField, SelectField, TextField, ZipField,
} from "@/app/components/forms/FormKit"
import { readBookingCampaign } from "@/app/lib/bookingCampaign"
import {
  WIZARD_CABLES, WIZARD_EXTRAS, WIZARD_MAX_TVS, WIZARD_MODELS, WIZARD_SIZES, WIZARD_WALLS,
  estimateBooking, nashvilleToday, validateWizardStep, wizardCableOption, wizardCableRunLimit, wizardMounts,
} from "@/app/lib/bookingWizard"
import { SMS_CONSENT_TEXT, SMS_CONSENT_VERSION } from "@/app/lib/smsConfig"
import { PHONE_HREF } from "@/app/lib/tvModels"

const STEPS = [
  { label: "TVs", title: "Which TVs are we mounting?", description: "Choose the type and size of each TV." },
  { label: "Mount & wall", title: "How will we mount them?", description: "Tell us about the bracket and the surface for each TV." },
  { label: "Extras", title: "Want to add anything?", description: "Choose what to do with the wires and add any other services you need." },
  { label: "Schedule", title: "Where and when?", description: "Enter the service address and pick your preferred appointment." },
  { label: "Review", title: "Review and request your booking", description: "Confirm your contact details and check your setup before submitting." },
]
const SIZE_OPTIONS = WIZARD_SIZES.map(size => ({ ...size, desc: size.amount ? `From $${size.amount}` : "Price to confirm" }))
const QUANTITIES = ["1", "2", "3", "4", "5", { value: "6+", label: "6 or more" }]
const quantityChoice = count => count > 5 ? "6+" : String(count)
const tvDetails = tv => [
  WIZARD_MODELS.find(model => model.value === tv.model)?.label,
  WIZARD_SIZES.find(size => size.value === tv.size)?.label,
].filter(Boolean).join(" · ")
const CHANNELS = ["Google", "Facebook", "Instagram", "TikTok", "YouTube", { value: "Friend", label: "Friend or referral" }, "Other"]
const DISPLAY_DATE = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" })
const emptyTv = id => ({ id, model: "", size: "", measurements: "", mount: "", wall: "" })
const blankDraft = () => ({
  tvs: [], cables: "visible", runs: 1, extras: [],
  address: { zip: "", street: "", apt: "", city: "", state: "TN" },
  date: "", time: "",
  info: { firstName: "", lastName: "", phone: "", email: "", referral: "", smsConsent: false, agreed: false },
})

function SetupSummary({ draft, estimate }) {
  const ready = draft.tvs.some(tv => tv.model === "frame" || tv.size)
  const scheduled = draft.date && draft.time
  const wireOption = wizardCableOption(draft.cables)
  return (
    <section id="booking-estimate" tabIndex={-1} aria-labelledby="booking-estimate-title" className="scroll-mt-4 rounded-2xl border border-[#d9dde3] bg-white p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-[#e4e7ea] pb-4">
        <h2 id="booking-estimate-title" className="text-lg font-bold">Your installation</h2>
        <Tv aria-hidden="true" size={20} className="text-brand-dark" />
      </div>
      {!ready && <p className="py-4 text-sm text-muted">Select a TV size to see pricing.</p>}
      <ul tabIndex={ready && draft.tvs.length > 5 ? 0 : undefined} aria-label="Installation items"
        className={`divide-y divide-[#e4e7ea]${draft.tvs.length > 5 ? " max-h-80 overflow-y-auto pr-2" : ""}`}>
        {draft.tvs.map((tv, index) => {
          if (tv.model !== "frame" && !tv.size) return null
          const option = WIZARD_SIZES.find(size => size.value === tv.size)
          const frame = tv.model === "frame"
          const details = [tv.mount, tv.wall].filter(Boolean).join(" · ")
          return (
            <li key={tv.id} className="py-3">
              <div className="flex justify-between gap-3 text-sm font-semibold">
                <span>{draft.tvs.length > 1 && `TV ${index + 1} · `}{tvDetails(tv)}</span>
                <span className="shrink-0">{!frame && option?.amount ? `$${option.amount}+` : "To confirm"}</span>
              </div>
              {details && <p className="mt-0.5 text-sm text-muted">{details}</p>}
            </li>
          )
        })}
        {wireOption && wireOption.amount !== 0 && (
          <li className="flex justify-between gap-2 py-3 text-sm">
            <span>{wireOption.value === "unsure" ? "Wire concealment" : wireOption.label}{estimate.cable > 0 && draft.runs > 1 ? ` × ${draft.runs}` : ""}</span>
            <span className="shrink-0 font-semibold">{estimate.cable ? `$${estimate.cable}` : "To confirm"}</span>
          </li>
        )}
        {draft.extras.length > 0 && <li className="py-3 text-sm text-muted">{draft.extras.join(" · ")}</li>}
        {scheduled && <li className="py-3 text-sm font-semibold">{DISPLAY_DATE.format(new Date(draft.date))} · {draft.time}</li>}
      </ul>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-[#e4e7ea] pt-4">
        <span className="text-sm font-semibold">Estimated starting price</span>
        <strong aria-live="polite" className="text-2xl tracking-tight text-brand-dark">
          {estimate.amount ? `$${estimate.amount}+` : ready ? "To confirm" : "—"}
        </strong>
      </div>
      <p className="mt-2 text-sm text-muted">
        {estimate.confirm ? "Quote-only options are confirmed separately. Your final price is confirmed before the visit." : "Your final price is confirmed before the visit."}
      </p>
    </section>
  )
}

export default function BookingWizard({ preview = true }) {
  const [draft, setDraft] = useState(blankDraft)
  const [step, setStep] = useState(0)
  const [editingCount, setEditingCount] = useState(true)
  const [quantity, setQuantity] = useState("")
  const [customQuantity, setCustomQuantity] = useState("")
  const [tvIndex, setTvIndex] = useState(0)
  const [copyMessage, setCopyMessage] = useState("")
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [customerNotified, setCustomerNotified] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const heading = useRef(null)
  const tvHeading = useRef(null)
  const shouldFocus = useRef(false)
  const countScreen = step === 0 && editingCount
  const quantityInput = quantity === "6+" ? customQuantity : quantity
  const requestedCount = Number(quantityInput)
  const tv = draft.tvs[tvIndex]
  const editingTv = step < 2 && !countScreen && Boolean(tv)
  const previousTv = draft.tvs[tvIndex - 1]
  const incompleteTvs = editingTv ? draft.tvs.flatMap((_, index) =>
    Object.keys(validateWizardStep(step, draft, index)).length ? [index] : [],
  ) : []
  const nextTv = incompleteTvs.find(index => index > tvIndex) ?? incompleteTvs.find(index => index < tvIndex)
  const canCopy = editingTv && previousTv && !incompleteTvs.includes(tvIndex - 1) &&
    (step === 0 || wizardMounts(tv?.model).includes(previousTv.mount))
  const copyToRemaining = editingTv && !incompleteTvs.includes(tvIndex) && tvIndex < draft.tvs.length - 1 &&
    draft.tvs.slice(tvIndex + 1).every(item => step === 0
      ? !item.model && !item.size
      : !item.mount && !item.wall && wizardMounts(item.model).includes(tv.mount))
  const reviewing = step === STEPS.length - 1
  const estimate = estimateBooking(draft)
  const wireOption = wizardCableOption(draft.cables)
  const maxRuns = wizardCableRunLimit(wireOption, draft.tvs)
  const drywallAvailable = draft.tvs.some(tv => tv.wall === "Drywall")

  useEffect(() => {
    if (shouldFocus.current) {
      const target = shouldFocus.current === "tv" ? tvHeading.current : heading.current
      shouldFocus.current = false
      target?.focus()
    }
  }, [step, done, tvIndex, countScreen])

  function updateField(key, value, section) {
    setErrors(current => {
      const next = { ...current }
      delete next[key]
      return next
    })
    setDraft(current => section ? { ...current, [section]: { ...current[section], [key]: value } } : { ...current, [key]: value })
  }

  function updateTv(index, field, value) {
    setErrors(current => {
      const next = { ...current }
      delete next[`${field}-${index}`]
      return next
    })
    setDraft(current => ({
      ...current,
      tvs: current.tvs.map((tv, i) => {
        if (i !== index) return tv
        const next = { ...tv, [field]: value }
        if (field === "model" && !wizardMounts(value).includes(tv.mount)) next.mount = ""
        return next
      }),
    }))
  }

  function selectWireOption(value) {
    setErrors({})
    setDraft(current => ({
      ...current,
      cables: value,
      runs: Math.max(1, Math.min(current.runs, wizardCableRunLimit(wizardCableOption(value), current.tvs))),
    }))
  }

  function openTv(index) {
    setErrors({})
    setCopyMessage("")
    shouldFocus.current = "tv"
    setTvIndex(index)
  }

  function changeQuantity() {
    const count = draft.tvs.length
    setQuantity(quantityChoice(count))
    setCustomQuantity(count > 5 ? String(count) : "")
    setErrors({})
    shouldFocus.current = true
    setEditingCount(true)
  }

  function saveQuantity() {
    if (!/^\d+$/.test(quantityInput) || requestedCount < (quantity === "6+" ? 6 : 1) || requestedCount > WIZARD_MAX_TVS) {
      setErrors(quantity === "6+"
        ? { count: `Enter a whole number from 6 to ${WIZARD_MAX_TVS}.` }
        : { quantity: "Choose how many TVs you want to mount." })
      return
    }
    setDraft(current => ({
      ...current,
      runs: Math.min(current.runs, requestedCount),
      tvs: Array.from({ length: requestedCount }, (_, index) => current.tvs[index] ?? emptyTv(index + 1)),
    }))
    openTv(Math.min(tvIndex, requestedCount - 1))
    setEditingCount(false)
  }

  function copyTv(source, remaining = false) {
    setErrors({})
    setCopyMessage(remaining ? "Details copied to all remaining TVs." : `Details copied from TV ${tvIndex}.`)
    setDraft(current => ({
      ...current,
      tvs: current.tvs.map((item, index) => {
        if (remaining ? index <= tvIndex : index !== tvIndex) return item
        if (step === 1) return { ...item, mount: source.mount, wall: source.wall }
        return {
          ...item, model: source.model, size: source.size, measurements: source.measurements,
          mount: wizardMounts(source.model).includes(item.mount) ? item.mount : "",
        }
      }),
    }))
  }

  function goTo(next, index = 0) {
    setErrors({})
    setCopyMessage("")
    setErrorMessage("")
    shouldFocus.current = true
    setTvIndex(index)
    setStep(next)
  }

  function back() {
    if (editingTv && tvIndex > 0) openTv(tvIndex - 1)
    else if (step === 0) changeQuantity()
    else goTo(step - 1)
  }

  async function advance(event) {
    event.preventDefault()
    if (sending) return
    if (countScreen) { saveQuantity(); return }
    const issues = validateWizardStep(step, draft, editingTv ? tvIndex : undefined)
    setErrors(issues)
    if (Object.keys(issues).length) return
    if (editingTv && nextTv !== undefined) { openTv(nextTv); return }
    if (!reviewing) { goTo(step + 1); return }

    setSending(true)
    setErrorMessage("")
    try {
      const submission = { ...draft, campaign: readBookingCampaign(), smsConsentVersion: SMS_CONSENT_VERSION }
      const res = await fetch(preview ? "/api/booking/preview" : "/api/booking", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preview ? submission : { wizardDraft: submission }),
      })
      const result = await res.json()
      if (res.ok && result.ok && (preview || result.saved || result.businessNotified)) {
        if (!preview) {
          setCustomerNotified(result.clientNotified === true)
          window.gtag?.("event", "booking_complete", {
            event_category: "conversion", page_path: "/book", service: "standard",
            city: draft.address.city, form_name: "booking_form",
          })
          window.dispatchEvent(new Event(BOOKING_DONE_EVENT))
        }
        shouldFocus.current = true
        setDone(true)
      } else if (result.errors) {
        const errorStep = result.step ?? step
        const firstTvError = Object.keys(result.errors).map(key => key.match(/^(?:model|size|mount|wall)-(\d+)$/)).find(Boolean)
        const index = firstTvError ? Number(firstTvError[1]) : 0
        goTo(errorStep, index)
        setErrors(firstTvError ? validateWizardStep(errorStep, draft, index) : result.errors)
      } else {
        setErrorMessage("Could not complete your request. Please try again or call us.")
      }
    } catch {
      setErrorMessage("Could not connect. Your answers are still here.")
    } finally {
      setSending(false)
    }
  }

  function reset() {
    setDraft(blankDraft())
    setEditingCount(true)
    setQuantity("")
    setCustomQuantity("")
    setDone(false)
    goTo(0)
  }

  const textInput = (section, key, label, props = {}) => (
    <TextField id={`wizard-${key}`} label={label} value={draft[section][key]}
      onChange={value => updateField(key, value, section)} error={errors[key]} {...props} />
  )
  const submitLabel = sending ? "Submitting…" : reviewing ? (preview ? "Submit test booking" : "Request booking") : nextTv === undefined ? "Continue" : "Next TV"
  const showBack = step > 0 || editingTv
  const alternativeBooking = (
    <Link href={preview ? "/get-installation-quote" : "/book?classic=1"} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-dark underline underline-offset-4">
      {preview ? "Other installations" : "Packages, coupons and other services"} <ArrowRight aria-hidden="true" size={15} />
    </Link>
  )

  if (done) return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:py-20">
      <div className="rounded-2xl border border-[#d9dde3] bg-white p-6 sm:p-9">
        <span className="mb-4 inline-flex size-12 items-center justify-center rounded-xl bg-red-50 text-brand-dark"><Check aria-hidden="true" /></span>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-black tracking-tight">
          {preview ? "Your test booking is complete" : "We received your booking request"}
        </h1>
        <p className="my-3 text-body">{preview ? "This preview did not save a booking or send any messages."
          : customerNotified ? "Check your email for the appointment details. Our team will confirm your time."
          : "Our team will contact you to confirm the appointment."}</p>
        <div className="mt-6"><SetupSummary draft={draft} estimate={estimate} /></div>
        <button type="button" onClick={reset} className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#15171c] px-4 font-semibold text-white">
          <RotateCcw aria-hidden="true" size={16} /> Start over
        </button>
      </div>
    </div>
  )

  return (
    <div className={`mx-auto max-w-6xl px-4 pt-6 sm:px-8 sm:pt-8 ${countScreen ? "pb-8" : "pb-36 lg:pb-16"}`}>
      {(preview || !countScreen) && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {preview && <p className="text-sm font-semibold text-muted">Booking preview <span className="font-normal">· Test submissions only</span></p>}
          {!countScreen && alternativeBooking}
        </div>
      )}
      <nav aria-label="Booking progress" className={countScreen ? "mb-5 sm:mb-8" : "mb-8"}>
        <ol className="grid grid-cols-5 gap-1.5 sm:gap-3">
          {STEPS.map(({ label }, index) => (
            <li key={label} aria-current={index === step ? "step" : undefined}>
              <span aria-hidden="true" className={`mb-2 block h-1.5 rounded-full ${index <= step ? "bg-brand" : "bg-[#d5d9de]"}`} />
              <span className={`block text-xs leading-tight sm:text-sm ${index === step ? "font-bold text-ink" : "text-muted"}`}>{label}</span>
            </li>
          ))}
        </ol>
      </nav>

      <div className={`grid min-w-0 items-start gap-5 lg:gap-7 ${countScreen ? "max-w-3xl" : "lg:grid-cols-[minmax(0,1fr)_320px]"}`}>
        <form id="booking-wizard-form" noValidate onSubmit={advance} className="min-w-0 rounded-2xl border border-[#d9dde3] bg-white p-4 sm:p-7 lg:p-8">
          <p className="mb-2 text-sm font-bold text-brand-dark">Step {step + 1} of {STEPS.length}</p>
          <h1 ref={heading} tabIndex={-1} className={`text-3xl font-black tracking-tight sm:text-4xl ${countScreen ? "mb-4" : ""}`}>
            {countScreen ? "How many TVs are we mounting?" : STEPS[step].title}
          </h1>
          {!countScreen && <p className="mb-6 mt-2 text-base text-muted">{STEPS[step].description}</p>}
          <fieldset disabled={sending} className="min-w-0 space-y-5">
            <legend className="sr-only">{STEPS[step].label}</legend>
            {countScreen && (
              <>
                <ChoiceGroup id="wizard-quantity" legend="Number of TVs" columns={3} size="sm" options={QUANTITIES}
                  value={quantity} onChange={value => { setQuantity(value); setErrors({}) }} error={errors.quantity} />
                {quantity === "6+" && (
                  <TextField id="wizard-count" label="Total TVs" inputMode="numeric" maxLength={3}
                    value={customQuantity} onChange={value => { setCustomQuantity(value); setErrors({}) }} error={errors.count}
                    className="max-w-48" />
                )}
                {requestedCount > WIZARD_MAX_TVS && (
                  <p className="text-sm text-muted">
                    For more than {WIZARD_MAX_TVS} TVs, <a href={PHONE_HREF} className="font-semibold text-brand-dark underline">call us to book</a>.
                  </p>
                )}
                {requestedCount > 0 && requestedCount < draft.tvs.length && (
                  <p className="text-sm text-muted">Reducing the quantity removes the last TVs from this request.</p>
                )}
              </>
            )}
            {editingTv && (
              <>
                <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
                  {draft.tvs.length > 1 && (
                    <SelectField id="wizard-tv-picker" label="Jump to a TV" value={String(tvIndex)}
                      placeholder={null} onChange={value => openTv(Number(value))}
                      options={draft.tvs.map((item, index) => ({
                        value: String(index), label: [`TV ${index + 1}`, tvDetails(item)].filter(Boolean).join(" · "),
                      }))} />
                  )}
                  {step === 0 && <button type="button" onClick={changeQuantity}
                    className="min-h-11 text-sm font-semibold text-brand-dark underline underline-offset-2">Change TV quantity</button>}
                </div>
                <section className="space-y-4 rounded-xl border border-[#e0e4e8] bg-[#f7f8fa] p-3 sm:p-4">
                  <div>
                    <h2 ref={tvHeading} tabIndex={-1} className="scroll-mt-6 text-xl font-bold">TV {tvIndex + 1} of {draft.tvs.length}</h2>
                    {step === 1 && <p className="mt-1 text-sm text-muted">{tvDetails(tv)}</p>}
                  </div>
                  {canCopy && (
                    <button type="button" onClick={() => copyTv(previousTv)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#b6bbc3] bg-white px-3 text-left text-sm font-bold">
                      <Copy aria-hidden="true" size={16} /> Copy {step === 0 ? "type and size" : "mount and wall"} from TV {tvIndex}
                    </button>
                  )}
                  {step === 0 ? (
                    <>
                      <ChoiceGroup id={`wizard-model-${tvIndex}`} legend={`TV ${tvIndex + 1} type`} options={WIZARD_MODELS}
                        columns={2} value={tv.model} onChange={v => updateTv(tvIndex, "model", v)} error={errors[`model-${tvIndex}`]} />
                      {tv.model && <ChoiceGroup id={`wizard-size-${tvIndex}`} legend={`TV ${tvIndex + 1} size`}
                        options={tv.model === "frame" ? WIZARD_SIZES : SIZE_OPTIONS}
                        columns={2} value={tv.size} onChange={v => updateTv(tvIndex, "size", v)} error={errors[`size-${tvIndex}`]} />}
                      {tv.model === "frame" && <TextField id={`wizard-measurements-${tvIndex}`} label="Frame TV measurements" optional
                        value={tv.measurements} maxLength={120} placeholder="e.g. 57 in wide × 33 in high"
                        hint="We’ll confirm the price for your Frame TV before the visit."
                        onChange={v => updateTv(tvIndex, "measurements", v)} />}
                    </>
                  ) : (
                    <>
                      <ChoiceGroup id={`wizard-mount-${tvIndex}`} legend="What mount will we use?" options={wizardMounts(tv.model).map((value, i) => ({ value, label: value, desc: i === 0 ? "You provide it" : "Price to confirm" }))}
                        columns={2} value={tv.mount} onChange={v => updateTv(tvIndex, "mount", v)} error={errors[`mount-${tvIndex}`]} />
                      <ChoiceGroup id={`wizard-wall-${tvIndex}`} legend="What kind of wall?" options={WIZARD_WALLS.map((value, i) => ({ value, label: value, desc: i === 0 ? "Standard installation" : "Price to confirm" }))}
                        columns={2} value={tv.wall} onChange={v => updateTv(tvIndex, "wall", v)} error={errors[`wall-${tvIndex}`]} />
                    </>
                  )}
                  {copyToRemaining && (
                    <button type="button" onClick={() => { copyTv(tv, true); tvHeading.current?.focus() }}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#b6bbc3] bg-white px-3 text-left text-sm font-bold">
                      <Copy aria-hidden="true" size={16} /> Use this {step === 0 ? "type and size" : "mount and wall"} for all remaining TVs
                    </button>
                  )}
                  <p role="status" className={copyMessage ? "text-sm font-semibold text-body" : "sr-only"}>{copyMessage}</p>
                </section>
              </>
            )}
            {step === 2 && (
              <>
                <ChoiceGroup id="wizard-cables" legend="What should we do with the wires?"
                  options={WIZARD_CABLES.filter(option => !option.drywallOnly || drywallAvailable || option.value === draft.cables)}
                  hint={drywallAvailable ? undefined : "In-wall cable routing is available for drywall only."}
                  columns={2} value={draft.cables} onChange={selectWireOption} error={errors.cables} />
                {wireOption?.quantityLabel && maxRuns > 0 && (maxRuns > 1 || draft.runs !== 1) && (
                  <SelectField id="wizard-runs" label={wireOption.quantityLabel}
                    value={draft.runs >= 1 && draft.runs <= maxRuns ? String(draft.runs) : ""}
                    placeholder={draft.runs >= 1 && draft.runs <= maxRuns ? null : "Select a quantity"}
                    onChange={value => updateField("runs", Number(value))}
                    options={Array.from({ length: maxRuns }, (_, i) => String(i + 1))} error={errors.runs} />
                )}
                <div className="space-y-2.5">
                  <h2 className="text-sm font-semibold">Optional extras</h2>
                  {WIZARD_EXTRAS.map((extra, index) => (
                    <CheckboxField key={extra} id={`wizard-extra-${index}`} checked={draft.extras.includes(extra)}
                      onChange={checked => setDraft(current => ({
                        ...current, extras: checked ? [...current.extras, extra] : current.extras.filter(item => item !== extra),
                      }))}>
                      <strong>{extra}</strong> <span className="text-muted">· Price to confirm</span>
                    </CheckboxField>
                  ))}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                {textInput("address", "street", "Street address", { required: true, autoComplete: "address-line1" })}
                {textInput("address", "apt", "Apt or unit", { optional: true, autoComplete: "address-line2" })}
                <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
                  {textInput("address", "city", "City", { required: true, autoComplete: "address-level2" })}
                  <TextField id="wizard-state" label="State" required value={draft.address.state} maxLength={2} autoComplete="address-level1"
                    onChange={v => updateField("state", v.toUpperCase(), "address")} error={errors.state} />
                </div>
                <div className="max-w-48"><ZipField id="wizard-zip" label="ZIP code" required value={draft.address.zip}
                  onChange={v => updateField("zip", v, "address")} error={errors.zip} /></div>
                <div id="wizard-date" tabIndex={-1} className="max-w-md">
                  <h2 className="mb-2 text-sm font-semibold">Preferred date</h2>
                  <MiniCalendar selectedDate={draft.date} minDate={nashvilleToday()} onChange={v => {
                    if (v !== draft.date) { updateField("date", v); updateField("time", "") }
                  }} />
                </div>
                {draft.date && <div id="wizard-time" tabIndex={-1}><TimeSlots selected={draft.time} onChange={v => updateField("time", v)} /></div>}
              </>
            )}
            {reviewing && (
              <>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-[#d9dde3] bg-[#f7f8fa] px-4 py-2">
                  <h2 className="text-sm font-bold">{draft.tvs.length} {draft.tvs.length === 1 ? "TV" : "TVs"} to mount</h2>
                  <button type="button" onClick={() => goTo(0)} className="min-h-11 text-sm font-semibold text-brand-dark underline">Edit TVs</button>
                  <button type="button" onClick={() => goTo(1)} className="min-h-11 text-sm font-semibold text-brand-dark underline">Edit mounts and walls</button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {textInput("info", "firstName", "First name", { required: true, autoComplete: "given-name" })}
                  {textInput("info", "lastName", "Last name", { required: true, autoComplete: "family-name" })}
                  <PhoneField id="wizard-phone" label="Mobile phone" value={draft.info.phone} required error={errors.phone} onChange={v => updateField("phone", v, "info")} />
                  <EmailField id="wizard-email" label="Email" value={draft.info.email} required error={errors.email} onChange={v => updateField("email", v, "info")} />
                </div>
                <SelectField id="wizard-referral" label="How did you hear about us?" optional
                  value={draft.info.referral} onChange={v => updateField("referral", v, "info")} options={CHANNELS} />
                <div className="rounded-xl border border-[#d9dde3] bg-[#f7f8fa] p-4">
                  <h2 className="text-sm font-bold">Service address</h2>
                  <p className="mt-1 text-sm text-body">{draft.address.street}{draft.address.apt ? `, ${draft.address.apt}` : ""}, {draft.address.city}, {draft.address.state} {draft.address.zip}</p>
                  <button type="button" onClick={() => goTo(3)} className="mt-1 min-h-9 text-sm font-semibold text-brand-dark underline">Edit address or appointment</button>
                </div>
                <CheckboxField id="wizard-agreed" required checked={draft.info.agreed} error={errors.agreed}
                  onChange={v => updateField("agreed", v, "info")}>
                  I accept the <Link href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Terms &amp; Conditions</Link>, including the wall liability notice.
                </CheckboxField>
                <CheckboxField id="wizard-sms" checked={draft.info.smsConsent} onChange={v => updateField("smsConsent", v, "info")}>
                  <strong>Optional.</strong> {SMS_CONSENT_TEXT} <Link href="/sms-terms" target="_blank" rel="noopener noreferrer" className="font-semibold underline">SMS Terms</Link> and{" "}
                  <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Privacy Policy</Link>.
                </CheckboxField>
              </>
            )}
          </fieldset>
          {(Object.keys(errors).length > 0 || errorMessage) && (
            <div className="mt-5 space-y-3">
              {Object.keys(errors).length > 0 && <ErrorSummary errors={errors} onJump={key => {
                const target = document.getElementById(`wizard-${key}`) || (key === "time" ? document.getElementById("wizard-date") : null)
                target?.focus()
              }} />}
              {errorMessage && <FormAlert tone="error">{errorMessage}</FormAlert>}
            </div>
          )}
          <div className={`flex-wrap items-center gap-2.5 ${countScreen ? "mt-4 flex" : "mt-6 hidden lg:flex"}`}>
            {showBack && <button type="button" onClick={back} disabled={sending}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-[#b6bbc3] px-4 font-semibold">
              <ArrowLeft aria-hidden="true" size={16} /> Back
            </button>}
            <button type="submit" disabled={sending}
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 font-bold text-white hover:bg-brand-dark disabled:opacity-70 sm:flex-none">
              {submitLabel}
              {!sending && <ArrowRight aria-hidden="true" size={16} />}
            </button>
          </div>
        </form>
        {!countScreen && <aside className="lg:sticky lg:top-6"><SetupSummary draft={draft} estimate={estimate} /></aside>}
      </div>
      {countScreen && <div className="mt-2">{alternativeBooking}</div>}

      {!countScreen && <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[#d9dde3] bg-white px-4 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-3px_18px_rgba(0,0,0,.06)] lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <span className="min-w-0 text-sm font-semibold text-body">
            Starting at <strong aria-live="polite" className="text-brand-dark">{estimate.amount ? `$${estimate.amount}+` : "To confirm"}</strong>
          </span>
          <a href="#booking-estimate" className="inline-flex min-h-10 shrink-0 items-center gap-1 text-sm font-bold underline underline-offset-2">
            View breakdown <ArrowDown aria-hidden="true" size={14} />
          </a>
        </div>
        <div className="flex gap-2">
          {showBack && <button type="button" onClick={back} disabled={sending}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#b6bbc3] px-3 font-semibold">
            <ArrowLeft aria-hidden="true" size={15} /> Back
          </button>}
          <button form="booking-wizard-form" type="submit" disabled={sending}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-3 font-bold text-white hover:bg-brand-dark disabled:opacity-70">
            {submitLabel} {!sending && <ArrowRight aria-hidden="true" size={15} />}
          </button>
        </div>
      </div>}
    </div>
  )
}
