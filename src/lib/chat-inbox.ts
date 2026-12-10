/**
 * What the storefront chat widget remembers about its thread on this device,
 * and the rules for which replies from the shop count as new.
 *
 * Client-safe on purpose: no Prisma, no server imports. The widget runs these
 * against what /api/chat/poll returns, and they are tested without a network.
 *
 * Why it has to be remembered at all: the widget is closed on almost every
 * page load, and a reply from the shop is only worth anything if the visitor
 * notices it. The badge used to be a counter in memory, so a reload or a fresh
 * visit forgot it — and a device that had not opened the chat this session
 * never even asked whether a reply was waiting.
 *
 * Two facts are kept, both per device:
 *
 *  - `thread`: this device has a conversation. Only such a device checks for
 *    replies while the widget is closed. Most visitors never write to us, and
 *    for them the widget still makes no request at all until it is opened.
 *  - `seen`: the newest message that has been on screen in the open widget.
 *    Anything from the shop after it is unread. Message ids are not ordered, so
 *    the point carries the server's createdAt as well — never the device clock.
 */

import { isDocumentMime } from "@/lib/chat-files";

export type InboxSender = "VISITOR" | "ADMIN";

/** One message as /api/chat/poll returns it. The attachment fields are newer
 *  than the rest and may be missing from an older response. */
export interface InboxMessage {
  id: string;
  body: string;
  sender: InboxSender;
  createdAt: string;
  kind?: string;
  mediaMimeType?: string | null;
  mediaFileName?: string | null;
  invoiceId?: string | null;
}

/** A position in the thread: "everything up to and including this message". */
export interface SeenPoint {
  /** Null when nothing has been seen yet — then only `at` is compared. */
  id: string | null;
  /** The message's createdAt, as the server sent it. */
  at: string;
}

/** Replies waiting in a signed-in customer's own thread (the dashboard one),
 *  which the widget's device-scoped thread never contains. */
export interface AccountNotice {
  unread: number;
  latest: InboxMessage | null;
}

export interface InboxRecord {
  thread: boolean;
  seen: SeenPoint | null;
  /** The newest notice the visitor waved away with ×. The badge stays. */
  dismissed: SeenPoint | null;
  /** Same as `seen`, for the account thread. */
  accountSeen: SeenPoint | null;
}

export const INBOX_KEY = "bourbon-chat-inbox";

/** "Before anything" — a seen point that makes every message count as new. */
export const EPOCH_ISO = new Date(0).toISOString();

/**
 * How old a reply can be and still be announced on a device that has no
 * record of what it has seen (storage cleared, a thread from before this
 * existed). Long enough to cover a reply that came in overnight; short enough
 * that nobody is greeted by a month-old message as if it had just arrived.
 */
export const FRESH_REPLY_MS = 48 * 60 * 60 * 1000;

export const EMPTY_INBOX: InboxRecord = {
  thread: false,
  seen: null,
  dismissed: null,
  accountSeen: null,
};

/** The widget's optimistic echoes carry made-up ids until the server answers. */
export function isLocalId(id: string): boolean {
  return id.startsWith("local-");
}

export function seenPointOf(m: { id: string; createdAt: string }): SeenPoint {
  return { id: m.id, at: m.createdAt };
}

