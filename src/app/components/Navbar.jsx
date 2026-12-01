"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { ChevronDown, Menu, Phone, X } from "lucide-react"
import { BLACK_FRIDAY_ON, BF_PROMOS, BF_CODE_LINE } from "../lib/blackFriday"

const services = [
  { label: "TV Wall Mounting", href: "/services/tv-mounting", desc: "Secure mounting for any wall type" },
  { label: "Home Theater Setup", href: "/services/home-theater", desc: "Full AV system installation" },
  { label: "Soundbar Installation", href: "/soundbar-installation-nashville", desc: "Mounting & calibration" },
  { label: "All Services", href: "/services", desc: "View everything we offer" },
]

const installations = [
  { label: "Furniture Assembly", href: "/furniture-assembly-nashville", desc: "IKEA, office & home furniture" },
  { label: "Picture & Mirror Hanging", href: "/picture-mirror-hanging-nashville", desc: "Art, mirrors & gallery walls" },
  { label: "Shelves & Wall Installation", href: "/wall-installation-services-nashville", desc: "Shelves, rods, blinds & cabinets" },
  { label: "Ceiling Fan Installation", href: "/ceiling-fan-installation-nashville", desc: "Standard, outdoor, smart & high ceilings" },
  { label: "Gazebo Assembly", href: "/gazebo-installation-nashville", desc: "Gazebos, pergolas & outdoor structures" },
  { label: "Playset Installation", href: "/playset-installation-nashville", desc: "Swing sets & wooden playsets" },
  { label: "Playground Installation", href: "/playground-installation-nashville", desc: "Backyard play areas & trampolines" },
  { label: "All Installation Services", href: "/home-installation-services-nashville", desc: "View all services" },
]

