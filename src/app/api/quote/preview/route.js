import { prepareQuickQuote } from "@/app/lib/quickQuoteWizard"

export async function POST(request) {
  let draft
  try {
    draft = await request.json()
  } catch {
    return Response.json({ error: "The preview request could not be read." }, { status: 400 })
  }
  const result = prepareQuickQuote(draft)
  if (result.errors) return Response.json(result, { status: 400 })
  return Response.json({ ok: true, preview: true })
}
