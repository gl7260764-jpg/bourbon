// The customer-facing shape of an order, shared by the confirmation page
// (server-rendered) and GET /api/orders/[orderNumber] (used by the client
// fallback). Previously this mapping lived only in the API route, which forced
// the confirmation page to fetch over HTTP after mount — the reason the navbar
// and footer painted before the order did.

import type { Order, OrderItem, PaymentMethod, ShippingMethod } from "@prisma/client";
import {
  ADD_ONS,
  APP_INSTALL_DISCOUNT_LABEL,
  SHIPPING_CHOICES,
  SUBSCRIBER_DISCOUNT_LABEL,
  paymentDiscountLabel,
  type AddOnLine,
  type DiscountKind,
} from "@/lib/order-pricing";

const SHIPPING_REVERSE: Record<
  ShippingMethod,
  "standard" | "express" | "overnight" | "white-glove"
> = {
  STANDARD: "standard",
  EXPRESS: "express",
  OVERNIGHT: "overnight",
  WHITE_GLOVE: "white-glove",
};

// Widened to string: operator-added rails have no fixed enum counterpart, and
// the authoritative key is Order.paymentOptionKey anyway.
const PAYMENT_REVERSE: Record<PaymentMethod, string> = {
  CARD: "card",
  PAYPAL: "paypal",
  CHIME: "chime",
  APPLE_PAY: "apple-pay",
  CRYPTO: "crypto",
  ZELLE: "zelle",
  CASH_APP: "cash-app",
  OTHER: "other",
};

/**
 * How each shipping method is named wherever an order is shown. Regular and
 * Express come from SHIPPING_CHOICES, the same table the checkout draws its
 * two choices from, so the name a customer picked is the name on every
 * receipt. The other two are retired methods kept for historical orders.
 */
export const SHIPPING_LABELS: Record<
  ShippingMethod,
  { label: string; detail: string }
> = {
  STANDARD: SHIPPING_CHOICES.standard,
  EXPRESS: SHIPPING_CHOICES.express,
  OVERNIGHT: { label: "Overnight", detail: "Next business day" },
  WHITE_GLOVE: {
    label: "White Glove International",
    detail: "Signature, climate-controlled · 7–14 days",
  },
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  CARD: "Credit or Debit Card",
  PAYPAL: "PayPal",
  CHIME: "Chime",
  APPLE_PAY: "Apple Pay",
  CRYPTO: "Cryptocurrency",
  ZELLE: "Zelle",
  CASH_APP: "Cash App",
  OTHER: "Other",
};

