const environment = process.env.VERCEL_ENV || process.env.NODE_ENV
const usePreviewForms = environment === "preview" || environment === "development"

// The preview forms only validate test submissions. Public CTAs keep the live routes.
export const homeFormLinks = {
  booking: usePreviewForms ? "/book/preview" : "/book",
  quote: usePreviewForms ? "/quick-quote/preview" : "/quick-quote",
}
