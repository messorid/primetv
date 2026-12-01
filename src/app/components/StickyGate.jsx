"use client"

import { usePathname } from "next/navigation"
import StickyActionBar from "./StickyActionBar"

export default function StickyGate({ formLinks }) {
  const pathname = usePathname()
  const hide = pathname === "/book" || pathname.startsWith("/book/") || pathname === "/quick-quote"
  if (hide) return null
  return <StickyActionBar bookingHref={formLinks?.booking} quoteHref={formLinks?.quote} />
}
