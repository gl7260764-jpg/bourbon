import type { Invoice, Order, OrderItem, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DISTILLERY, SHOP } from "@/lib/locations";
import {
  orderAddOnLines,
  orderDiscountLines,
  toOrderSnapshot,
} from "@/lib/order-snapshot";

/**
 * Invoice issuing.
 *
 * The document is frozen at issue time. Everything the template renders comes
 * out of Invoice.snapshot rather than being re-read from the order, so editing
 * an order — a corrected address, a changed shipping method — never rewrites an
 * invoice that has already reached somebody's inbox. Same reasoning as
 * Order.paymentInstructions, which snapshots the payment rail as the buyer saw it.
 *
 * Correcting an issued invoice means voiding it and issuing a new number, never
 * editing in place.
 */

/** Seller identity, from DISTILLERY and SHOP in locations.ts, which schema.org reads too. */
export interface InvoiceParty {
  name: string;
  lines: string[];
  email: string;
  /** Contact number. Set on both parties: the buyer's so a courier can reach
      them, ours so they can reach a person. */
  phone?: string;
}

export interface InvoiceLine {
  description: string;
  /** Second line under the description: age statement, size, case/bottle. */
  detail: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface InvoiceSnapshot {
  invoiceNumber: string;
  orderNumber: string;
  issuedAt: string;
  /** Human phrase, not a date: these orders are payable immediately. */
  terms: string;
  status: InvoiceStatus;
  seller: InvoiceParty;
  billedTo: InvoiceParty;
  shippedTo: InvoiceParty;
  shippingLabel: string;
  /* The payment RAIL only — "Zelle", "Cash App" — never the account behind it,
     and null when the order does not name one. The issued details themselves
     are deliberately absent: this document gets emailed, and the site tells
     every customer we never send payment details by email. Printing them here
     would make that promise false and turn a forwarded invoice into a way to
     redirect someone's money. They live on the dashboard, behind a login. */
  paymentLabel: string | null;
  lines: InvoiceLine[];
  totals: {
    /** Bottles only. */
    subtotal: number;
    discount: number;
    /** One label for the whole discount. Invoices issued before discounts
        were itemised carry only this; newer ones also carry discountLines. */
    discountLabel: string | null;
    /** Each discount on its own line, summing to `discount`. */
    discountLines?: { label: string; amount: number }[];
    shipping: number;
    /** Mystery Box, Gift Note: charged on top, never discounted. */
    addOns?: { label: string; amount: number }[];
    tax: number;
    total: number;
  };
  currency: string;
}

/**
 * The discount rows to print: itemised when the snapshot has them, else the
 * single summary row every older invoice was frozen with.
 */
export function invoiceDiscountRows(
  t: InvoiceSnapshot["totals"],
): { label: string; amount: number }[] {
  if (t.discountLines?.length) return t.discountLines;
  return t.discountLabel && t.discount > 0
    ? [{ label: t.discountLabel, amount: t.discount }]
    : [];
}

export type InvoiceStatus = "PAID" | "DUE" | "VOID";

/** What the invoice should say about payment, from the order's own state. */
export function statusForOrder(order: Order): InvoiceStatus {
  if (order.settlementState === "PAID" || order.status === "PAID")
    return "PAID";
  if (order.status === "SHIPPED" || order.status === "DELIVERED") return "PAID";
  return "DUE";
}

export const STATUS_LABEL: Record<InvoiceStatus, string> = {
  PAID: "PAID IN FULL",
  DUE: "PAYMENT DUE",
  VOID: "VOID",
};

export function money(n: number, currency = "USD"): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
  }).format(n);
}

/**
 * "+15025550142" is how it is stored; "(502) 555-0142" is how it is read.
 * Anything that is not a plain 10-digit US number is printed as given rather
 * than mangled — an international number must not be reshaped into a US one.
 */
export function formatUsPhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  const ten =
    digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (ten.length !== 10) return raw.trim();
  return `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}`;
}

export function formatIssueDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/* The seller's address is the shop's: orders are sold and shipped from
   Lexington, and post reaches us there. An invoice already issued keeps the
   address it was issued with — this is frozen into each one. */
const SELLER: InvoiceParty = {
  name: DISTILLERY.name,
  lines: [
    SHOP.streetAddress,
    `${SHOP.addressLocality}, ${SHOP.addressRegion} ${SHOP.postalCode}`,
    "United States",
  ],
  /* The seller's own number, now that there is a real one to print. It was
     left off while DISTILLERY.telephone was a 555-01xx placeholder, on the
     grounds that a fake number on an invoice is worse than none — the same
     reason the customer's number went on: a courier with a delivery problem
     needs somebody to ring. */
  phone: formatUsPhone(DISTILLERY.telephone),
  email: DISTILLERY.email,
};

/**
 * Freeze an order into the document an invoice renders from.
 *
 * Totals are taken from the order's own stored figures rather than recomputed:
 * the order is what the customer agreed to pay, and an invoice that disagrees
 * with the confirmation email is a support ticket, not a document.
 */
