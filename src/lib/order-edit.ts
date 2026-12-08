import { Prisma, type OrderStatus, type SettlementState } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ageLabel } from "@/lib/product-format";
import {
  GIFT_NOTE_MAX_LENGTH,
  cleanGiftNote,
  discountAmount,
  fromCents,
  isShippingChoice,
  priceOrder,
  toCents,
  type ShippingChoice,
} from "@/lib/order-pricing";
import { InvoiceError, issueInvoice } from "@/lib/invoice";
import { deliverInvoice, type DeliveryResult } from "@/lib/invoice-delivery";

/**
 * An operator changes an unpaid order: quantities, lines removed, bottles added
 * from the catalogue, shipping and add-ons. Everything is then priced again by
 * the very same priceOrder() checkout uses, the old invoice is voided and a new
 * one is issued and sent.
 *
 * - Lines already on the order keep the price the customer was quoted.
 *   Bottles added now are priced from the catalogue as it stands now.
 * - The one-time discounts follow the order: if this order spent the
 *   subscriber or app-install discount, it is applied again to the new
 *   subtotal; if it did not, editing does not add one. The payment rail's
 *   rate is the one snapshotted at checkout.
 * - Only orders with no money against them can be edited. A paid order's
 *   total is what the customer paid.
 */

export const MAX_LINE_QUANTITY = 99;

export interface OrderEditLine {
  /** A line already on this order. */
  itemId?: string;
  /** A bottle added from the catalogue. */
  productId?: string;
  isCase?: boolean;
  quantity: number;
}

export interface OrderEditInput {
  lines: OrderEditLine[];
  shipping: ShippingChoice;
  mysteryBox: boolean;
  giftNote: boolean;
  giftNoteMessage: string;
  send: { email: boolean; chat: boolean };
}

export type OrderEditResult =
  | {
      ok: true;
      total: number;
      invoiceNumber: string | null;
      delivery: DeliveryResult | null;
      /** The order saved, but something after it (the invoice) did not. */
      warning?: string;
    }
  | { ok: false; error: string };

export function orderIsEditable(order: {
  status: OrderStatus;
  settlementState: SettlementState;
}): boolean {
  return order.status === "PENDING" && order.settlementState !== "PAID";
}

class EditConflict extends Error {}

const fail = (error: string): OrderEditResult => ({ ok: false, error });

