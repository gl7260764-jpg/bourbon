/**
 * What an order costs: shipping choice, add-ons and discounts.
 *
 * Pure arithmetic and constants only — no prisma, no server imports — so the
 * checkout summary in the browser and the orders route on the server run the
 * very same function and cannot disagree about a price. The browser's figures
 * are a preview; the route recomputes everything from the catalogue and the
 * database, and only ever learns from the browser WHICH shipping method, WHICH
 * add-ons and WHICH payment rail were chosen.
 *
 *   total = bottle subtotal − discounts (capped at the subtotal)
 *           + shipping (Regular or Express) + add-ons
 *
 * Money is worked in whole cents inside, so no line can pick up a stray
 * fraction of a cent from floating point.
 */

import { EXPRESS_SHIPPING_COST, shippingFor } from "@/lib/commerce";

/* ------------------------------------------------------------ discounts --- */

/**
 * The two one-time discounts, as whole percent of the bottle subtotal. This is
 * the one place to change them; every label, the checkout copy and the server
 * read them from here.
 */
export const SUBSCRIBER_DISCOUNT_PERCENT = 10;
export const APP_INSTALL_DISCOUNT_PERCENT = 10;

export type DiscountKind = "subscriber" | "app-install" | "payment";

export interface DiscountLine {
  kind: DiscountKind;
  /** What the customer reads, e.g. "Email subscriber discount (one-time)". */
  label: string;
  /** Percent of the bottle subtotal this line is worth, e.g. 10 or 12.5. */
  percent: number;
  /** Dollars off, rounded down to the cent and already capped. */
  amount: number;
}

export const SUBSCRIBER_DISCOUNT_LABEL = "Email subscriber discount (one-time)";
export const APP_INSTALL_DISCOUNT_LABEL = "App install discount (one-time)";

/** "12.5" for 12.5, "10" for 10 — never "10.0". */
export function formatPercent(percent: number): string {
  return String(Math.round(percent * 10) / 10);
}

/** "Cryptocurrency discount (10%)". Named after the rail, so a Chime order is
 *  never told it got a crypto discount. */
export function paymentDiscountLabel(
  railLabel: string | null | undefined,
  percent: number,
): string {
  const name = railLabel?.trim() || "Payment";
  return percent > 0
    ? `${name} discount (${formatPercent(percent)}%)`
    : `${name} discount`;
}

export interface DiscountFlags {
  /** Active newsletter subscriber who has not yet used the discount. */
  subscriber: boolean;
  /** Installed the app and has not yet used the discount. */
  appInstall: boolean;
}

/**
 * The one-time rule: a discount applies when it has been earned and this email
 * has not already spent it on an earlier order. Both can apply at once.
 */
export function oneTimeFlags(earned: DiscountFlags, used: DiscountFlags): DiscountFlags {
  return {
    subscriber: earned.subscriber && !used.subscriber,
    appInstall: earned.appInstall && !used.appInstall,
  };
}

export interface DiscountResult {
  lines: DiscountLine[];
  /** Sum of the lines, never more than the subtotal. */
  total: number;
  /** Audit trail stored on the order, e.g. "Email subscriber 10%, Zelle 5%". */
  reason: string | null;
}

export function toCents(dollars: number): number {
  return Number.isFinite(dollars) ? Math.round(dollars * 100) : 0;
}

export function fromCents(cents: number): number {
  return cents / 100;
}

/**
 * Every discount the order qualifies for, as separate lines.
 *
 * Modelled on Muha Meds' calculateDiscounts: percentages are additive against
 * the bottle subtotal rather than compounding — 10% + 10% + 10% is 30% off,
 * not 27.1%, because that is how a customer reads "10% each". Each line is
 * rounded down to the cent, so the shop never credits more than it
 * advertised.
 *
 * The cap: the lines together can never exceed the subtotal. Rather than
 * listing lines that add up to more than the discount actually given, each
 * line is clamped to whatever room the earlier ones left, so the lines shown
 * always sum to exactly the discount charged. With today's rates (10 + 10 +
 * a rail capped at 50) it cannot bite; it is here so a future change to the
 * percentages can never produce a negative order.
 */
export function calculateDiscounts(
  subtotal: number,
  flags: DiscountFlags,
  payment: { rate: number; label: string | null },
): DiscountResult {
  const subtotalCents = Math.max(0, toCents(subtotal));

  /* Thousandths of the subtotal. A rail's rate is stored to three decimals
     (Decimal(4,3)), so this is an exact integer and the multiplication below
     never goes through a float like 0.29 * 100 = 28.999999999999996. */
  const asPermille = (percent: number) =>
    Math.min(1000, Math.max(0, Math.round(percent * 10)));

  const wanted: { kind: DiscountKind; label: string; short: string; permille: number }[] = [];
  if (flags.subscriber) {
    wanted.push({
      kind: "subscriber",
      label: SUBSCRIBER_DISCOUNT_LABEL,
      short: "Email subscriber",
      permille: asPermille(SUBSCRIBER_DISCOUNT_PERCENT),
    });
  }
  if (flags.appInstall) {
    wanted.push({
      kind: "app-install",
      label: APP_INSTALL_DISCOUNT_LABEL,
      short: "App install",
      permille: asPermille(APP_INSTALL_DISCOUNT_PERCENT),
    });
  }
  const railRate = Number.isFinite(payment.rate) ? payment.rate : 0;
  const railPermille = asPermille(railRate * 100);
  if (railPermille > 0) {
    wanted.push({
      kind: "payment",
      label: paymentDiscountLabel(payment.label, railPermille / 10),
      short: payment.label?.trim() || "Payment",
      permille: railPermille,
    });
  }

  const lines: DiscountLine[] = [];
  const audit: string[] = [];
  let room = subtotalCents;
  for (const w of wanted) {
    const cents = Math.min(
      Math.floor((subtotalCents * w.permille) / 1000),
      room,
    );
    // A line the cap squeezed to nothing is not shown and is not "used".
    if (cents <= 0) continue;
    room -= cents;
    const percent = w.permille / 10;
    lines.push({ kind: w.kind, label: w.label, percent, amount: fromCents(cents) });
    audit.push(`${w.short} ${formatPercent(percent)}%`);
  }

  return {
    lines,
    total: fromCents(subtotalCents - room),
    reason: audit.length ? audit.join(", ") : null,
  };
}

