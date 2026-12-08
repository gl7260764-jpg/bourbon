"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartContext";

/**
 * A slim bar along the bottom of the screen whenever the cart has something in
 * it: what is in the cart, what it comes to, and one plain Checkout button.
 *
 * Many of the store's shoppers are older, and the only way to check out used to
 * be a 20px bag icon in the header, then a button inside the drawer it
 * opens. This puts the way out on every page, in words, where a thumb rests.
 *
 * It reads the client cart and nothing else — no fetch, and the Checkout link
 * does not prefetch, because a link that is always on screen would otherwise
 * request /checkout on every page view (see the Vercel CPU note in
 * Navbar.tsx). Hovering it still prefetches, which is a click about to happen.
 */

/* Where a checkout bar along the bottom is the wrong thing to show. Checkout
   and its confirmation are the destination itself, and the bar would sit on
   the order form. An invoice is the record of an order already placed, and it
   gets printed. /admin and /unsubscribe never reach this: SiteChrome renders
   them bare, without the cart. */
const HIDDEN_ON = ["/checkout", "/invoice"];

const money = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/* How many thumbnails fit beside the count and the total. Measured against the
   room actually left of the Checkout button (a container query), not the
   window, so the total is never the thing that gets cut short: one thumbnail on
   a 320px phone, two at 390, three at 414, four once there is space.
   Thumbnail i is shown from tier i, and each tier has its own "+N" chip, so the
   number beside the stack is right for what is visible. CSS rather than a
   resize listener: correct on the first paint, and nothing to clean up. */
const THUMB_SHOWN = [
  "flex",
  "hidden @min-[206px]:flex",
  "hidden @min-[232px]:flex",
  "hidden @min-[350px]:flex",
];
const MORE_CHIP = [
  "hidden @min-[180px]:flex @min-[206px]:hidden",
  "hidden @min-[206px]:flex @min-[232px]:hidden",
  "hidden @min-[232px]:flex @min-[350px]:hidden",
  "hidden @min-[350px]:flex",
];

