import { prisma } from "@/lib/prisma";
import { isValidEmail, normalizeEmail } from "@/lib/customer-auth";

/**
 * Where an email to the person behind a chat thread goes.
 *
 * Shared by the thread GET (so the inbox shows the address the Email button
 * will use) and the email POST (which resolves it again rather than trusting
 * an address sent from the browser).
 *
 * Best first: the account the thread belongs to, then the address on the
 * order an order thread is about, then whatever the device handed over on the
 * storefront (newsletter pop-up, footer form, chat). The last one was never
 * verified, which the inbox says out loud.
 */

export type RecipientSource = "account" | "order" | "visitor";

export interface ChatRecipient {
  email: string;
  source: RecipientSource;
}

/** What a conversation must have been loaded with for chatRecipient(). */
export interface RecipientFields {
  /** The device cookie. Empty for order threads, which have no device. */
  visitorId: string;
  customer: { email: string } | null;
  order: { email: string } | null;
}

export async function chatRecipient(
  convo: RecipientFields,
): Promise<ChatRecipient | null> {
  if (convo.customer?.email && isValidEmail(convo.customer.email)) {
    return { email: normalizeEmail(convo.customer.email), source: "account" };
  }
  if (convo.order?.email && isValidEmail(convo.order.email)) {
    return { email: normalizeEmail(convo.order.email), source: "order" };
  }
  if (!convo.visitorId) return null;

  const visitor = await prisma.visitor.findUnique({
    where: { id: convo.visitorId },
    select: { email: true },
  });
  if (visitor?.email && isValidEmail(visitor.email)) {
    return { email: normalizeEmail(visitor.email), source: "visitor" };
  }
  return null;
}
