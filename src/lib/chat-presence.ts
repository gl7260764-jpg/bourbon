import { prisma } from "@/lib/prisma";
import { getSetting, setSetting } from "@/lib/settings";
import { announceChat } from "@/lib/realtime";

/**
 * Typing indicators, online status and read receipts — all polled.
 *
 * Pusher is returning 401, so none of this can ride a socket. Each signal is a
 * timestamp the other side reads on its next poll, which is why the windows
 * below are generous: a 3s poll against a 6s window never flickers, where a
 * 3s window would blink off between ticks.
 */

/** A typing stamp counts as "still typing" for this long after it was set. */
export const TYPING_WINDOW_MS = 6_000;
/** Don't re-stamp more often than this — one write per keystroke is absurd. */
export const TYPING_PING_THROTTLE_MS = 2_500;

const ADMIN_SEEN_KEY = "admin_last_seen_at";
/** How long after their last heartbeat the operator still reads as online. */
export const ADMIN_ONLINE_WINDOW_MS = 90_000;

export function isFresh(at: Date | null | undefined, windowMs: number): boolean {
  return Boolean(at && Date.now() - at.getTime() < windowMs);
}

/* "Online" is a stamp read against a 90s window, so re-stamping it on every
   few-second poll only rewrote the same row: one Setting row had taken 57,000
   updates and the customer sessions 15,000, all churn on a size-capped
   database. A stamp at most every 30s keeps "online" just as accurate. */
const PRESENCE_RESTAMP_MS = 30_000;

/** Called from the admin pages while one is open. */
export async function touchAdminPresence(): Promise<void> {
  const last = Number(await getSetting(ADMIN_SEEN_KEY, "0"));
  if (Number.isFinite(last) && Date.now() - last < PRESENCE_RESTAMP_MS) return;
  await setSetting(ADMIN_SEEN_KEY, String(Date.now()));
}

export async function isAdminOnline(): Promise<boolean> {
  const raw = await getSetting(ADMIN_SEEN_KEY, "0");
  const ts = Number(raw);
  return Number.isFinite(ts) && Date.now() - ts < ADMIN_ONLINE_WINDOW_MS;
}

export async function setTyping(
  conversationId: string,
  who: "customer" | "admin",
): Promise<void> {
  const convo = await prisma.conversation.update({
    where: { id: conversationId },
    data:
      who === "admin"
        ? { adminTypingAt: new Date() }
        : { visitorTypingAt: new Date() },
    select: { customerId: true },
  });
  /* The open thread only: the inbox list does not show typing, and re-reading
     it on every ping (one per 2.5s per typist) is the cost this replaced.
     The dots go out on their own a few seconds after the last ping. */
  await announceChat(conversationId, { inbox: false, customerId: convo.customerId });
}

/** Clear our own stamp the moment a message actually lands. */
export async function clearTyping(
  conversationId: string,
  who: "customer" | "admin",
): Promise<void> {
  await prisma.conversation
    .update({
      where: { id: conversationId },
      data:
        who === "admin"
          ? { adminTypingAt: null }
          : { visitorTypingAt: null },
    })
    .catch(() => {
      /* presence is cosmetic — never fail a send over it */
    });
}

/**
 * The customer opened the thread. Only the operator is ever shown this.
 *
 * Runs on every poll of an open chat, so it writes only when there is
 * something new to have read: a badge to clear, or a message since the last
 * stamp. Otherwise the stamp already covers every message in the thread, and
 * rewriting it every few seconds was most of the Conversation table's 63,000
 * updates.
 */
export async function markCustomerRead(conversationId: string): Promise<void> {
  const changed = await prisma.$executeRaw`
    UPDATE "Conversation"
    SET "customerLastReadAt" = ${new Date()}, "customerUnread" = 0
    WHERE "id" = ${conversationId}
      AND ("customerUnread" > 0
        OR "customerLastReadAt" IS NULL
        OR "customerLastReadAt" < "lastMessageAt")`;
  // The operator's ticks turn blue: only when something was newly read.
  if (changed > 0) await announceChat(conversationId);
}

/**
 * Customer presence.
 *
 * Rides on CustomerSession.lastUsedAt, which already exists and was written
 * only at session creation — nothing read it. A heartbeat endpoint bumps it,
 * so "online" needs no new column and survives the customer moving between
 * dashboard tabs on the same session.
 */
export const CUSTOMER_ONLINE_WINDOW_MS = 90_000;

/** Bump every live session for this customer, at most every 30s. */
export async function touchCustomerPresence(customerId: string): Promise<void> {
  await prisma.customerSession
    .updateMany({
      where: {
        customerId,
        expiresAt: { gt: new Date() },
        lastUsedAt: { lt: new Date(Date.now() - PRESENCE_RESTAMP_MS) },
      },
      data: { lastUsedAt: new Date() },
    })
    .catch(() => {
      /* presence is cosmetic — never fail the caller over it */
    });
}

export async function isCustomerOnline(customerId: string): Promise<boolean> {
  const since = new Date(Date.now() - CUSTOMER_ONLINE_WINDOW_MS);
  const seen = await prisma.customerSession.findFirst({
    where: { customerId, lastUsedAt: { gt: since } },
    select: { id: true },
  });
  return Boolean(seen);
}
