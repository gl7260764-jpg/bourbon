"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "./login/actions";
import type { AdminBadgeCounts } from "@/lib/admin-badges";
import { ADMIN_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";

const NAV = [
  {
    href: "/admin",
    label: "Dashboard",
    iconPath:
      "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
  },
  {
    href: "/admin/products",
    label: "Products",
    iconPath:
      "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4",
  },
  {
    href: "/admin/trending",
    label: "Trending bottles",
    iconPath: "M13 7h8m0 0v8m0-8l-8 8-4-4-6 6",
  },
  {
    href: "/admin/categories",
    label: "Categories",
    iconPath: "M4 6h16M4 12h16M4 18h16",
  },
  {
    href: "/admin/orders",
    label: "Orders",
    iconPath:
      "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
  },
  {
    href: "/admin/follow-ups",
    label: "Follow-ups",
    iconPath: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
  },
  {
    href: "/admin/messages",
    label: "Messages",
    iconPath:
      "M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z",
  },
  {
    href: "/admin/clients-chat",
    label: "Clients chat",
    iconPath:
      "M21 11.5a8.38 8.38 0 01-9 8.4 8.5 8.5 0 01-3.8-.9L3 21l1.9-5.2A8.38 8.38 0 014 11.5a8.5 8.5 0 018.5-8.5 8.38 8.38 0 018.5 8.5z",
  },
  {
    href: "/admin/chat",
    label: "Storefront chat",
    iconPath:
      "M8 10h.01M12 10h.01M16 10h.01M21 12a9 9 0 11-3.6-7.2L21 3l-1.2 3.4A8.96 8.96 0 0121 12z",
  },
  {
    href: "/admin/subscribers",
    label: "Subscribers",
    iconPath:
      "M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-5.13a4 4 0 11-8 0 4 4 0 018 0zm6 0a4 4 0 11-8 0 4 4 0 018 0z",
  },
  {
    href: "/admin/blocked",
    label: "Blocked",
    iconPath:
      "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636",
  },
  {
    href: "/admin/app-installs",
    label: "App installs",
    iconPath:
      "M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z",
  },
  {
    href: "/admin/campaigns",
    label: "Campaigns",
    iconPath:
      "M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z",
  },
  {
    href: "/admin/notifications",
    label: "Notifications",
    iconPath:
      "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  },
  {
    href: "/admin/analytics",
    label: "Analytics",
    iconPath:
      "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z",
  },
  {
    href: "/admin/payment-methods",
    label: "Payment methods",
    iconPath:
      "M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z",
  },
  {
    href: "/admin/settings",
    label: "Settings",
    iconPath:
      "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
  },
] as const;

/* Which count sits on which nav row. Kept beside NAV rather than inside it so
   NAV stays a flat `as const` — folding an optional field into it would make
   every item a union and force a null on the ten rows that never badge. */
const BADGE_BY_HREF: Record<string, keyof AdminBadgeCounts> = {
  "/admin/messages": "contactMessages",
  "/admin/clients-chat": "clientsChat",
  "/admin/chat": "storefrontChat",
};

const BADGE_POLL_MS = 10_000;

const EMPTY_COUNTS: AdminBadgeCounts = {
  clientsChat: 0,
  storefrontChat: 0,
  contactMessages: 0,
  total: 0,
};

export default function AdminSidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  /* Unread counts for the message rows. Polled, not pushed — Pusher is
     answering 401, and a socket held open on every admin page is far more
     than three numbers are worth. The same request stamps operator presence,
     so "online" tracks the whole panel rather than one open thread. */
  const [counts, setCounts] = useState<AdminBadgeCounts>(EMPTY_COUNTS);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      // A backgrounded tab is not someone at the desk: skipping the poll keeps
      // it out of the presence stamp as well as saving the query.
      if (!isSomeoneHere(ADMIN_IDLE_MS)) return;
      try {
        const res = await fetch("/api/admin/badges", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as AdminBadgeCounts;
        if (!cancelled) setCounts(data);
      } catch {
        /* offline — leave the last known counts up rather than flashing zero */
      }
    };
    load();
    const timer = window.setInterval(load, BADGE_POLL_MS);
    // Returning to the tab is exactly when a stale count is most obvious.
    const stopReturn = onReturn(load, ADMIN_IDLE_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      stopReturn();
    };
    // Re-read on navigation: opening an inbox clears its badge server-side.
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {/* Mobile top bar */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between bg-bourbon-deep text-bourbon-cream px-4 h-14 border-b border-bourbon-gold/20">
        <Link href="/admin" className="font-[family-name:var(--font-playfair)] font-bold tracking-wide">
          Bourbon & Oak
          <span className="text-bourbon-gold text-[10px] tracking-[0.3em] uppercase ml-2">Admin</span>
        </Link>
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label={
            counts.total > 0
              ? `Toggle menu, ${counts.total} unread ${counts.total === 1 ? "message" : "messages"}`
              : "Toggle menu"
          }
          className="relative text-bourbon-cream/80 hover:text-bourbon-gold cursor-pointer"
        >
          {/* The sidebar is closed by default on a phone, so the row badges are
              invisible there. The total rides on the hamburger instead. */}
          {counts.total > 0 && !mobileOpen && (
            <span className="absolute -top-1.5 -right-1.5 z-10 inline-flex items-center justify-center min-w-[1.125rem] h-[1.125rem] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full tabular-nums ring-2 ring-bourbon-deep">
              {counts.total > 9 ? "9+" : counts.total}
            </span>
          )}
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {mobileOpen ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
      </header>

      {/* Sidebar (desktop) + slide-down (mobile when open) */}
      <aside
        className={`${
          mobileOpen ? "block" : "hidden"
        } lg:block lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 bg-bourbon-deep border-r border-bourbon-gold/10 z-30`}
      >
        <div className="hidden lg:block px-6 py-6 border-b border-bourbon-gold/10">
          <Link href="/admin" className="block">
            <span className="font-[family-name:var(--font-playfair)] text-bourbon-cream text-xl font-bold tracking-wide">
              Bourbon & Oak
            </span>
            <span className="block text-bourbon-gold text-[10px] tracking-[0.4em] uppercase mt-1">
              Cellar Admin
            </span>
          </Link>
        </div>

        <nav className="px-3 py-4 space-y-1">
          {NAV.map((item) => {
            const active = isActive(item.href);
            const badgeKey = BADGE_BY_HREF[item.href];
            const count = badgeKey ? counts[badgeKey] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-label={
                  count > 0
                    ? `${item.label}, ${count} unread ${count === 1 ? "message" : "messages"}`
                    : undefined
                }
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium tracking-wide transition-colors ${
                  active
                    ? "bg-bourbon-gold/15 text-bourbon-gold"
                    : "text-bourbon-cream/70 hover:bg-bourbon-cream/5 hover:text-bourbon-cream"
                }`}
              >
                <span className="relative shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={item.iconPath} />
                  </svg>
                  {/* Dot on the icon as well as the count on the right: the
                      sidebar collapses to icons on nothing yet, but the dot is
                      what the eye catches when scanning the rail. */}
                  {count > 0 && (
                    <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-red-500 ring-2 ring-bourbon-deep" />
                  )}
                </span>
                {item.label}
                {count > 0 && (
                  <span className="ml-auto inline-flex items-center justify-center min-w-5 h-5 px-1.5 bg-red-500 text-white text-[10px] font-bold rounded-full tabular-nums animate-pulse-badge">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-4 mt-auto border-t border-bourbon-gold/10 absolute bottom-0 left-0 right-0">
          <Link
            href="/"
            className="flex items-center gap-3 px-3 py-2 text-sm text-bourbon-cream/60 hover:text-bourbon-gold transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            View storefront
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="flex items-center gap-3 w-full px-3 py-2 text-sm text-bourbon-cream/60 hover:text-red-400 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