const navLinks = [
  { label: "Services", href: "/services", hasDropdown: "services" },
  { label: "Home Installations", href: "/home-installation-services-nashville", hasDropdown: "installations" },
  { label: "Pricing", href: "/pricing" },
  { label: "About", href: "/about" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
]

export default function Navbar({ bookingHref = "/book" }) {
  const pathname = usePathname()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [installationsOpen, setInstallationsOpen] = useState(false)
  const [announcementVisible, setAnnouncementVisible] = useState(true)
  const dropdownRef = useRef(null)
  const installationsRef = useRef(null)
  const mobileToggle = useRef(null)

  function closeOnEscape(event) {
    if (event.key !== "Escape") return
    if (mobileOpen) {
      setMobileOpen(false)
      mobileToggle.current?.focus()
    } else if (dropdownOpen || installationsOpen) {
      const activeMenu = dropdownOpen ? dropdownRef : installationsRef
      setDropdownOpen(false)
      setInstallationsOpen(false)
      activeMenu.current?.querySelector("button")?.focus()
    }
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    const handler = (e) => {
      if (installationsRef.current && !installationsRef.current.contains(e.target)) {
        setInstallationsOpen(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  useEffect(() => {
    setMobileOpen(false)
    setDropdownOpen(false)
    setInstallationsOpen(false)
  }, [pathname])

  return (
    <>
      {/* ── ANNOUNCEMENT BAR ── */}
      <AnimatePresence>
        {announcementVisible && (
          <motion.div
            initial={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed top-0 left-0 w-full z-[60] bg-[#E50914] overflow-hidden"
          >
            <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between gap-4">
              <div className="flex-1 flex items-center justify-center gap-3 text-white text-xs sm:text-sm font-medium">
                <span className="hidden sm:flex items-center gap-1.5">
                  <span className="relative flex size-2">
                    <span className="relative inline-flex size-2 rounded-full bg-white" />
                  </span>
                  {BLACK_FRIDAY_ON
                    ? <Link href="/black-friday-tv-mounting-nashville" className="underline-offset-2 hover:underline"><strong>Black Friday:</strong> {BF_PROMOS[0].short} from ${BF_PROMOS[0].amount} · {BF_CODE_LINE}</Link>
                    : "Same-Day & Next-Day Availability in Nashville"}
                </span>
                <span className="sm:hidden">
                  {BLACK_FRIDAY_ON
                    ? <Link href="/black-friday-tv-mounting-nashville" className="font-bold underline underline-offset-2">Black Friday deals</Link>
                    : "Same-Day Availability"}
                </span>
                <span className="hidden sm:block text-white/60">·</span>
                <a href="tel:+16156690251" className="flex items-center gap-1 font-bold underline-offset-2 hover:underline">
                  <Phone size={12} />
                  (615) 669-0251
                </a>
              </div>
              <button
                onClick={() => setAnnouncementVisible(false)}
                aria-label="Close announcement"
                className="text-white/80 hover:text-white transition shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── MAIN NAV ── */}
      <header onKeyDown={closeOnEscape}
        className={`fixed left-0 w-full z-50 transition-all duration-300 ${
          announcementVisible ? "top-[36px]" : "top-0"
        } ${
          scrolled
            ? "bg-black/95 backdrop-blur-md shadow-[0_1px_0_rgba(255,255,255,0.06)] shadow-lg"
            : "bg-black"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">

          {/* LOGO */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="flex items-center justify-center size-8 rounded-lg bg-[#E50914] shadow-lg shadow-red-500/30 group-hover:shadow-red-500/50 transition-shadow">
              <svg viewBox="0 0 24 24" fill="none" className="size-4.5 text-white" stroke="currentColor" strokeWidth="2">
                <rect x="2" y="4" width="20" height="14" rx="2" />
                <path d="M8 20h8M12 18v2" />
              </svg>
            </div>
            <span className="text-lg font-extrabold text-white tracking-tight">
              PrimeTv<span className="text-brand-bright">Nashville</span>
            </span>
          </Link>

          {/* DESKTOP NAV */}
          <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-1">
            {navLinks.map((link) =>
              link.hasDropdown === "services" ? (
                <div key={link.href} className="relative" ref={dropdownRef}
                  onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setDropdownOpen(false) }}>
                  <button
                    type="button" aria-expanded={dropdownOpen} aria-controls={dropdownOpen ? "nav-tv-services" : undefined}
                    onClick={() => { setDropdownOpen((v) => !v); setInstallationsOpen(false) }}
                    className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      pathname.startsWith("/services")
                        ? "text-brand-bright"
                        : "text-white/80 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {link.label}
                    <ChevronDown size={14} className={`transition-transform duration-200 ${dropdownOpen ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence>
                    {dropdownOpen && (
                      <motion.div id="nav-tv-services"
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute top-full left-0 mt-2 w-64 rounded-2xl bg-[#111] border border-white/10 shadow-2xl overflow-hidden"
                      >
                        {services.map((s, i) => (
                          <Link key={s.href} href={s.href}
                            className={`flex flex-col px-4 py-3 hover:bg-white/5 transition-colors ${i < services.length - 1 ? "border-b border-white/5" : ""}`}>
                            <span className="text-sm font-semibold text-white">{s.label}</span>
                            <span className="text-xs text-white/70 mt-0.5">{s.desc}</span>
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : link.hasDropdown === "installations" ? (
                <div key={link.href} className="relative" ref={installationsRef}
                  onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setInstallationsOpen(false) }}>
                  <button
                    type="button" aria-expanded={installationsOpen} aria-controls={installationsOpen ? "nav-installations" : undefined}
                    onClick={() => { setInstallationsOpen((v) => !v); setDropdownOpen(false) }}
                    className={`flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                      pathname.startsWith("/home-installation") || pathname.startsWith("/furniture") || pathname.startsWith("/picture") || pathname.startsWith("/wall-installation") || pathname.startsWith("/gazebo")
                        ? "text-brand-bright"
                        : "text-white/80 hover:text-white hover:bg-white/5"
                    }`}
                  >
                    {link.label}
                    <ChevronDown size={14} className={`transition-transform duration-200 ${installationsOpen ? "rotate-180" : ""}`} />
                  </button>
                  <AnimatePresence>
                    {installationsOpen && (
                      <motion.div id="nav-installations"
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="absolute top-full left-0 mt-2 w-72 rounded-2xl bg-[#111] border border-white/10 shadow-2xl overflow-hidden"
                      >
                        {installations.map((s, i) => (
                          <Link key={s.href} href={s.href}
                            className={`flex flex-col px-4 py-3 hover:bg-white/5 transition-colors ${i < installations.length - 1 ? "border-b border-white/5" : ""}`}>
                            <span className="text-sm font-semibold text-white">{s.label}</span>
                            <span className="text-xs text-white/70 mt-0.5">{s.desc}</span>
                          </Link>
                        ))}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={pathname === link.href ? "page" : undefined}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    pathname === link.href
                      ? "text-brand-bright"
                      : "text-white/80 hover:text-white hover:bg-white/5"
                  }`}
                >
                  {link.label}
                </Link>
              )
            )}
          </nav>

          {/* DESKTOP CTA */}
          <div className="hidden xl:flex items-center gap-3 shrink-0">
            <a
              href="tel:+16156690251"
              className="flex items-center gap-2 text-sm text-white/70 hover:text-white transition font-medium"
            >
              <Phone size={14} />
              (615) 669-0251
            </a>
            <Link
              href={bookingHref}
              className="inline-flex items-center gap-2 rounded-full bg-[#E50914] px-5 py-2.5 text-sm font-bold text-white hover:bg-red-700 shadow-lg shadow-red-500/20 hover:shadow-red-500/40 transition-all"
            >
              Book Now
            </Link>
          </div>

          {/* MOBILE TOGGLE */}
          <div className="flex items-center gap-3 xl:hidden">
            <Link href={bookingHref} className="hidden min-h-11 items-center rounded-full bg-brand px-4 text-sm font-bold text-white hover:bg-brand-dark lg:inline-flex">
              Book Now
            </Link>
            <button
              ref={mobileToggle}
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="flex size-11 items-center justify-center rounded-lg text-white transition hover:bg-white/10"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls={mobileOpen ? "mobile-navigation" : undefined}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* ── MOBILE MENU ── */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.nav id="mobile-navigation" aria-label="Main navigation"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: "easeInOut" }}
              className="max-h-[calc(100dvh-6.25rem)] overflow-y-auto overscroll-contain border-t border-white/5 bg-[#0a0a0a] max-lg:max-h-[calc(100dvh-11rem)] xl:hidden"
            >
              <div className="px-4 py-6 space-y-1">
                {navLinks.map((link) =>
                  link.hasDropdown === "services" ? (
                    <div key={link.href}>
                      <p className="px-3 py-2 text-xs font-bold text-white/65 uppercase tracking-widest mt-3 mb-1">
                        TV Services
                      </p>
                      {services.map((s) => (
                        <Link key={s.href} href={s.href}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition-colors">
                          <span className="size-1.5 rounded-full bg-[#E50914] shrink-0" />
                          {s.label}
                        </Link>
                      ))}
                    </div>
                  ) : link.hasDropdown === "installations" ? (
                    <div key={link.href}>
                      <p className="px-3 py-2 text-xs font-bold text-white/65 uppercase tracking-widest mt-3 mb-1">
                        Home Installations
                      </p>
                      {installations.map((s) => (
                        <Link key={s.href} href={s.href}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/80 hover:text-white hover:bg-white/5 transition-colors">
                          <span className="size-1.5 rounded-full bg-[#E50914] shrink-0" />
                          {s.label}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <Link key={link.href} href={link.href}
                      className={`block px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        pathname === link.href
                          ? "text-brand-bright bg-red-500/10"
                          : "text-white/80 hover:text-white hover:bg-white/5"
                      }`}>
                      {link.label}
                    </Link>
                  )
                )}

                {/* Mobile CTAs */}
                <div className="pt-4 mt-4 border-t border-white/5 space-y-3">
                  <a
                    href="tel:+16156690251"
                    className="flex items-center justify-center gap-2 w-full rounded-xl border border-white/10 py-3 text-sm font-semibold text-white hover:bg-white/5 transition"
                  >
                    <Phone size={14} />
                    (615) 669-0251
                  </a>
                  <Link
                    href={bookingHref}
                    className="flex items-center justify-center w-full rounded-xl bg-[#E50914] py-3 text-sm font-bold text-white hover:bg-red-700 transition shadow-lg shadow-red-500/20"
                  >
                    Book Installation
                  </Link>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Spacer so content doesn't hide under nav */}
      <div className={`${announcementVisible ? "h-[calc(36px+64px)]" : "h-16"}`} aria-hidden="true" />
    </>
  )
}