function time(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

/** Whether `a` is later in the thread than `b`. The same message is not. */
export function isNewer(a: SeenPoint, b: SeenPoint): boolean {
  if (a.id !== null && a.id === b.id) return false;
  return time(a.at) > time(b.at);
}

/**
 * Whether moving a point from `b` to `a` goes forward, for a caller that only
 * ever offers a message from later in its own list. Unlike isNewer, a
 * different message from the same millisecond counts: two replies can land in
 * one, and refusing to move would leave the second unread after it was shown.
 * Kept out of the cross-tab merge, which has no list order to lean on.
 */
export function movesPast(a: SeenPoint, b: SeenPoint): boolean {
  if (a.id !== null && a.id === b.id) return false;
  return time(a.at) >= time(b.at);
}

/**
 * Messages from the shop after the seen point, oldest first.
 *
 * Found by position when the seen message is in the list (exact, even for two
 * messages in the same millisecond), by time when it is not — it may have been
 * deleted since, or be older than what was fetched. No seen point yet means no
 * decision has been made, so nothing is announced; the caller sets one from
 * baselineSeen() on its first look at the thread.
 */
export function unseenFromShop(
  messages: InboxMessage[],
  seen: SeenPoint | null,
): InboxMessage[] {
  if (!seen) return [];
  const idx = seen.id ? messages.findIndex((m) => m.id === seen.id) : -1;
  const after =
    idx >= 0
      ? messages.slice(idx + 1)
      : messages.filter((m) => isNewer(seenPointOf(m), seen));
  return after.filter((m) => m.sender === "ADMIN" && !isLocalId(m.id));
}

/**
 * A seen point for a device that has none, from the whole thread.
 *
 * Without a record there is no knowing what the visitor has read, so the
 * judgement is: history before their own last message they have plainly seen
 * (they answered it); a reply after it is waiting for them — but only if it is
 * recent. A thread that ended on our answer weeks ago is not news, and every
 * device with an old thread would otherwise pop it up on its next visit.
 */
export function baselineSeen(
  messages: InboxMessage[],
  nowMs: number,
  freshMs: number = FRESH_REPLY_MS,
): SeenPoint {
  const server = messages.filter((m) => !isLocalId(m.id));
  if (server.length === 0) return { id: null, at: EPOCH_ISO };

  let lastVisitor = -1;
  server.forEach((m, i) => {
    if (m.sender === "VISITOR") lastVisitor = i;
  });

  let firstNew = -1;
  for (let i = lastVisitor + 1; i < server.length; i++) {
    const m = server[i];
    if (m.sender === "ADMIN" && nowMs - time(m.createdAt) <= freshMs) {
      firstNew = i;
      break;
    }
  }

  if (firstNew === -1) return seenPointOf(server[server.length - 1]);
  if (firstNew === 0) return { id: null, at: EPOCH_ISO };
  return seenPointOf(server[firstNew - 1]);
}

/** How many account replies count as new on this device. */
export function accountUnseenCount(
  account: AccountNotice | null,
  seen: SeenPoint | null,
): number {
  if (!account || account.unread <= 0 || !account.latest) return 0;
  if (seen && !isNewer(seenPointOf(account.latest), seen)) return 0;
  return account.unread;
}

/**
 * Same judgement as baselineSeen for the account thread: with no record, an
 * unread reply older than the window is treated as already known (the navbar
 * badge and the dashboard still show it), a recent one is announced.
 */
export function accountBaseline(
  latest: InboxMessage,
  nowMs: number,
  freshMs: number = FRESH_REPLY_MS,
): SeenPoint | null {
  return nowMs - time(latest.createdAt) > freshMs ? seenPointOf(latest) : null;
}

/** Of two candidates for the pop-up, the later one. */
export function newestOf<T extends { message: InboxMessage }>(
  a: T | null,
  b: T | null,
): T | null {
  if (!a) return b;
  if (!b) return a;
  return isNewer(seenPointOf(b.message), seenPointOf(a.message)) ? b : a;
}

const PREVIEW_CHARS = 280;

/**
 * One line to show for a message where there is no room for the message
 * itself. A bare photo, voice note or document has an empty body, which a
 * preview would otherwise show as nothing at all. A caption wins when there is
 * one — it is what the shop actually wrote.
 */
export function noticeText(m: InboxMessage): string {
  const text = m.body.replace(/\s+/g, " ").trim();
  if (text) {
    return text.length > PREVIEW_CHARS
      ? `${text.slice(0, PREVIEW_CHARS - 1).trimEnd()}…`
      : text;
  }
  if (m.invoiceId) return "Sent you an invoice";
  if (m.kind === "IMAGE") return "Sent you a photo";
  if (m.kind === "VOICE") return "Sent you a voice note";
  if (isDocumentMime(m.mediaMimeType)) {
    return m.mediaFileName
      ? `Sent you a document: ${m.mediaFileName}`
      : "Sent you a document";
  }
  return "Sent you a message";
}

function parsePoint(v: unknown): SeenPoint | null {
  if (typeof v !== "object" || v === null) return null;
  const p = v as { id?: unknown; at?: unknown };
  if (typeof p.at !== "string") return null;
  if (p.id !== null && typeof p.id !== "string") return null;
  return { id: p.id, at: p.at };
}

/** Parse a stored record. Anything malformed falls back to "nothing known". */
export function parseInbox(raw: string | null): InboxRecord {
  if (!raw) return { ...EMPTY_INBOX };
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    if (typeof v !== "object" || v === null) return { ...EMPTY_INBOX };
    return {
      thread: v.thread === true,
      seen: parsePoint(v.seen),
      dismissed: parsePoint(v.dismissed),
      accountSeen: parsePoint(v.accountSeen),
    };
  } catch {
    return { ...EMPTY_INBOX };
  }
}

export function readInbox(): InboxRecord {
  try {
    return parseInbox(localStorage.getItem(INBOX_KEY));
  } catch {
    // Private mode or blocked storage: behave as a device with no record.
    return { ...EMPTY_INBOX };
  }
}

/** Merge into the stored record. Read fresh each time, so another tab's write
 *  to a different field is not clobbered. */
export function writeInbox(patch: Partial<InboxRecord>): void {
  try {
    const next = { ...readInbox(), ...patch };
    localStorage.setItem(INBOX_KEY, JSON.stringify(next));
  } catch {
    // Not remembering is survivable: the badge is rebuilt on the next look.
  }
}
