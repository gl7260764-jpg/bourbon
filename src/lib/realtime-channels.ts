/**
 * Pusher channel and event names, shared by the server (which announces) and
 * the browser (which listens). No imports, so a client component can use it
 * without pulling the server-side Pusher library into the page.
 *
 * Every channel is private: Pusher asks /api/realtime/auth before letting a
 * browser in, and that route checks the browser may read the thread.
 */

/** One conversation, from the shop's chat bubble or a customer's account. */
export function conversationChannel(conversationId: string): string {
  return `private-conversation-${conversationId}`;
}

/** A signed-in customer's single ongoing thread (the account chat). */
export function customerChannel(customerId: string): string {
  return `private-customer-${customerId}`;
}

/** Legacy per-order threads. */
export function orderChannel(orderNumber: string): string {
  return `private-order-${orderNumber}`;
}

/** The operator's devices: inbox list and menu badges. Admin cookie only. */
export const ADMIN_CHANNEL = "private-admin";

/** A new message, carrying the message itself. */
export const CHAT_EVENT = "chat:message";

/**
 * "This conversation changed — fetch it again": a message, an edit, a
 * delete, typing, a read. Carries only `{ conversationId, full? }`, never
 * message text, so it is safe on every channel. `full` asks for a whole
 * re-read (an edit or a delete), not only what is new.
 */
export const CHAT_CHANGED = "chat:changed";

export interface ChatChanged {
  conversationId: string;
  full?: boolean;
}