export function buildInvoiceSnapshot(
  order: Order & { items: OrderItem[] },
  invoiceNumber: string,
  issuedAt: Date = new Date(),
): InvoiceSnapshot {
  const s = toOrderSnapshot(order);
  const status = statusForOrder(order);

  const addressLines = [
    s.address.line1,
    s.address.line2,
    `${s.address.city}, ${s.address.region} ${s.address.postal}`,
    s.address.country,
  ].filter((l) => l.trim().length > 0);

  const lines: InvoiceLine[] = order.items.map((it) => {
    const detail = [it.ageLabel, it.isCase ? "Case of 6 · 750ml" : "750ml"]
      .filter(Boolean)
      .join(" · ");
    return {
      description: it.productName,
      detail,
      quantity: it.quantity,
      unitPrice: Number(it.unitPrice),
      amount: Number(it.unitPrice) * it.quantity,
    };
  });

  const discount = Number(order.discount);
  const rate = Number(order.discountRate);
  const discountLines = orderDiscountLines(order).map((l) => ({
    label: l.label,
    amount: l.amount,
  }));
  const paymentLabel =
    order.paymentLabel?.trim() ||
    (order.paymentMethod === "OTHER" ? null : s.payment.label);

  return {
    invoiceNumber,
    orderNumber: order.orderNumber,
    issuedAt: issuedAt.toISOString(),
    terms: status === "PAID" ? "Paid in full" : "Due on receipt",
    status,
    seller: SELLER,
    billedTo: {
      name: s.address.fullName,
      lines: addressLines,
      email: order.email,
      /* Formatted for a human to read off and dial, not stored form. A courier
         with a delivery problem is the reason this is on the document. */
      phone: formatUsPhone(order.phone),
    },
    shippedTo: {
      name: s.address.fullName,
      lines: addressLines,
      email: "",
    },
    shippingLabel: s.shipping.label,
    /* An operator-named rail wins; a bare OTHER names nothing useful, so the
       invoice says nothing rather than printing a meaningless "Other". */
    paymentLabel,
    lines,
    totals: {
      subtotal: Number(order.subtotal),
      discount,
      // Only name a rate when there is one, so a zero-discount invoice does
      // not carry a meaningless "0% off" line.
      discountLabel:
        discount > 0
          ? discountLines.length === 1
            ? discountLines[0].label
            : discountLines.length > 1
              ? "Discounts"
              : `Discount${paymentLabel ? ` · ${paymentLabel}` : ""}${rate > 0 ? ` (${Math.round(rate * 100)}%)` : ""}`
          : null,
      discountLines,
      shipping: Number(order.shippingCost),
      addOns: orderAddOnLines(order).map((a) => ({
        label: a.label,
        amount: a.price,
      })),
      tax: Number(order.tax),
      total: Number(order.total),
    },
    currency: "USD",
  };
}

/**
 * Next number in this calendar year's sequence: INV-2026-0001.
 *
 * Derived by counting rather than kept in a counter row, so there is nothing to
 * drift out of sync with the table. Two operators clicking at once would derive
 * the same number, which is why the caller retries on the unique constraint
 * rather than trusting this to be race-free on its own.
 */
export async function nextInvoiceNumber(
  now: Date = new Date(),
): Promise<string> {
  const year = now.getUTCFullYear();
  const prefix = `INV-${year}-`;
  const last = await prisma.invoice.findFirst({
    where: { invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: "desc" },
    select: { invoiceNumber: true },
  });
  const lastSeq = last ? Number(last.invoiceNumber.slice(prefix.length)) : 0;
  const next = Number.isFinite(lastSeq) ? lastSeq + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

export class InvoiceError extends Error {}

/**
 * Issue an invoice for an order.
 *
 * Retries on a duplicate number, which is the one collision worth handling: the
 * sequence is derived, so two simultaneous issues would otherwise both take the
 * same number and one would fail with a raw Prisma error.
 */
export async function issueInvoice(
  orderId: string,
  issuedBy: string,
): Promise<Invoice> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) throw new InvoiceError("That order no longer exists.");
  if (order.items.length === 0) {
    throw new InvoiceError("That order has no line items to invoice.");
  }

  const issuedAt = new Date();

  for (let attempt = 0; attempt < 5; attempt++) {
    const invoiceNumber = await nextInvoiceNumber(issuedAt);
    const snapshot = buildInvoiceSnapshot(order, invoiceNumber, issuedAt);
    try {
      return await prisma.invoice.create({
        data: {
          invoiceNumber,
          orderId: order.id,
          snapshot: snapshot as unknown as Prisma.InputJsonValue,
          currency: snapshot.currency,
          subtotal: order.subtotal,
          discount: order.discount,
          shipping: order.shippingCost,
          tax: order.tax,
          total: order.total,
          issuedAt,
          issuedBy,
        },
      });
    } catch (err) {
      const code = (err as { code?: string }).code;
      if (code === "P2002") continue; // number taken — derive the next one
      throw err;
    }
  }

  throw new InvoiceError(
    "Could not allocate an invoice number. Please try again.",
  );
}

/** Read the frozen document back off a row. */
export function snapshotOf(invoice: Invoice): InvoiceSnapshot {
  const snap = invoice.snapshot as unknown as InvoiceSnapshot;
  // A voided invoice must say so wherever it is rendered, including on a PDF
  // that was generated before it was voided.
  if (invoice.voidedAt) return { ...snap, status: "VOID" };
  return snap;
}