/* ------------------------------------------------------------- shipping --- */

export type ShippingChoice = "standard" | "express";

/**
 * The two ways an order can ship, as the customer reads them everywhere:
 * checkout, confirmation, emails, invoice and the admin order page. Regular is
 * ShippingMethod.STANDARD, Express is ShippingMethod.EXPRESS.
 *
 * Regular's transit time matches the /shipping page. Express has no promised
 * day count yet — add one here once the carrier service is settled.
 */
export const SHIPPING_CHOICES: Record<
  ShippingChoice,
  { label: string; short: string; detail: string }
> = {
  standard: {
    label: "Regular shipping",
    short: "Regular",
    detail: "2–5 business days",
  },
  express: {
    label: "Express shipping",
    short: "Express",
    detail: "Faster, expedited delivery",
  },
};

export function isShippingChoice(value: unknown): value is ShippingChoice {
  return value === "standard" || value === "express";
}

/**
 * Shipping for a choice and a bottle subtotal. Regular is today's price
 * (flat, free from the threshold); Express is flat on any order, even one
 * Regular would ship free.
 */
export function shippingCostFor(choice: ShippingChoice, subtotal: number): number {
  if (!Number.isFinite(subtotal) || subtotal <= 0) return 0;
  return choice === "express" ? EXPRESS_SHIPPING_COST : shippingFor(subtotal);
}

/* -------------------------------------------------------------- add-ons --- */

export type AddOnId = "mystery-box" | "gift-note";

/**
 * Optional extras ticked in the checkout order card. Never discounted, and
 * never part of the bottle subtotal — so they do not count toward the order
 * minimum or the free-shipping threshold either.
 */
export const ADD_ONS: Record<
  AddOnId,
  { title: string; label: string; price: number; description: string }
> = {
  "mystery-box": {
    title: "Mystery Box",
    label: "Add a Mystery Box",
    price: 49.99,
    description: "A surprise picked by our team, packed in with your order.",
  },
  "gift-note": {
    title: "Gift Note",
    label: "Add a Gift Note",
    price: 4.99,
    description: "We write your message on a card and pack it with the bottles.",
  },
};

export const GIFT_NOTE_MAX_LENGTH = 300;

/**
 * Tidy a gift-note message for storage and display: normalised line breaks,
 * no control characters, no runs of blank lines, trimmed. Length is checked
 * by the caller against GIFT_NOTE_MAX_LENGTH after this.
 */
export function cleanGiftNote(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface AddOnLine {
  id: AddOnId;
  label: string;
  price: number;
}

/* ---------------------------------------------------------------- order --- */

export interface PricingInput {
  /** Bottles only, before any discount. */
  subtotal: number;
  shipping: ShippingChoice;
  mysteryBox: boolean;
  giftNote: boolean;
  /** One-time discounts this email has earned and not yet used. */
  subscriber: boolean;
  appInstall: boolean;
  /** The chosen rail's rate (0.1 = 10%) and name. */
  paymentRate: number;
  paymentLabel: string | null;
}

export interface OrderPricing {
  subtotal: number;
  discountLines: DiscountLine[];
  discount: number;
  discountReason: string | null;
  shippingCost: number;
  addOnLines: AddOnLine[];
  addOnsTotal: number;
  total: number;
}

export function priceOrder(input: PricingInput): OrderPricing {
  const subtotalCents = Math.max(0, toCents(input.subtotal));
  const subtotal = fromCents(subtotalCents);

  const discounts = calculateDiscounts(
    subtotal,
    { subscriber: input.subscriber, appInstall: input.appInstall },
    { rate: input.paymentRate, label: input.paymentLabel },
  );

  // Keyed on the undiscounted bottle subtotal — see shippingFor.
  const shippingCents = toCents(shippingCostFor(input.shipping, subtotal));

  const addOnLines: AddOnLine[] = [];
  if (input.mysteryBox) {
    const a = ADD_ONS["mystery-box"];
    addOnLines.push({ id: "mystery-box", label: a.title, price: a.price });
  }
  if (input.giftNote) {
    const a = ADD_ONS["gift-note"];
    addOnLines.push({ id: "gift-note", label: a.title, price: a.price });
  }
  const addOnsCents = addOnLines.reduce((n, l) => n + toCents(l.price), 0);

  const discountCents = toCents(discounts.total);
  const totalCents = subtotalCents - discountCents + shippingCents + addOnsCents;

  return {
    subtotal,
    discountLines: discounts.lines,
    discount: fromCents(discountCents),
    discountReason: discounts.reason,
    shippingCost: fromCents(shippingCents),
    addOnLines,
    addOnsTotal: fromCents(addOnsCents),
    total: fromCents(totalCents),
  };
}

/** Amount of one kind of discount in a priced order, 0 when absent. */
export function discountAmount(pricing: OrderPricing, kind: DiscountKind): number {
  return pricing.discountLines.find((l) => l.kind === kind)?.amount ?? 0;
}
