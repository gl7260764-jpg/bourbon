"use client";

import { useEffect, useRef, useState } from "react";
import { SHIPPABLE_STATES } from "@/lib/shipping-states";
import Image from "next/image";
import Link from "next/link";
import {
  FREE_SHIPPING_THRESHOLD,
  MIN_ORDER_TOTAL,
  amountToFreeShipping,
  amountToMinimum,
  meetsMinimum,
} from "@/lib/commerce";
import {
  ADD_ONS,
  APP_INSTALL_DISCOUNT_PERCENT,
  GIFT_NOTE_MAX_LENGTH,
  SHIPPING_CHOICES,
  SUBSCRIBER_DISCOUNT_PERCENT,
  cleanGiftNote,
  priceOrder,
  shippingCostFor,
  type AddOnId,
  type ShippingChoice,
} from "@/lib/order-pricing";
import type { OrderSnapshot } from "@/lib/order-snapshot";
import { useCart } from "@/components/CartContext";
import DiscountLabel from "@/components/DiscountLabel";
import { useRouter } from "next/navigation";
import {
  clearProfile,
  loadProfile,
  saveProfile,
  type SavedProfile,
} from "./profileStorage";
import {
  formatUsPhone,
  isValidUsPhone,
  toE164Us,
  US_PHONE_ERROR,
} from "@/lib/phone";
import {
  // AmexLogo, // unused while credit card payment is disabled
  ApplePayLogo,
  BitcoinLogo,
  CashAppLogo,
  ChimeLogo,
  EthereumLogo,
  // MastercardLogo, // unused while credit card payment is disabled
  // VisaLogo, // unused while credit card payment is disabled
  ZelleLogo,
} from "./Logos";

interface PaymentOption {
  id: string;
  label: string;
  detail: string;
  logos: React.ReactNode;
  discount?: number;
}

// Brand marks for the rails we ship artwork for, keyed by payment key.
// A method the operator adds from the admin panel simply renders without a
// logo rather than breaking the layout.
const PAYMENT_LOGOS: Record<string, React.ReactNode> = {
  chime: <ChimeLogo />,
  zelle: <ZelleLogo />,
  "cash-app": <CashAppLogo />,
  "apple-pay": <ApplePayLogo />,
  crypto: (
    <div className="flex items-center gap-2">
      <BitcoinLogo />
      <EthereumLogo />
    </div>
  ),
};

// Display-only default for the fallback list and the marketing copy. The rate
// actually applied to an order comes from the PaymentOption row, server-side.
const CRYPTO_DISCOUNT_RATE = 0.1;

// Fallback used only if /api/payment-options is unreachable, so checkout can
// still take an order rather than showing an empty payment step.
const FALLBACK_PAYMENT_OPTIONS: PaymentOption[] = [
  // Credit/Debit card payment temporarily disabled.
  // {
  //   id: "card",
  //   label: "Credit or Debit Card",
  //   detail: "Visa, Mastercard, Amex",
  //   logos: (
  //     <div className="flex items-center gap-1.5">
  //       <VisaLogo />
  //       <MastercardLogo />
  //       <AmexLogo />
  //     </div>
  //   ),
  // },
  {
    id: "chime",
    label: "Chime",
    detail: "Pay from your Chime account via Pay Anyone.",
    logos: <ChimeLogo />,
  },
  {
    id: "zelle",
    label: "Zelle",
    detail: "Send from your bank app — no fees, arrives in minutes.",
    logos: <ZelleLogo />,
  },
  {
    id: "cash-app",
    label: "Cash App",
    detail: "Pay to our $Cashtag from the Cash App.",
    logos: <CashAppLogo />,
  },
  {
    id: "apple-pay",
    label: "Apple Pay",
    detail: "Touch ID or Face ID confirmation.",
    logos: <ApplePayLogo />,
  },
  {
    id: "crypto",
    label: "Cryptocurrency",
    detail: "Pay with Bitcoin, Ethereum, USDC. Settles in ~10 minutes.",
    logos: (
      <div className="flex items-center gap-2">
        <BitcoinLogo />
        <EthereumLogo />
      </div>
    ),
    discount: CRYPTO_DISCOUNT_RATE,
  },
];

