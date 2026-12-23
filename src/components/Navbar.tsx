"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartContext";
import SearchOverlay from "./SearchOverlay";
import ShippingTermsBar from "./ShippingTermsBar";
import InstallButton from "./InstallButton";
import { UNREAD_EVENT, publishUnreadCount } from "@/lib/unread-signal";
import { VISITOR_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";
import { useCoalesced, useRealtime } from "@/lib/use-realtime";

const navLinks = [
  { name: "Home", href: "/" },
  { name: "Shop", href: "/shop" },
  { name: "Collection", href: "/collection" },
  { name: "Stories", href: "/blog" },
  { name: "Contact", href: "/contact" },
];

function Logo({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" onClick={onClick} className="flex items-center gap-2 sm:gap-3 group">
      <div className="w-8 h-8 sm:w-10 sm:h-10 border-2 border-bourbon-gold flex items-center justify-center shrink-0 group-hover:bg-bourbon-gold/10 transition-colors">
        <span className="font-[family-name:var(--font-playfair)] text-bourbon-gold text-base sm:text-xl font-bold">
          B
        </span>
      </div>
      <div>
        <span className="font-[family-name:var(--font-playfair)] text-bourbon-cream text-[15px] sm:text-lg font-bold tracking-wide whitespace-nowrap">
          Bourbon & Oak
        </span>
        <span className="block text-bourbon-gold text-[8px] sm:text-[10px] tracking-[0.2em] sm:tracking-[0.3em] uppercase">
          Est. 1876
        </span>
      </div>
    </Link>
  );
}

/* Set once the server says this browser isn't signed in. Most shoppers never
   are, and polling for a badge they cannot have was a server call every 20
   seconds from every open page — a large share of the Vercel CPU budget. Kept
   at module scope so it survives navigation; cleared on the account pages,
   which is where anyone signs in (checkout's sign-in lands there too). */
let knownSignedOut = false;

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  /* Unread replies from us. Polled rather than pushed: the navbar is on every
     page and a socket per page load is far more than a badge is worth. Only
     while signed in — see knownSignedOut. */
  const [unread, setUnread] = useState(0);
  /* A signed-in customer's channel, as the unread endpoint gives it. A reply
     is announced there and the badge fetches at once; the timer below is
     then only their "online" heartbeat. */
  const [channel, setChannel] = useState<string | null>(null);
  const loadUnreadRef = useRef<(() => void) | null>(null);
  const onAnnounced = useCoalesced(() => loadUnreadRef.current?.(), 400);
  const live = useRealtime([channel], onAnnounced);
  const { totalItems, toggleCart } = useCart();
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href.startsWith("/#")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  /* The open menu is the whole screen, so the page under it must not scroll
     with the finger. Escape closes it, and so does widening the window past
     the breakpoint where the menu does not exist, which would otherwise leave
     the page locked behind nothing. */
  useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    const wide = window.matchMedia("(min-width: 768px)");
    const onWide = () => {
      if (wide.matches) setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [mobileOpen]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (pathname?.startsWith("/account")) knownSignedOut = false;
    const load = async () => {
      /* Hidden tab: skip. Beyond saving the query, this endpoint doubles as
         the presence heartbeat the operator reads as "Customer online", and a
         tab left open behind a laptop lid is not someone at the screen. */
      if (!isSomeoneHere(VISITOR_IDLE_MS) || knownSignedOut) return;
      try {
        const res = await fetch("/api/account/unread", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { unread?: number; signedIn?: boolean; channel?: string };
        if (data.signedIn === false) knownSignedOut = true;
        if (!cancelled) setChannel(data.channel ?? null);
        if (cancelled) return;
        const n = Number(data.unread) || 0;
        setUnread(n);
        // The dashboard renders the same number; it listens rather than
        // running a second poll of its own.
        publishUnreadCount(n);
      } catch {
        /* offline or signed out — leave the badge as it is */
      }
    };
    load();
    loadUnreadRef.current = () => void load();
    /* Live, a reply is announced and the badge fetches at once, so the timer
       is only the presence heartbeat: twice inside the 90s "online" window.
       Without Pusher it keeps the old 20s, because then it is the only thing
       telling a customer they have a reply while they sit on a page. */
    const timer = window.setInterval(load, live ? 45_000 : 20_000);
    // Coming back to the tab is the moment a stale badge is most obvious.
    const stopReturn = onReturn(load, VISITOR_IDLE_MS);
    return () => {
      cancelled = true;
      loadUnreadRef.current = null;
      window.clearInterval(timer);
      stopReturn();
    };
  }, [pathname, live]);

  /* The dashboard clears the thread the moment it opens it, which zeroes the
     count server-side. It says so here so the navbar badge drops with it
     instead of hanging around until the next poll. */
  useEffect(() => {
    const onUnread = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      if (typeof n === "number") setUnread(n);
    };
    window.addEventListener(UNREAD_EVENT, onUnread);
    return () => window.removeEventListener(UNREAD_EVENT, onUnread);
  }, []);

  const closeMenu = () => setMobileOpen(false);

  return (
    <>
    <header
      className={`animate-fade-down fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        !isHome || scrolled
          ? "bg-bourbon-deep/95 backdrop-blur-md shadow-lg shadow-black/20"
          : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-20">
          <Logo />

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => {
              const active = isActive(link.href);
              return (
                <Link
                  key={link.name}
                  href={link.href}
                  className={`text-sm tracking-wider uppercase transition-colors duration-300 relative group ${
                    active
                      ? "text-bourbon-gold"
                      : "text-bourbon-cream/80 hover:text-bourbon-gold"
                  }`}
                >
                  {link.name}
                  <span
                    className={`absolute -bottom-1 left-0 h-0.5 bg-bourbon-gold transition-all duration-300 ${
                      active ? "w-full" : "w-0 group-hover:w-full"
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          {/* Right icons */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Renders only while an install is genuinely available. */}
            <InstallButton />
            <button
              onClick={() => setSearchOpen(true)}
              aria-label="Open search"
              className="text-bourbon-cream/70 hover:text-bourbon-gold transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </button>
            {/* This icon was previously a dead button. It now goes to the
                account; /account redirects to sign-in when there's no session,
                so one link serves both states. */}
            <Link
              href="/account"
              aria-label={unread > 0 ? `Your account, ${unread} unread` : "Your account"}
              /* Desktop-only on purpose: a fifth icon leaves 0px between the
                 wordmark and the cluster at 320px. The mobile menu carries a
                 labelled entry instead, clearer than a 20px glyph. */
              className="text-bourbon-cream/70 hover:text-bourbon-gold transition-colors cursor-pointer hidden sm:block"
            >
              <span className="relative block">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                {unread > 0 && (
                  <span className="animate-pop-in absolute -top-2 -right-2 min-w-4 h-4 px-1 bg-bourbon-gold text-bourbon-deep text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </span>
            </Link>
            <button
              onClick={toggleCart}
              className="relative text-bourbon-cream/70 hover:text-bourbon-gold transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
              {totalItems > 0 && (
                <span
                  key={totalItems}
                  className="animate-pop-in absolute -top-2 -right-2 w-4 h-4 bg-bourbon-gold text-bourbon-deep text-[10px] font-bold rounded-full flex items-center justify-center"
                >
                  {totalItems > 9 ? "9+" : totalItems}
                </span>
              )}
            </button>
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              className="md:hidden text-bourbon-cream/70 hover:text-bourbon-gold transition-colors cursor-pointer"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Terms strip. Open exactly when the header has a solid background —
          the same condition that drives the header's own styling above, so the
          two can never disagree. */}
      <ShippingTermsBar show={!isHome || scrolled} />
    </header>

    {/* Mobile menu: the whole screen, above everything including the chat
        launcher. It lives outside <header> on purpose: the header's entry
        animation leaves a transform on it and it has a backdrop blur, and
        either one turns `position: fixed` into "fixed to the header", which
        is what kept the old menu a dropdown the height of its links. The
        link list scrolls on its own when it is taller than the screen. */}
    <div
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      className={`md:hidden fixed inset-0 z-[95] flex flex-col bg-bourbon-deep transition-[opacity,visibility] duration-300 ${
        mobileOpen ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"
      }`}
    >
      <div className="shrink-0 pt-[env(safe-area-inset-top)] border-b border-bourbon-gold/20">
        <div className="flex items-center justify-between h-14 px-4">
          <Logo onClick={closeMenu} />
          <button
            type="button"
            onClick={closeMenu}
            aria-label="Close menu"
            className="-mr-1 p-1 text-bourbon-cream/70 hover:text-bourbon-gold transition-colors cursor-pointer"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <ul className="flex flex-col">
          {navLinks.map((link) => {
            const active = isActive(link.href);
            return (
              <li key={link.name} className="border-b border-bourbon-cream/10">
                <Link
                  href={link.href}
                  onClick={closeMenu}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center justify-between py-4 font-[family-name:var(--font-playfair)] text-2xl transition-colors ${
                    active ? "text-bourbon-gold" : "text-bourbon-cream hover:text-bourbon-gold"
                  }`}
                >
                  {link.name}
                  <svg className="w-5 h-5 text-bourbon-gold/60" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                  </svg>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Account. The icon beside the cart is hidden below sm, so this is a
            phone's only route to /account or to signing in. /account
            redirects to sign-in when there is no session, so one entry serves
            both states. */}
        <Link
          href="/account"
          onClick={closeMenu}
          className="mt-6 flex items-center gap-3 text-bourbon-gold hover:text-bourbon-amber text-sm tracking-wider uppercase transition-colors py-3"
        >
          <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
            />
          </svg>
          Sign in / My account
          {unread > 0 && (
            <span className="ml-auto min-w-5 h-5 px-1.5 bg-bourbon-gold text-bourbon-deep text-[10px] font-bold rounded-full flex items-center justify-center tabular-nums">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      </nav>
    </div>
    </>
  );
}
