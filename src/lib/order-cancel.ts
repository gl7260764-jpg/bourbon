import type { OrderStatus, SettlementState } from "@prisma/client";
import { prisma } from "@/lib/prisma";

/**
 * Cancelling an order, and what happens to its one-time discounts.
 *
 * The email-subscriber and app-install discounts are spent by writing the
 * buyer's email into Order.subscriberDiscountEmail / appInstallDiscountEmail
 * (see discount-eligibility.ts). An order that is cancelled before any money
 * changed hands gives them back: those two columns are cleared, so the next
 * order from that email is offered the discounts again. The amounts stay on
 * the cancelled order as a record of what it was quoted.
 *
 * An order that was ever paid keeps them spent, even if it is cancelled or
 * refunded later. That is the owner's rule (8 Dec 2026): the discount is for
 * a first order that went through, not one per attempt.
 */

interface CancellableOrder {
  status: OrderStatus;
  settlementState: SettlementState;
}

/** No money was ever taken, so cancelling it releases its discounts. */
export function neverPaid(order: CancellableOrder): boolean {
  return order.status === "PENDING" && order.settlementState !== "PAID";
}

/**
 * The customer may cancel their own order until they have sent money for it.
 * Once a receipt is in (PROOF_SUBMITTED) the payment has to be checked first,
 * so that goes through us in the chat instead.
 */
export function customerCanCancel(order: CancellableOrder): boolean {
  return (
    order.status === "PENDING" &&
    (order.settlementState === "AWAITING_DETAILS" ||
      order.settlementState === "AWAITING_PAYMENT" ||
      order.settlementState === "REJECTED")
  );
}

export type CancelResult =
  | { ok: true; releasedDiscounts: boolean }
  | { ok: false; error: string };

/**
 * Cancel one order, releasing its one-time discounts if it was never paid.
 *
 * The write is conditional on the status and settlement state read just
 * before it, so a payment confirmed in between makes this fail rather than
 * cancel a paid order as if it were unpaid.
 */
export async function cancelOrder(
  id: string,
  seen: CancellableOrder,
): Promise<CancelResult> {
  const release = neverPaid(seen);
  const { count } = await prisma.order.updateMany({
    where: { id, status: seen.status, settlementState: seen.settlementState },
    data: {
      status: "CANCELLED",
      ...(release
        ? { subscriberDiscountEmail: null, appInstallDiscountEmail: null }
        : {}),
    },
  });
  if (count === 0) {
    return {
      ok: false,
      error: "This order changed while you were looking at it. Reload the page and try again.",
    };
  }
  return { ok: true, releasedDiscounts: release };
}