/** One discount as it was charged on a placed order. */
export interface OrderDiscountLine {
  kind: DiscountKind;
  label: string;
  amount: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The separate discount lines of a placed order, read back from its stored
 * figures. The one-time lines have their own columns; whatever remains of
 * `discount` is the payment-rail line. For an order placed before the one-time
 * discounts existed, that is the whole discount — so old orders render a
 * single, correctly named line.
 */
export function orderDiscountLines(
  order: Pick<
    Order,
    | "discount"
    | "discountRate"
    | "subscriberDiscount"
    | "appInstallDiscount"
    | "paymentLabel"
    | "paymentMethod"
  >,
): OrderDiscountLine[] {
  const lines: OrderDiscountLine[] = [];
  const subscriber = Number(order.subscriberDiscount ?? 0);
  const app = Number(order.appInstallDiscount ?? 0);
  if (subscriber > 0) {
    lines.push({ kind: "subscriber", label: SUBSCRIBER_DISCOUNT_LABEL, amount: subscriber });
  }
  if (app > 0) {
    lines.push({ kind: "app-install", label: APP_INSTALL_DISCOUNT_LABEL, amount: app });
  }
  const rail = round2(Number(order.discount) - subscriber - app);
  if (rail > 0) {
    lines.push({
      kind: "payment",
      label: paymentDiscountLabel(
        order.paymentLabel ?? PAYMENT_LABELS[order.paymentMethod],
        Number(order.discountRate) * 100,
      ),
      amount: rail,
    });
  }
  return lines;
}

/** The add-ons charged on a placed order, in the order the checkout lists them. */
export function orderAddOnLines(
  order: Pick<Order, "mysteryBoxPrice" | "giftNotePrice">,
): AddOnLine[] {
  const lines: AddOnLine[] = [];
  if (order.mysteryBoxPrice !== null && order.mysteryBoxPrice !== undefined) {
    lines.push({
      id: "mystery-box",
      label: ADD_ONS["mystery-box"].title,
      price: Number(order.mysteryBoxPrice),
    });
  }
  if (order.giftNotePrice !== null && order.giftNotePrice !== undefined) {
    lines.push({
      id: "gift-note",
      label: ADD_ONS["gift-note"].title,
      price: Number(order.giftNotePrice),
    });
  }
  return lines;
}

export interface OrderSnapshot {
  orderNumber: string;
  placedAt: string;
  status?: string;
  /** Whether a payment screenshot is already on file. The image itself is
   *  private and never exposed to the customer's view. */
  hasPaymentProof?: boolean;
  contact: { email: string; phone: string };
  address: {
    fullName: string;
    line1: string;
    line2: string;
    city: string;
    region: string;
    postal: string;
    country: string;
  };
  shipping: {
    id: "standard" | "express" | "overnight" | "white-glove";
    label: string;
    detail: string;
    cost: number;
  };
  payment: {
    id: string;
    label: string;
    discountRate: number;
    instructions?: string | null;
  };
  items: {
    id: string;
    name: string;
    image: string;
    age: string | null;
    price: number;
    quantity: number;
  }[];
  /* Optional because a snapshot the browser saved before these existed can
     still be read back from sessionStorage by the confirmation fallback. */
  /** Each discount as its own line; they sum to totals.discount. */
  discountLines?: OrderDiscountLine[];
  addOns?: AddOnLine[];
  /** What goes on the gift card, when a Gift Note was added. */
  giftNoteMessage?: string | null;
  totals: {
    /** Bottles only. */
    subtotal: number;
    discount: number;
    shippingCost: number;
    /** Mystery Box + Gift Note. */
    addOns?: number;
    tax: number;
    total: number;
  };
}

export function toOrderSnapshot(
  order: Order & { items: OrderItem[] },
): OrderSnapshot {
  const shippingInfo = SHIPPING_LABELS[order.shippingMethod];
  const addOns = orderAddOnLines(order);

  return {
    orderNumber: order.orderNumber,
    placedAt: order.createdAt.toISOString(),
    status: order.status,
    hasPaymentProof: order.paymentProofPublicId !== null,
    contact: { email: order.email, phone: order.phone },
    address: {
      fullName: order.fullName,
      line1: order.addressLine1,
      line2: order.addressLine2 ?? "",
      city: order.city,
      region: order.region,
      postal: order.postal,
      country: order.country,
    },
    shipping: {
      id: SHIPPING_REVERSE[order.shippingMethod],
      label: shippingInfo.label,
      detail: shippingInfo.detail,
      cost: Number(order.shippingCost),
    },
    payment: {
      // Prefer the snapshot taken at order time — it's the only thing that
      // knows about operator-added rails, and it can't drift if the method is
      // renamed later.
      id: order.paymentOptionKey ?? PAYMENT_REVERSE[order.paymentMethod],
      label: order.paymentLabel ?? PAYMENT_LABELS[order.paymentMethod],
      discountRate: Number(order.discountRate),
      // Account details as they were when this customer ordered.
      instructions: order.paymentInstructions,
    },
    items: order.items.map((it) => ({
      id: it.id,
      name: it.productName,
      image: it.productImage,
      age: it.ageLabel,
      price: Number(it.unitPrice),
      quantity: it.quantity,
    })),
    discountLines: orderDiscountLines(order),
    addOns,
    giftNoteMessage: order.giftNoteMessage,
    totals: {
      subtotal: Number(order.subtotal),
      discount: Number(order.discount),
      shippingCost: Number(order.shippingCost),
      addOns: round2(addOns.reduce((n, a) => n + a.price, 0)),
      tax: Number(order.tax),
      total: Number(order.total),
    },
  };
}
