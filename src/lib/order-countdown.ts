import { prisma } from "@/lib/prisma";
import { PAYMENT_COUNTDOWN_MS } from "@/lib/countdown-constants";

/**
 * The countdown a buyer watches right after checkout.
 *
 * The welcome message promises a person "within 5 minutes"; this turns that
 * promise into a clock in their chat, so the wait for payment details feels
 * like a process rather than silence. It is derived entirely from what is
 * already stored — the order's time, its state and the thread's messages —
 * so nothing has to be started, stopped or cleaned up.
 *
 * It runs out on its own and disappears as soon as there is a real answer:
 * an operator message in the thread, or the order's payment details issued.
 */

/* Past this, an unanswered "any moment now" stops being reassuring and starts
   being a broken promise on screen, so the strip goes away. */
const SHOW_FOR_MS = 30 * 60_000;

/* The receipt picture and the welcome text are written at checkout, from our
   side. Anything we send later than this is a person answering. */
const OPENER_GRACE_MS = 60_000;

export interface PaymentCountdown {
  orderNumber: string;
  /** Measured on the server, so a wrong clock on the phone cannot skew it. */
  remainingMs: number;
}

export async function paymentCountdownFor(
  customerId: string,
  threadId: string,
): Promise<PaymentCountdown | null> {
  const now = Date.now();
  const order = await prisma.order.findFirst({
    where: { customerId, createdAt: { gte: new Date(now - SHOW_FOR_MS) } },
    orderBy: { createdAt: "desc" },
    select: { orderNumber: true, createdAt: true, status: true, paymentDetailsIssuedAt: true },
  });
  if (!order || order.status !== "PENDING" || order.paymentDetailsIssuedAt) return null;

  const answered = await prisma.chatMessage.findFirst({
    where: {
      conversationId: threadId,
      sender: "ADMIN",
      createdAt: { gt: new Date(order.createdAt.getTime() + OPENER_GRACE_MS) },
    },
    select: { id: true },
  });
  if (answered) return null;

  return {
    orderNumber: order.orderNumber,
    remainingMs: Math.max(0, order.createdAt.getTime() + PAYMENT_COUNTDOWN_MS - now),
  };
}