export async function editOrder(
  orderId: string,
  input: OrderEditInput,
  operator: string,
): Promise<OrderEditResult> {
  if (!isShippingChoice(input?.shipping)) {
    return fail("Choose Regular or Express shipping.");
  }
  const lines = Array.isArray(input.lines) ? input.lines : [];
  if (lines.length === 0) {
    return fail("An order needs at least one bottle. To drop everything, cancel the order instead.");
  }
  for (const l of lines) {
    const q = Number(l?.quantity);
    if (!Number.isInteger(q) || q < 1 || q > MAX_LINE_QUANTITY) {
      return fail(`Quantities must be whole numbers from 1 to ${MAX_LINE_QUANTITY}.`);
    }
  }

  const mysteryBox = input.mysteryBox === true;
  const giftNote = input.giftNote === true;
  const giftNoteMessage = giftNote ? cleanGiftNote(input.giftNoteMessage) : "";
  if (giftNote && !giftNoteMessage) {
    return fail("Write the gift note message, or untick the Gift Note.");
  }
  if (giftNoteMessage.length > GIFT_NOTE_MAX_LENGTH) {
    return fail(`The gift note is too long (${GIFT_NOTE_MAX_LENGTH} characters max).`);
  }

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true },
  });
  if (!order) return fail("Order not found.");
  if (!orderIsEditable(order)) {
    return fail("Only unpaid orders can be edited. This one has been paid or closed.");
  }

  // --- Sort the lines into kept and added --------------------------------
  const itemById = new Map(order.items.map((i) => [i.id, i]));
  const kept = new Map<string, number>();
  const added = new Map<string, { productId: string; isCase: boolean; quantity: number }>();
  for (const l of lines) {
    const quantity = Number(l.quantity);
    if (l.itemId) {
      if (!itemById.has(l.itemId)) {
        return fail("This order changed while you were editing it. Reload the page and try again.");
      }
      kept.set(l.itemId, (kept.get(l.itemId) ?? 0) + quantity);
    } else if (typeof l.productId === "string" && l.productId) {
      const isCase = l.isCase === true;
      const key = `${l.productId}::${isCase ? "case" : "bottle"}`;
      const prev = added.get(key);
      added.set(key, { productId: l.productId, isCase, quantity: (prev?.quantity ?? 0) + quantity });
    } else {
      return fail("Every line must be a bottle on the order or one from the catalogue.");
    }
  }

  // --- Price the added bottles from the catalogue -------------------------
  const products = added.size
    ? await prisma.product.findMany({
        where: { id: { in: [...new Set([...added.values()].map((a) => a.productId))] } },
        include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } },
      })
    : [];
  const productById = new Map(products.map((p) => [p.id, p]));

  const newItems: Prisma.OrderItemCreateManyInput[] = [];
  let subtotalCents = 0;
  for (const [itemId, quantity] of kept) {
    subtotalCents += toCents(Number(itemById.get(itemId)!.unitPrice)) * quantity;
  }
  for (const a of added.values()) {
    const product = productById.get(a.productId);
    if (!product) return fail("A bottle you added is no longer in the catalogue.");
    const sellsCases = product.casePrice !== null && product.bottlesPerCase !== null;
    if (a.isCase && !sellsCases) return fail(`${product.name} is not sold by the case.`);
    const unitPrice = a.isCase ? Number(product.casePrice) : Number(product.bottlePrice);
    subtotalCents += toCents(unitPrice) * a.quantity;
    newItems.push({
      orderId: order.id,
      productId: product.id,
      productName:
        a.isCase && product.bottlesPerCase
          ? `${product.name} — Case of ${product.bottlesPerCase}`
          : product.name,
      productImage: product.images[0]?.url ?? "",
      ageLabel: ageLabel(product.ageYears),
      unitPrice: new Prisma.Decimal(unitPrice),
      quantity: a.quantity,
      isCase: a.isCase,
    });
  }

  // --- Price the order exactly as checkout does --------------------------
  const pricing = priceOrder({
    subtotal: fromCents(subtotalCents),
    shipping: input.shipping,
    mysteryBox,
    giftNote,
    subscriber: order.subscriberDiscountEmail !== null,
    appInstall: order.appInstallDiscountEmail !== null,
    paymentRate: Number(order.discountRate),
    paymentLabel: order.paymentLabel,
  });
  const subscriberDiscount = discountAmount(pricing, "subscriber");
  const appInstallDiscount = discountAmount(pricing, "app-install");
  const mysteryBoxLine = pricing.addOnLines.find((a) => a.id === "mystery-box");
  const giftNoteLine = pricing.addOnLines.find((a) => a.id === "gift-note");

  // --- Write it all at once ----------------------------------------------
  try {
    await prisma.$transaction(
      async (tx) => {
        /* Conditional on still being unpaid, so a payment confirmed while the
           operator was editing is never overwritten with a new total. */
        const { count } = await tx.order.updateMany({
          where: { id: order.id, status: "PENDING", settlementState: { not: "PAID" } },
          data: {
            subtotal: new Prisma.Decimal(pricing.subtotal),
            discount: new Prisma.Decimal(pricing.discount),
            discountReason: pricing.discountReason,
            subscriberDiscount: new Prisma.Decimal(subscriberDiscount),
            appInstallDiscount: new Prisma.Decimal(appInstallDiscount),
            subscriberDiscountEmail: subscriberDiscount > 0 ? order.subscriberDiscountEmail : null,
            appInstallDiscountEmail: appInstallDiscount > 0 ? order.appInstallDiscountEmail : null,
            shippingMethod: input.shipping === "express" ? "EXPRESS" : "STANDARD",
            shippingCost: new Prisma.Decimal(pricing.shippingCost),
            mysteryBoxPrice: mysteryBoxLine ? new Prisma.Decimal(mysteryBoxLine.price) : null,
            giftNotePrice: giftNoteLine ? new Prisma.Decimal(giftNoteLine.price) : null,
            giftNoteMessage: giftNoteLine ? giftNoteMessage : null,
            total: new Prisma.Decimal(pricing.total),
          },
        });
        if (count === 0) throw new EditConflict();

        await tx.orderItem.deleteMany({
          where: { orderId: order.id, id: { notIn: [...kept.keys()] } },
        });
        for (const [itemId, quantity] of kept) {
          if (itemById.get(itemId)!.quantity !== quantity) {
            await tx.orderItem.update({ where: { id: itemId }, data: { quantity } });
          }
        }
        if (newItems.length) await tx.orderItem.createMany({ data: newItems });

        /* The old invoice no longer matches the order. Voided, not deleted:
           the customer may already hold a copy, and the number stays spent. */
        await tx.invoice.updateMany({
          where: { orderId: order.id, voidedAt: null },
          data: {
            voidedAt: new Date(),
            voidedBy: operator,
            voidReason: "Replaced after the order was edited",
          },
        });
      },
      { maxWait: 10_000, timeout: 20_000 },
    );
  } catch (err) {
    if (err instanceof EditConflict) {
      return fail("This order was paid or closed while you were editing it. Reload the page to see it.");
    }
    throw err;
  }

  // --- New invoice, sent the ways the operator chose ----------------------
  try {
    const invoice = await issueInvoice(order.id, operator);
    const send = { email: input.send?.email === true, chat: input.send?.chat === true };
    const delivery = send.email || send.chat ? await deliverInvoice(invoice, send) : null;
    return { ok: true, total: pricing.total, invoiceNumber: invoice.invoiceNumber, delivery };
  } catch (err) {
    console.error("[order-edit] invoice after edit failed:", err);
    return {
      ok: true,
      total: pricing.total,
      invoiceNumber: null,
      delivery: null,
      warning:
        err instanceof InvoiceError
          ? `The order is saved, but the invoice was not issued: ${err.message}`
          : "The order is saved, but the invoice was not issued. Generate one from the Invoices panel.",
    };
  }
}
