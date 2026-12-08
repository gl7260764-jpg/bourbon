import { NextResponse, type NextRequest } from "next/server";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { findOrderForCustomer } from "@/lib/order-chat";
import { cancelOrder, customerCanCancel } from "@/lib/order-cancel";
import { notifyAsync } from "@/lib/ntfy";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ orderNumber: string }> };

/**
 * The customer cancels their own order. Allowed until they have sent a
 * receipt; an unpaid order gives its one-time discounts back, so the next
 * order is offered them again (order-cancel.ts).
 */
export async function POST(_req: NextRequest, ctx: Ctx) {
  const { orderNumber } = await ctx.params;

  const customer = await getCurrentCustomer();
  if (!customer) {
    return NextResponse.json({ error: "Sign in to manage your orders." }, { status: 401 });
  }

  // 404 for "not found" and "not yours" alike, so order numbers stay
  // non-enumerable.
  const owned = await findOrderForCustomer(orderNumber, customer);
  if (!owned) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  const order = await prisma.order.findUnique({
    where: { id: owned.id },
    select: { status: true, settlementState: true, total: true },
  });
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });

  if (order.status === "CANCELLED") return NextResponse.json({ ok: true });

  if (!customerCanCancel(order)) {
    return NextResponse.json(
      {
        error:
          order.status === "PENDING"
            ? "You've sent us a receipt for this order, so we need to check the payment first. Message us and we'll sort it out."
            : "This order can no longer be cancelled here. Message us and we'll help.",
      },
      { status: 409 },
    );
  }

  const r = await cancelOrder(owned.id, order);
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: 409 });

  notifyAsync({
    event: "orders",
    title: `Order cancelled by the customer: ${owned.orderNumber}`,
    message: `$${Number(order.total).toFixed(2)} order, cancelled before payment.`,
    url: `/admin/orders/${owned.id}`,
    priority: 3,
  });

  return NextResponse.json({ ok: true, releasedDiscounts: r.releasedDiscounts });
}
