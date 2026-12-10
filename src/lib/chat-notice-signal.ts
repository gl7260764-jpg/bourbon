/**
 * Whether the chat launcher is showing a reply from the shop.
 *
 * The install banner steps aside while it is. Both are pinned to the bottom of
 * the screen, and on a phone the reply card would land on top of the banner's
 * copy. A person waiting on an answer outranks an invitation to install, so
 * the banner yields — it is not dismissed, and comes back once the reply has
 * been opened or waved away.
 *
 * What is published is "a reply wants to be shown", not "the card is on
 * screen": the card itself waits for the banner to go, and publishing the
 * rendered state would leave each waiting on the other.
 *
 * Same shape as dashboard-chat-signal: the flag carries the state, the event
 * carries the change, and a reader checks both.
 */

declare global {
  interface Window {
    __bolChatNoticeOpen?: boolean;
  }
}

export const CHAT_NOTICE_EVENT = "bol-chat-notice";

export function setChatNoticeOpen(open: boolean): void {
  if (typeof window === "undefined") return;
  if (window.__bolChatNoticeOpen === open) return;
  window.__bolChatNoticeOpen = open;
  window.dispatchEvent(new CustomEvent(CHAT_NOTICE_EVENT, { detail: open }));
}

export function isChatNoticeOpen(): boolean {
  return typeof window !== "undefined" && window.__bolChatNoticeOpen === true;
}
