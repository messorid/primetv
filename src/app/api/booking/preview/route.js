import { prepareWizardBooking } from "@/app/lib/bookingWizard"

export async function POST(request) {
  try {
    const result = prepareWizardBooking(await request.json())
    if (!result.booking) return Response.json(result, { status: 400 })
    return Response.json({ ok: true, preview: true })
  } catch {
    return Response.json({ error: "The preview request could not be read." }, { status: 400 })
  }
}