export default function CartBar() {
  const pathname = usePathname();
  const { items, totalItems, subtotal, isOpen, openCart } = useCart();

  const allowedHere = !HIDDEN_ON.some(
    (p) => pathname === p || pathname?.startsWith(`${p}/`),
  );
  /* Room is kept for the bar for as long as the cart has something in it on
     this page — including while the drawer is open and the bar itself steps
     aside. Dropping the spacer then would shift the page under the drawer and
     leave the footer's last line behind the bar once it closed. */
  const reserved = allowedHere && totalItems > 0;
  const shown = reserved && !isOpen;

  /* Tell everything else pinned to the bottom edge to make room. The value is
     in globals.css; this only switches it on. Only while the bar is actually
     up: the cart toast stacks above the open drawer, and lifted it would land
     on the drawer's own Checkout button — which is exactly what "Buy now"
     on a product page does, adding and opening the drawer at once. */
  useEffect(() => {
    if (!shown) return;
    const root = document.documentElement;
    root.dataset.cartBar = "open";
    return () => {
      delete root.dataset.cartBar;
    };
  }, [shown]);

  if (!reserved) return null;

  // Newest first, so the bottle just added is the one in front.
  const recent = items.slice(-THUMB_SHOWN.length).reverse();
  const countLabel = `${totalItems} ${totalItems === 1 ? "item" : "items"}`;
  const total = money.format(subtotal);

  return (
    <>
      {/* In the page flow under the footer, the bar's own height, so the
          footer's last line scrolls clear of it. Dark to match the footer
          rather than flashing the cream page ground on an overscroll. */}
      <div
        aria-hidden="true"
        className="h-[calc(var(--cart-bar-base)+env(safe-area-inset-bottom,0px))] shrink-0 bg-bourbon-deep print:hidden"
      />

      {shown && (
        <aside
          aria-label="Your cart"
          /* The gold top line is an inset shadow rather than a border, so
             the bar is exactly --cart-bar-base tall, the same as its spacer
             and the offset everything else rises by. */
          className="animate-cart-bar-in fixed inset-x-0 bottom-0 z-40 bg-bourbon-deep/95 pb-[env(safe-area-inset-bottom,0px)] shadow-[inset_0_1px_0_rgba(202,138,4,0.45),0_-12px_32px_-12px_rgba(0,0,0,0.55)] backdrop-blur-md print:hidden"
        >
          <div className="mx-auto flex h-[var(--cart-bar-base)] max-w-7xl items-center justify-between gap-3 px-3 sm:gap-6 sm:px-6 lg:px-8">
            {/* Everything left of the button is one control: the drawer is
                where quantities change, so the pictures and the total open
                it. The wrapper takes the leftover width and is what the
                thumbnail tiers measure; the button inside stays the size of
                what it shows, so empty bar is not a hidden tap target. */}
            <div className="@container flex h-full min-w-0 flex-1 items-center">
              <button
                type="button"
                onClick={openCart}
                aria-label={`View your cart: ${countLabel}, ${total}`}
                className="group flex h-full min-w-0 max-w-full cursor-pointer items-center gap-2 text-left sm:gap-4"
              >
                <span className="flex shrink-0 items-center">
                  {recent.map((item, i) => (
                    <span
                      key={item.id}
                      className={`${THUMB_SHOWN[i]} relative h-9 w-9 shrink-0 overflow-hidden bg-bourbon-dark ring-2 ring-bourbon-deep sm:h-10 sm:w-10 ${
                        i > 0 ? "-ml-2.5" : ""
                      }`}
                      style={{ zIndex: recent.length - i }}
                    >
                      {item.image ? (
                        /* No `sizes`, deliberately: the toast and the drawer
                           render this same image the same way, so the browser
                           asks for the URL it already has rather than a new
                           size the image optimiser would have to make. */
                        <Image
                          src={item.image}
                          alt=""
                          fill
                          className="object-cover"
                        />
                      ) : (
                        <BagIcon className="m-auto h-5 w-5 text-bourbon-gold/70" />
                      )}
                    </span>
                  ))}
                  {MORE_CHIP.map((tier, i) => {
                    const more = items.length - Math.min(i + 1, items.length);
                    if (more <= 0) return null;
                    return (
                      <span
                        key={tier}
                        aria-hidden="true"
                        className={`${tier} ml-1 h-9 min-w-9 shrink-0 items-center justify-center border border-bourbon-gold/50 px-1 text-base font-semibold tabular-nums text-bourbon-gold sm:ml-1.5 sm:h-10 sm:min-w-10`}
                      >
                        +{more}
                      </span>
                    );
                  })}
                </span>

                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="truncate text-base text-bourbon-cream/80">
                    {countLabel}
                    <span className="hidden sm:inline"> in your cart</span>
                  </span>
                  <span className="truncate font-[family-name:var(--font-playfair)] text-[19px] font-bold tabular-nums text-bourbon-cream sm:text-xl">
                    {total}
                  </span>
                </span>

                {/* Says out loud that the left side opens something, on screens
                    wide enough to spare the words. */}
                <span className="hidden h-10 shrink-0 items-center gap-1.5 border border-bourbon-cream/25 px-4 text-base text-bourbon-cream transition-colors group-hover:border-bourbon-gold group-hover:text-bourbon-gold md:inline-flex">
                  View cart
                  <svg
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 15l7-7 7 7"
                    />
                  </svg>
                </span>
              </button>
            </div>

            <Link
              href="/checkout"
              prefetch={false}
              className="flex h-12 shrink-0 items-center gap-2 bg-bourbon-gold px-4 text-[17px] font-semibold text-bourbon-deep transition-colors hover:bg-bourbon-amber sm:px-7"
            >
              <svg
                className="h-5 w-5 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <rect x="5" y="11" width="14" height="10" rx="1.5" strokeWidth={1.8} />
                <path
                  strokeLinecap="round"
                  strokeWidth={1.8}
                  d="M8 11V8a4 4 0 118 0v3"
                />
              </svg>
              Checkout
              <svg
                className="hidden h-4 w-4 shrink-0 sm:block"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 8l4 4m0 0l-4 4m4-4H3"
                />
              </svg>
            </Link>
          </div>
        </aside>
      )}
    </>
  );
}

function BagIcon({ className }: { className: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.5}
        d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
      />
    </svg>
  );
}