function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor: string }) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-bourbon-stone text-[10px] tracking-widest uppercase mb-1.5"
    >
      {children}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full bg-white border border-bourbon-deep/15 px-3 py-3 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors ${props.className ?? ""}`}
    />
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** How long the email field must sit still before its discounts are asked
 *  about — the half-typed addresses in between are not worth a request. */
const ELIGIBILITY_DEBOUNCE_MS = 700;

/** The server's answer for one address. `known: false` means "not an address
 *  this browser is connected to", and says nothing about the person. */
interface Eligibility {
  email: string;
  known: boolean;
  subscriber: boolean;
  appInstall: boolean;
}

const money = (n: number) => `$${n.toFixed(2)}`;

/** A box with a ribbon — the Mystery Box. Drawn, not photographed. */
function MysteryBoxIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="8" width="18" height="4" rx="0.5" />
      <path d="M5 12v8.5h14V12" />
      <path d="M12 8v12.5" />
      <path d="M12 8c-1.6-3.2-5.6-3.4-5.6-1.1C6.4 8 9.2 8 12 8Z" />
      <path d="M12 8c1.6-3.2 5.6-3.4 5.6-1.1C17.6 8 14.8 8 12 8Z" />
    </svg>
  );
}

/** A folded card with a written line — the Gift Note. */
function GiftNoteIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="5" width="18" height="14" rx="1" />
      <path d="M3 6.5 12 12.5 21 6.5" />
      <path d="M7 16h4" />
    </svg>
  );
}

const ADD_ON_ICONS: Record<AddOnId, React.ReactNode> = {
  "mystery-box": <MysteryBoxIcon />,
  "gift-note": <GiftNoteIcon />,
};

/**
 * One tick row in the order card. The structure follows the add-on strip on
 * the hoodies store — tick, small picture, bold name, price on the right, the
 * rows sitting on a tinted band — in bourbon's gold and type, and sized up so
 * the tick and the label are an easy target.
 */
function AddOnTick({
  id,
  checked,
  onChange,
  children,
}: {
  id: AddOnId;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children?: React.ReactNode;
}) {
  const addOn = ADD_ONS[id];
  return (
    <li>
      <label className="flex cursor-pointer items-center gap-3 px-3 py-3.5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-bourbon-gold has-[:focus-visible]:-outline-offset-2">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <span
          aria-hidden
          className={`flex items-center justify-center w-6 h-6 shrink-0 border-2 transition-colors ${
            checked
              ? "bg-bourbon-gold border-bourbon-gold"
              : "bg-white border-bourbon-gold/70"
          }`}
        >
          {checked && (
            <svg className="w-3.5 h-3.5 text-bourbon-deep" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.5} d="M5 13l4 4L19 7" />
            </svg>
          )}
        </span>
        <span
          aria-hidden
          className="flex items-center justify-center w-11 h-11 shrink-0 bg-white border border-bourbon-gold/30 text-bourbon-gold"
        >
          {ADD_ON_ICONS[id]}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block text-bourbon-deep text-[15px] font-bold leading-tight">
            {addOn.label}
          </span>
          <span className="block text-bourbon-stone text-xs leading-snug mt-0.5">
            {addOn.description}
          </span>
        </span>
        <span className="text-bourbon-deep text-[15px] font-bold whitespace-nowrap tabular-nums">
          {money(addOn.price)}
        </span>
      </label>
      {children}
    </li>
  );
}

function StepHeading({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-bourbon-deep text-bourbon-cream text-xs font-bold">
        {n}
      </span>
      <h2 className="font-[family-name:var(--font-playfair)] text-xl sm:text-2xl font-bold text-bourbon-deep">
        {title}
      </h2>
    </div>
  );
}

/** Order numbers are minted in the browser so the confirmation page has one
 *  to show even if the request fails mid-flight. Module scope keeps the
 *  randomness out of render. */
function newOrderNumber(): string {
  return "BO-" + Math.random().toString(36).slice(2, 10).toUpperCase();
}

const EMPTY_ADDRESS = {
  fullName: "",
  line1: "",
  line2: "",
  city: "",
  region: "",
  postal: "",
  country: "US",
};

/**
 * The form only exists once there is a cart, and the cart only exists in the
 * browser — the server always renders it empty. So CheckoutForm is never
 * server-rendered, and its fields can start from the profile saved on this
 * device directly, instead of being filled in by an effect after mount.
 */
export default function CheckoutClient() {
  const { items } = useCart();
  if (items.length === 0) return <EmptyCart />;
  return <CheckoutForm />;
}

function EmptyCart() {
  return (
    <main className="bg-bourbon-cream min-h-screen pt-24 sm:pt-32 pb-20 px-4">
      <div className="max-w-xl mx-auto text-center">
        <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep mb-3">
          Your cart is empty
        </h1>
        <p className="text-bourbon-stone mb-8">
          Add a bottle or two and we&apos;ll get you to checkout.
        </p>
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 px-8 py-4 bg-bourbon-gold text-bourbon-deep font-semibold tracking-widest uppercase text-xs hover:bg-bourbon-amber transition-colors"
        >
          Browse the Shop
        </Link>
      </div>
    </main>
  );
}

function CheckoutForm() {
  const router = useRouter();
  const { items, subtotal, clearCart } = useCart();

  /* Prefilled from the profile saved on this device. A profile saved before
     delivery was restricted to the US may carry another country; the field is
     no longer editable, so honouring it would strand the customer on an
     address they cannot correct — it is forced back to US. */
  const [savedProfile, setSavedProfile] = useState<SavedProfile | null>(loadProfile);
  const [contact, setContact] = useState(
    () => savedProfile?.contact ?? { email: "", phone: "" },
  );
  const [address, setAddress] = useState(() =>
    savedProfile ? { ...savedProfile.address, country: "US" } : EMPTY_ADDRESS,
  );
  const [paymentId, setPaymentId] = useState<string>("chime");
  // Payment rails come from the database so the operator can change account
  // details or add a method without a deploy.
  const [paymentOptions, setPaymentOptions] = useState<PaymentOption[]>(
    FALLBACK_PAYMENT_OPTIONS,
  );
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [phoneTouched, setPhoneTouched] = useState(false);

  const [saveForLater, setSaveForLater] = useState(true);

  const [shippingChoice, setShippingChoice] = useState<ShippingChoice>("standard");
  const [mysteryBox, setMysteryBox] = useState(false);
  const [giftNote, setGiftNote] = useState(false);
  const [giftNoteMessage, setGiftNoteMessage] = useState("");
  const [giftNoteTouched, setGiftNoteTouched] = useState(false);
  const giftNoteField = useRef<HTMLTextAreaElement>(null);

  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const emailKey = contact.email.trim().toLowerCase();
  const emailLooksValid = EMAIL_RE.test(emailKey);

  /* Ask once the address has settled whether it has one-time discounts to
     show. The server only answers for an address this browser is already
     connected to (signed in, gave it to the newsletter, or the installed app
     knows it); for anyone else it says "not known" and the discounts are
     worked out when the order is placed. Either way the order route decides
     for itself — this only lets the summary show the lines in advance. */
  useEffect(() => {
    if (!emailLooksValid) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      fetch("/api/checkout/discounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailKey }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            data: { known?: boolean; subscriber?: boolean; appInstall?: boolean } | null,
          ) => {
            if (cancelled || !data) return;
            setEligibility({
              email: emailKey,
              known: data.known === true,
              subscriber: data.subscriber === true,
              appInstall: data.appInstall === true,
            });
          },
        )
        .catch(() => {
          // No preview is fine: the order route still applies what is owed.
        });
    }, ELIGIBILITY_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [emailKey, emailLooksValid]);

  // An answer only counts for the address it was asked about, so editing the
  // email drops the lines at once rather than after the next round trip.
  const preview =
    eligibility && eligibility.email === emailKey && eligibility.known
      ? eligibility
      : null;

  // Load the operator-configured payment rails.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/payment-options")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { key: string; label: string; detail: string | null; discountRate: number }[] | null) => {
        if (cancelled || !Array.isArray(data) || data.length === 0) return;
        const mapped: PaymentOption[] = data.map((o) => ({
          id: o.key,
          label: o.label,
          detail: o.detail ?? "",
          logos: PAYMENT_LOGOS[o.key] ?? null,
          discount: o.discountRate > 0 ? o.discountRate : undefined,
        }));
        setPaymentOptions(mapped);
        // Keep the selection valid if the configured rails changed.
        setPaymentId((current) =>
          mapped.some((m) => m.id === current) ? current : mapped[0].id,
        );
      })
      .catch(() => {
        // Keep the fallback list — an order is better than a dead checkout.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleForgetSaved = () => {
    clearProfile();
    setSavedProfile(null);
    setContact({ email: "", phone: "" });
    setAddress(EMPTY_ADDRESS);
  };

  const paymentOption =
    paymentOptions.find((p) => p.id === paymentId) ?? paymentOptions[0];

  /* Every figure in the summary comes from priceOrder, the same function the
     orders route charges with, so the two cannot drift. Only the one-time
     discounts can differ: for an address the server would not discuss in
     advance, they appear on the confirmation instead of here. */
  const pricing = priceOrder({
    subtotal,
    shipping: shippingChoice,
    mysteryBox,
    giftNote,
    subscriber: preview?.subscriber === true,
    appInstall: preview?.appInstall === true,
    paymentRate: paymentOption?.discount ?? 0,
    paymentLabel: paymentOption?.label ?? null,
  });
  const shippingCost = pricing.shippingCost;
  const total = pricing.total;
  /* Tax was removed from the storefront; the field stays at zero so the
     snapshot and the historical order columns keep the same shape. */
  const tax = 0;
  // The minimum and free shipping are both about bottles; add-ons never count.
  const belowMinimum = !meetsMinimum(subtotal);
  const toMinimum = amountToMinimum(subtotal);
  const toFreeShipping = amountToFreeShipping(subtotal);

  const giftNoteText = cleanGiftNote(giftNoteMessage);
  const giftNoteMissing = giftNote && giftNoteText.length === 0;

  const handleGiftNoteToggle = (checked: boolean) => {
    setGiftNote(checked);
    setGiftNoteTouched(false);
    // Straight to the box they now have to fill in.
    if (checked) requestAnimationFrame(() => giftNoteField.current?.focus());
  };

  const phoneValid = isValidUsPhone(contact.phone);

  const canPlace =
    !giftNoteMissing &&
    items.length > 0 &&
    contact.email.includes("@") &&
    phoneValid &&
    address.fullName.trim() &&
    address.line1.trim() &&
    address.city.trim() &&
    /* The API has always rejected a missing region, but the button did not
       check it — so this was reachable as a generic "could not place your
       order" after submit. */
    address.region.trim() &&
    address.postal.trim();

  const handlePlaceOrder = async () => {
    if (!canPlace || placing) return;
    setPlaceError(null);
    setPlacing(true);

    const orderNumber = newOrderNumber();

    const contactOut = {
      ...contact,
      phone: toE164Us(contact.phone) ?? contact.phone,
    };

    /* What the summary showed, for the confirmation page to fall back on if it
       cannot read the order back from the server. Never sent: the server
       prices the order itself. */
    const snapshot: OrderSnapshot = {
      orderNumber,
      placedAt: new Date().toISOString(),
      contact: contactOut,
      address: { ...address },
      shipping: {
        id: shippingChoice,
        label: SHIPPING_CHOICES[shippingChoice].label,
        detail: SHIPPING_CHOICES[shippingChoice].detail,
        cost: shippingCost,
      },
      payment: {
        id: paymentId,
        label: paymentOption.label,
        discountRate: paymentOption.discount ?? 0,
      },
      items: items.map((it) => ({
        id: String(it.id),
        name: it.name,
        image: it.image,
        age: it.age ?? null,
        price: it.price,
        quantity: it.quantity,
      })),
      discountLines: pricing.discountLines.map((l) => ({
        kind: l.kind,
        label: l.label,
        amount: l.amount,
      })),
      addOns: pricing.addOnLines,
      giftNoteMessage: giftNote ? giftNoteText : null,
      totals: {
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        shippingCost,
        addOns: pricing.addOnsTotal,
        tax,
        total,
      },
    };

    /* What the server is told: choices only. Which bottles and how many,
       which shipping method, which add-ons and the card's words, which
       payment rail. No price, no discount, no eligibility — the route works
       every figure out from the catalogue and the database. */
    const order = {
      orderNumber,
      contact: contactOut,
      address: { ...address },
      shipping: { id: shippingChoice },
      addOns: {
        mysteryBox,
        giftNote,
        giftNoteMessage: giftNote ? giftNoteText : "",
      },
      payment: { id: paymentId },
      items: items.map((it) => ({
        id: String(it.id),
        image: it.image,
        quantity: it.quantity,
      })),
    };

    // Always write to sessionStorage first as a fallback — the confirmation
    // page can still render even if the API call hiccups before navigation.
    try {
      sessionStorage.setItem(
        "bourbon:last-order",
        JSON.stringify(snapshot)
      );
    } catch {
      // sessionStorage may be unavailable (private mode); proceed anyway
    }

    let nextStop: "chat" | "confirmation" = "confirmation";

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(order),
      });

      if (!res.ok) {
        let message = "Could not place your order. Please try again.";
        try {
          const data = (await res.json()) as { error?: string };
          if (data?.error) message = data.error;
        } catch {
          // ignore JSON parse errors
        }
        setPlaceError(message);
        setPlacing(false);
        return;
      }

      /* The server decides where this ends. It only says "chat" when the buyer
         is actually signed in AND the thread was opened — otherwise the
         dashboard would bounce them to a sign-in page, which is a worse ending
         than the confirmation page they used to get. */
      try {
        const data = (await res.json()) as { next?: string };
        if (data?.next === "chat") nextStop = "chat";
      } catch {
        /* a body we cannot read is not worth failing a placed order over */
      }
    } catch {
      setPlaceError(
        "Network error while placing your order. Please check your connection and try again."
      );
      setPlacing(false);
      return;
    }

    // Persist contact + address for next time, or honor opt-out
    if (saveForLater) {
      saveProfile({ contact: { ...contact }, address: { ...address } });
    } else if (savedProfile) {
      clearProfile();
    }

    clearCart();
    /* Straight into their messages, where a receipt and a greeting are already
       waiting. The confirmation route still works for older email links. */
    router.push(
      nextStop === "chat"
        ? "/account?chat=1"
        : `/checkout/confirmation?order=${encodeURIComponent(orderNumber)}`,
    );
  };

  return (
    <main className="bg-bourbon-cream min-h-screen pt-24 sm:pt-32 pb-16 sm:pb-20">
      {/* Full-screen preloader shown while the order is being placed */}
      {placing && (
          <div
            className="animate-fade-in fixed inset-0 z-[100] bg-bourbon-deep/80 backdrop-blur-sm flex items-center justify-center px-6"
            aria-live="polite"
            aria-busy="true"
            role="status"
          >
            <div className="bg-bourbon-cream max-w-sm w-full px-8 py-10 text-center border border-bourbon-gold/40 shadow-2xl">
              <div className="relative mx-auto mb-6 w-14 h-14">
                <span className="absolute inset-0 rounded-full border-2 border-bourbon-deep/15" />
                <span className="absolute inset-0 rounded-full border-2 border-transparent border-t-bourbon-gold animate-spin" />
              </div>
              <p className="text-bourbon-gold text-[10px] tracking-[0.3em] uppercase mb-2">
                Processing
              </p>
              <h2 className="font-[family-name:var(--font-playfair)] text-2xl font-bold text-bourbon-deep mb-2">
                Placing your order
              </h2>
              <p className="text-bourbon-stone text-sm">
                Hang tight while we confirm your details and send your receipt.
              </p>
            </div>
          </div>
        )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 sm:mb-12">
          <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-2">
            Final Step
          </p>
          <h1 className="font-[family-name:var(--font-playfair)] text-4xl sm:text-5xl font-bold text-bourbon-deep">
            Checkout
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-8 lg:gap-12">
          {/* Form */}
          <div className="space-y-6">
            {/* Contact */}
            <section className="bg-white border border-bourbon-deep/10 p-5 sm:p-7">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <StepHeading n={1} title="Contact information" />
                {savedProfile && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-bourbon-gold/15 text-bourbon-deep font-semibold tracking-widest uppercase text-[10px]">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414L8.414 15a1 1 0 01-1.414 0L3.293 11.293a1 1 0 011.414-1.414L7.707 12.879l7.586-7.586a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Prefilled
                    </span>
                    <button
                      type="button"
                      onClick={handleForgetSaved}
                      className="text-bourbon-stone hover:text-red-500 underline underline-offset-2 transition-colors cursor-pointer"
                    >
                      Forget saved info
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={contact.email}
                    onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="phone">Phone</FieldLabel>
                  <Input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    maxLength={14}
                    placeholder="(502) 555-0199"
                    aria-invalid={phoneTouched && !phoneValid}
                    aria-describedby={
                      phoneTouched && !phoneValid ? "phone-error" : undefined
                    }
                    value={contact.phone}
                    /* Formatted as they type so the shape of a US number is
                       obvious before they ever hit submit. */
                    onChange={(e) =>
                      setContact({ ...contact, phone: formatUsPhone(e.target.value) })
                    }
                    onBlur={() => setPhoneTouched(true)}
                    className={
                      phoneTouched && !phoneValid
                        ? "border-red-500 focus:border-red-500"
                        : ""
                    }
                  />
                  {phoneTouched && !phoneValid && (
                    <p id="phone-error" role="alert" className="mt-1.5 text-red-600 text-xs">
                      {US_PHONE_ERROR}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Address */}
            <section className="bg-white border border-bourbon-deep/10 p-5 sm:p-7">
              <StepHeading n={2} title="Delivery address" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="fullName">Full name</FieldLabel>
                  <Input
                    id="fullName"
                    autoComplete="name"
                    value={address.fullName}
                    onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <FieldLabel htmlFor="line1">Address</FieldLabel>
                  <Input
                    id="line1"
                    autoComplete="address-line1"
                    placeholder="123 Bourbon St"
                    value={address.line1}
                    onChange={(e) => setAddress({ ...address, line1: e.target.value })}
                  />
                </div>
                {/* <div className="sm:col-span-2">
                   <FieldLabel htmlFor="line2">Apt, suite, etc. (optional)</FieldLabel> 
                  <Input
                    id="line2"
                    autoComplete="address-line2"
                    value={address.line2}
                    onChange={(e) => setAddress({ ...address, line2: e.target.value })}
                  />
                </div> */}
                <div>
                  <FieldLabel htmlFor="city">City</FieldLabel>
                  <Input
                    id="city"
                    autoComplete="address-level2"
                    value={address.city}
                    onChange={(e) => setAddress({ ...address, city: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="region">State</FieldLabel>
                  {/* A selector, not a text field. Spirits may only be shipped
                      by a retailer into a few jurisdictions, so a free-text box
                      invited an order we would have to cancel after taking the
                      customer's money. Offering only what we can actually ship
                      turns that refusal into something they learn before they
                      have filled the rest of the form. The API re-checks it —
                      see the order route; this list is convenience, not the
                      rule. */}
                  <select
                    id="region"
                    autoComplete="address-level1"
                    value={address.region}
                    onChange={(e) => setAddress({ ...address, region: e.target.value })}
                    className="w-full bg-white border border-bourbon-deep/15 px-3 py-3 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors"
                  >
                    <option value="">Select a state</option>
                    {SHIPPABLE_STATES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1.5 text-bourbon-stone text-xs">
                    Only states where we are licensed to ship spirits are
                    listed.{" "}
                    <a
                      href="/shipping"
                      className="text-bourbon-gold underline underline-offset-2"
                    >
                      Why so few?
                    </a>
                  </p>
                </div>
                <div>
                  <FieldLabel htmlFor="postal">ZIP / Postal</FieldLabel>
                  <Input
                    id="postal"
                    autoComplete="postal-code"
                    value={address.postal}
                    onChange={(e) => setAddress({ ...address, postal: e.target.value })}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="country">Country</FieldLabel>
                  {/* Fixed, not chosen. `readOnly` rather than `disabled` so it
                      stays focusable and is still announced by screen readers;
                      the value is forced to US in state and re-checked by the
                      API, so this is not the only thing holding the rule. */}
                  <input
                    id="country"
                    readOnly
                    aria-readonly="true"
                    tabIndex={-1}
                    value="United States"
                    className="w-full bg-bourbon-cream border border-bourbon-deep/15 px-3 py-3 text-bourbon-stone text-sm cursor-not-allowed focus:outline-none"
                  />
                  <p className="mt-1.5 text-bourbon-stone text-xs">
                    We currently ship within the United States only.
                  </p>
                </div>
              </div>

              {/* Save profile */}
              <label className="mt-5 pt-4 border-t border-bourbon-deep/10 flex items-start gap-3 cursor-pointer group">
                <span
                  className={`mt-0.5 flex items-center justify-center w-5 h-5 border-2 transition-all shrink-0 ${
                    saveForLater
                      ? "bg-bourbon-gold border-bourbon-gold"
                      : "bg-white border-bourbon-deep/30 group-hover:border-bourbon-deep/60"
                  }`}
                  aria-hidden
                >
                  {saveForLater && (
                    <svg className="w-3 h-3 text-bourbon-deep" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={saveForLater}
                  onChange={(e) => setSaveForLater(e.target.checked)}
                  className="sr-only"
                />
                <span className="flex-1">
                  <span className="block text-bourbon-deep text-sm font-semibold">
                    {savedProfile
                      ? "Keep this contact & address saved on this device"
                      : "Save this contact & address for faster checkout next time"}
                  </span>
                  <span className="block text-bourbon-stone text-xs mt-0.5">
                    Stored only in your browser. Uncheck and place an order to forget it.
                  </span>
                </span>
              </label>
            </section>

            {/* Shipping speed. Two big, plainly priced choices — many of our
                buyers are older, and a $40 difference must never hide in
                small print. Native radios underneath, so arrow keys and
                screen readers treat them as one choice. */}
            <section className="bg-white border border-bourbon-deep/10 p-5 sm:p-7">
              <StepHeading n={3} title="Shipping" />
              <div
                role="radiogroup"
                aria-label="Shipping speed"
                className="grid grid-cols-1 sm:grid-cols-2 gap-3"
              >
                {(["standard", "express"] as const).map((choice) => {
                  const selected = shippingChoice === choice;
                  const info = SHIPPING_CHOICES[choice];
                  const cost = shippingCostFor(choice, subtotal);
                  return (
                    <label
                      key={choice}
                      className={`flex items-start gap-4 p-5 border-2 cursor-pointer transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-bourbon-gold has-[:focus-visible]:outline-offset-2 ${
                        selected
                          ? "border-bourbon-gold bg-bourbon-gold/5"
                          : "border-bourbon-deep/15 hover:border-bourbon-deep/40"
                      }`}
                    >
                      <input
                        type="radio"
                        name="shipping"
                        value={choice}
                        checked={selected}
                        onChange={() => setShippingChoice(choice)}
                        className="sr-only"
                      />
                      <span
                        aria-hidden
                        className={`mt-1 flex items-center justify-center w-6 h-6 rounded-full border-2 shrink-0 ${
                          selected ? "border-bourbon-gold" : "border-bourbon-deep/30"
                        }`}
                      >
                        {selected && <span className="w-3 h-3 rounded-full bg-bourbon-gold" />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-bourbon-deep text-lg font-bold leading-tight">
                            {info.short}
                          </span>
                          <span className="font-[family-name:var(--font-playfair)] text-xl font-bold text-bourbon-deep whitespace-nowrap tabular-nums">
                            {cost === 0 ? "Free" : money(cost)}
                          </span>
                        </span>
                        <span className="block text-bourbon-stone text-sm mt-1">
                          {info.detail}
                        </span>
                        <span className="block text-bourbon-stone text-xs mt-1.5">
                          {choice === "standard"
                            ? cost === 0
                              ? `Free on bottles over $${FREE_SHIPPING_THRESHOLD}`
                              : `Free once your bottles reach $${FREE_SHIPPING_THRESHOLD}`
                            : "One flat price on any order"}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* Payment */}
            <section className="bg-white border border-bourbon-deep/10 p-5 sm:p-7">
              <StepHeading n={4} title="Payment method" />
              <div className="space-y-3">
                {paymentOptions.map((opt) => {
                  const selected = paymentId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPaymentId(opt.id)}
                      className={`w-full text-left flex items-start gap-4 p-4 border-2 transition-all cursor-pointer ${
                        selected
                          ? "border-bourbon-gold bg-bourbon-gold/5"
                          : "border-bourbon-deep/10 hover:border-bourbon-deep/30"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex items-center justify-center w-5 h-5 rounded-full border-2 shrink-0 ${
                          selected ? "border-bourbon-gold" : "border-bourbon-deep/30"
                        }`}
                      >
                        {selected && <span className="w-2.5 h-2.5 rounded-full bg-bourbon-gold" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <span className="text-bourbon-deep font-semibold text-sm">{opt.label}</span>
                          {opt.discount && (
                            <span className="px-2 py-0.5 bg-bourbon-gold text-bourbon-deep text-[10px] font-bold tracking-widest uppercase">
                              Save {Math.round(opt.discount * 100)}%
                            </span>
                          )}
                        </div>
                        <p className="text-bourbon-stone text-xs">{opt.detail}</p>
                      </div>
                      <div className="shrink-0">{opt.logos}</div>
                    </button>
                  );
                })}
              </div>

              {/* Card details form temporarily disabled along with the card payment option. */}
              {/* <AnimatePresence initial={false}>
                {paymentId === "card" && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <FieldLabel htmlFor="cc-number">Card number</FieldLabel>
                        <Input id="cc-number" autoComplete="cc-number" placeholder="1234 1234 1234 1234" inputMode="numeric" />
                      </div>
                      <div>
                        <FieldLabel htmlFor="cc-exp">Expiration</FieldLabel>
                        <Input id="cc-exp" autoComplete="cc-exp" placeholder="MM / YY" inputMode="numeric" />
                      </div>
                      <div>
                        <FieldLabel htmlFor="cc-cvc">CVC</FieldLabel>
                        <Input id="cc-cvc" autoComplete="cc-csc" placeholder="123" inputMode="numeric" />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence> */}

              {paymentId === "crypto" && (
                <div className="animate-fade-in overflow-hidden">
                  <div className="mt-5 p-4 bg-bourbon-gold/10 border border-bourbon-gold/30 text-bourbon-deep text-sm">
                    <p className="font-semibold mb-1">10% off applied to your subtotal.</p>
                    <p className="text-bourbon-stone text-xs">
                      After placing the order you&apos;ll see a wallet address and QR for BTC, ETH, or USDC. Order confirms when the network confirms (~10 min for BTC).
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Order summary */}
          <aside>
            <div className="lg:sticky lg:top-28 bg-white border border-bourbon-deep/10 p-5 sm:p-6">
              <h2 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-bourbon-deep mb-4 pb-4 border-b border-bourbon-deep/10">
                Order summary
              </h2>

              {/* Items */}
              <ul className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li key={item.id} className="flex gap-3">
                    <div className="relative w-14 h-14 shrink-0 bg-bourbon-deep/5 overflow-hidden">
                      <Image src={item.image} alt={item.name} fill className="object-cover" sizes="56px" />
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-bourbon-deep text-bourbon-cream text-[10px] font-bold flex items-center justify-center">
                        {item.quantity}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-bourbon-deep text-sm font-semibold leading-tight truncate">{item.name}</p>
                      {item.age && (
                        <p className="text-bourbon-stone text-[11px] tracking-widest uppercase mt-0.5">{item.age}</p>
                      )}
                    </div>
                    <span className="text-bourbon-deep text-sm font-semibold whitespace-nowrap">
                      ${(item.price * item.quantity).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>

              {/* Add-ons. Never pre-ticked: an extra the buyer did not ask for
                  is a charge they did not agree to. */}
              <div className="mt-5 pt-5 border-t border-bourbon-deep/10">
                <p className="text-bourbon-stone text-[10px] tracking-widest uppercase mb-2.5">
                  Add to your order
                </p>
                <ul className="border border-bourbon-gold/40 bg-bourbon-gold/10 divide-y divide-bourbon-gold/25">
                  <AddOnTick
                    id="mystery-box"
                    checked={mysteryBox}
                    onChange={setMysteryBox}
                  />
                  <AddOnTick
                    id="gift-note"
                    checked={giftNote}
                    onChange={handleGiftNoteToggle}
                  >
                    {giftNote && (
                      <div className="animate-fade-in px-3 pb-3.5">
                        <label
                          htmlFor="gift-note-message"
                          className="block text-bourbon-deep text-sm font-semibold mb-1.5"
                        >
                          Message for the card
                        </label>
                        <textarea
                          ref={giftNoteField}
                          id="gift-note-message"
                          rows={4}
                          maxLength={GIFT_NOTE_MAX_LENGTH}
                          required
                          value={giftNoteMessage}
                          onChange={(e) => setGiftNoteMessage(e.target.value)}
                          onBlur={() => setGiftNoteTouched(true)}
                          placeholder="Happy birthday, Dad. Save me a pour. Love, Sam"
                          aria-invalid={giftNoteTouched && giftNoteMissing}
                          aria-describedby="gift-note-help"
                          /* 16px so iPhones do not zoom the page on focus. */
                          className={`w-full bg-white border px-3 py-2.5 text-bourbon-deep text-base leading-relaxed resize-y focus:outline-none focus:border-bourbon-gold transition-colors ${
                            giftNoteTouched && giftNoteMissing
                              ? "border-red-500"
                              : "border-bourbon-deep/20"
                          }`}
                        />
                        <div
                          id="gift-note-help"
                          className="mt-1 flex items-start justify-between gap-3 text-xs"
                        >
                          {giftNoteTouched && giftNoteMissing ? (
                            <span role="alert" className="text-red-600">
                              Please write the message for the card.
                            </span>
                          ) : (
                            <span className="text-bourbon-stone">
                              We write this by hand and tuck it in.
                            </span>
                          )}
                          <span className="text-bourbon-stone tabular-nums whitespace-nowrap">
                            {giftNoteMessage.length}/{GIFT_NOTE_MAX_LENGTH}
                          </span>
                        </div>
                      </div>
                    )}
                  </AddOnTick>
                </ul>
              </div>

              {/* Totals: bottles, then each discount on its own line, then
                  shipping and add-ons, which no discount ever touches. */}
              <div className="mt-5 pt-5 border-t border-bourbon-deep/10 space-y-2 text-sm">
                <div className="flex items-center justify-between text-bourbon-stone">
                  <span>Subtotal</span>
                  <span className="text-bourbon-deep tabular-nums">{money(subtotal)}</span>
                </div>
                {pricing.discountLines.map((l) => (
                  <div
                    key={l.kind}
                    className="flex items-baseline justify-between gap-3 text-bourbon-gold font-semibold"
                  >
                    <span><DiscountLabel label={l.label} /></span>
                    <span className="whitespace-nowrap tabular-nums">−{money(l.amount)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-bourbon-stone">
                  <span>{SHIPPING_CHOICES[shippingChoice].label}</span>
                  {shippingCost === 0 ? (
                    <span className="text-bourbon-gold font-semibold">Free</span>
                  ) : (
                    <span className="text-bourbon-deep tabular-nums">{money(shippingCost)}</span>
                  )}
                </div>
                {shippingChoice === "standard" && toFreeShipping > 0 && !belowMinimum && (
                  <p className="text-bourbon-gold text-xs">
                    Add {money(toFreeShipping)} more in bottles for free Regular
                    shipping.
                  </p>
                )}
                {pricing.addOnLines.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between text-bourbon-stone"
                  >
                    <span>{a.label}</span>
                    <span className="text-bourbon-deep tabular-nums">{money(a.price)}</span>
                  </div>
                ))}
                {!preview && (
                  <p className="pt-1 text-bourbon-stone text-xs leading-relaxed">
                    Email subscribers get {SUBSCRIBER_DISCOUNT_PERCENT}% off and
                    app users {APP_INSTALL_DISCOUNT_PERCENT}% off, once each. If
                    that&apos;s you, it&apos;s applied when you place the order
                    and shown on your confirmation.
                  </p>
                )}
              </div>

              <div className="mt-5 pt-5 border-t border-bourbon-deep/10 flex items-baseline justify-between">
                <span className="text-bourbon-stone text-xs tracking-widest uppercase">Total</span>
                <span className="font-[family-name:var(--font-playfair)] text-3xl font-bold text-bourbon-deep">
                  ${total.toFixed(2)}
                </span>
              </div>

              {belowMinimum && (
                <div
                  role="alert"
                  className="mt-5 px-3 py-2.5 border border-amber-300 bg-amber-50 text-amber-900 text-xs"
                >
                  Minimum order is ${MIN_ORDER_TOTAL}. Add ${toMinimum.toFixed(2)}{" "}
                  more to check out.
                </div>
              )}

              {placeError && (
                <div
                  role="alert"
                  className="mt-5 px-3 py-2.5 border border-red-300 bg-red-50 text-red-700 text-xs"
                >
                  {placeError}
                </div>
              )}

              <button
                onClick={handlePlaceOrder}
                disabled={!canPlace || placing || belowMinimum}
                className={`mt-5 w-full py-4 font-semibold tracking-widest uppercase text-xs transition-colors ${
                  canPlace && !placing && !belowMinimum
                    ? "bg-bourbon-gold text-bourbon-deep hover:bg-bourbon-amber cursor-pointer"
                    : "bg-bourbon-deep/10 text-bourbon-deep/40 cursor-not-allowed"
                }`}
              >
                {placing
                  ? "Placing order…"
                  : belowMinimum
                    ? `Add $${toMinimum.toFixed(2)} to continue`
                    : giftNoteMissing
                      ? "Write your gift note to continue"
                      : canPlace
                        ? `Place Order — $${total.toFixed(2)}`
                        : "Complete the form to continue"}
              </button>

              <Link
                href="/shop"
                className="mt-3 block text-center text-bourbon-stone hover:text-bourbon-deep text-xs tracking-widest uppercase transition-colors"
              >
                ← Continue shopping
              </Link>

              <p className="mt-5 text-bourbon-stone/70 text-[11px] leading-relaxed">
                By placing this order you confirm you are 21 years of age or older.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
