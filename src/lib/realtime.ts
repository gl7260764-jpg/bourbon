import Pusher from "pusher";
import { prisma } from "@/lib/prisma";
import {
  ADMIN_CHANNEL,
  CHAT_CHANGED,
  CHAT_EVENT,
  conversationChannel,
  customerChannel,
  orderChannel,
  type ChatChanged,
} from "@/lib/realtime-channels";

export { ADMIN_CHANNEL, CHAT_EVENT, conversationChannel, customerChannel, orderChannel };

/**
 * Realtime chat delivery.
 *
 * Raw WebSockets are not an option here: Next route handlers are
 * request/response and a serverless deploy has no long-lived process to hold a
 * socket open. Pusher holds the connection to each open chat instead, and the
 * server tells Pusher when something changed.
 *
 * This is what keeps the chat off the CPU bill. Before it worked, every open
 * chat asked the server "anything new?" every 3-4 seconds — over half of all
 * function CPU, almost all of it answered "no". Now a screen fetches only when
 * it is told something changed, plus a slow safety check (see use-realtime).
 *
 * Delivery is best-effort by design. Every trigger site writes to the database
 * first and announces afterwards, and every screen re-reads on open, on
 * reconnect and on its safety check — so a dropped event costs latency, never
 * a message.
 *
 * If PUSHER_SECRET is wrong, Pusher answers 401 "Invalid signature" to every
 * announcement AND refuses every browser's channel login, and the screens fall
 * back to fast polling. That is how the CPU limit was hit in December 2026.
 */

let client: Pusher | null = null;

function pusher(): Pusher | null {
  if (client) return client;
  const { PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER } = process.env;
  if (!PUSHER_APP_ID || !PUSHER_KEY || !PUSHER_SECRET || !PUSHER_CLUSTER) {
    console.warn("[realtime] Pusher env vars missing — realtime disabled, chat falls back to polling.");
    return null;
  }
  client = new Pusher({
    appId: PUSHER_APP_ID,
    key: PUSHER_KEY,
    secret: PUSHER_SECRET,
    cluster: PUSHER_CLUSTER,
    useTLS: true,
  });
  return client;
}

/** Takes a full channel name — order threads and customer threads both use it. */
export async function publishChatMessage(
  channel: string,
  message: unknown,
): Promise<void> {
  const p = pusher();
  if (!p) return;
  try {
    await p.trigger(channel, CHAT_EVENT, message);
  } catch (err) {
    // Never let a realtime failure surface to the sender — the message is
    // already written and the next fetch will show it.
    console.error("[realtime] publish failed:", err);
  }
}

/**
 * Tell every screen watching this conversation to fetch it again: the
 * shop's chat bubble, an admin with the thread open, the customer's account
 * chat, and (unless `inbox: false`) the admin inbox list and menu badges.
 *
 * `inbox: false` is for typing: it changes the open thread, not the list, and
 * a list re-read on every keystroke ping would be most of the cost again.
 * `customerId` saves a lookup when the caller already has it; `null` means
 * "not a customer thread".
 */
export async function announceChat(
  conversationId: string,
  opts: { inbox?: boolean; full?: boolean; customerId?: string | null } = {},
): Promise<void> {
  const p = pusher();
  if (!p) return;
  try {
    let customerId = opts.customerId;
    if (customerId === undefined) {
      const row = await prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { customerId: true },
      });
      customerId = row?.customerId ?? null;
    }
    const channels = [conversationChannel(conversationId)];
    if (opts.inbox !== false) channels.push(ADMIN_CHANNEL);
    if (customerId) channels.push(customerChannel(customerId));
    const data: ChatChanged = { conversationId, ...(opts.full ? { full: true } : {}) };
    await p.trigger(channels, CHAT_CHANGED, data);
  } catch (err) {
    // Same rule as publishChatMessage: the change is already saved.
    console.error("[realtime] announce failed:", err);
  }
}

/** Signs a private-channel subscription. Callers must authorise first. */
export function authorizeChannel(socketId: string, channel: string) {
  const p = pusher();
  if (!p) return null;
  return p.authorizeChannel(socketId, channel);
}
