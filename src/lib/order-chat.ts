import type { ChatMessageKind, ChatSender, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { signedChatDocumentUrl, signedChatMediaUrl } from "@/lib/cloudinary";
import { isDocumentMime, messagePreview } from "@/lib/chat-files";
import { PAYMENT_GUIDE_FILE_NAME } from "@/lib/payment-guide";
import { announceChat } from "@/lib/realtime";

/**
 * Order-scoped conversations.
 *
 * One thread per order, created lazily on the first message so an order that
 * nobody ever asks about carries no empty row. Both the customer surface and
 * the admin surface go through here, which is what keeps authorisation in one
 * place instead of duplicated across four routes.
 */

export const MAX_BODY_CHARS = 4000;

export type ChatMessageView = {
  id: string;
  sender: ChatSender;
  kind: ChatMessageKind;
  body: string;
  createdAt: string;
  /** Signed, short-lived. Null for text messages. */
  mediaUrl: string | null;
  mediaDurationMs: number | null;
  /** Order this message is about, when it is about one. Rendered as a chip. */
  contextOrderNumber: string | null;
  /* An invoice delivered into the thread, rendered as a card with a download
     link. Deliberately not a ChatMessageKind — see the schema comment on
     ChatMessage.invoiceId for why that enum is left alone. */
  invoice: { number: string; total: string; status: string } | null;
  /** A document (PDF, Word…). Its link is signed and short-lived like mediaUrl. */
  file: { url: string; name: string; mime: string; bytes: number | null } | null;
  /** The message this one answers. `text` is a one-line preview of it. */
  replyTo: { id: string; sender: ChatSender; text: string; deleted: boolean } | null;
  /** Edited after sending. Surfaces choose whether to say so. */
  edited: boolean;
  /** A payment guide picture: shown whole and large, never cropped. */
  guide: boolean;
};

/* Every read of a message selects exactly this, so a field added to the view
   cannot reach one surface and silently miss another — which is how invoices
   once sent fine and never appeared in the admin inbox. */
export const MESSAGE_SELECT = {
  id: true,
  sender: true,
  kind: true,
  body: true,
  createdAt: true,
  mediaPublicId: true,
  mediaMimeType: true,
  mediaDurationMs: true,
  mediaBytes: true,
  mediaFileName: true,
  contextOrderNumber: true,
  editedAt: true,
  invoice: {
    select: { invoiceNumber: true, total: true, voidedAt: true, snapshot: true },
  },
  replyTo: {
    select: {
      id: true,
      sender: true,
      kind: true,
      body: true,
      mediaMimeType: true,
      mediaFileName: true,
      deletedAt: true,
    },
  },
} satisfies Prisma.ChatMessageSelect;

export type MessageRow = Prisma.ChatMessageGetPayload<{ select: typeof MESSAGE_SELECT }>;

/**
 * Resolve the order a signed-in customer is allowed to talk about.
 *
 * Matches on the account link OR the order email, mirroring the dashboard —
 * orders placed before customer accounts existed have a null customerId and
 * would otherwise be unreachable by their own owner. Returns null rather than
 * throwing so callers answer 404 for both "no such order" and "not yours",
 * which keeps order numbers from being enumerable.
 */
export async function findOrderForCustomer(
  orderNumber: string,
  customer: { id: string; email: string },
) {
  return prisma.order.findFirst({
    where: {
      orderNumber,
      OR: [{ customerId: customer.id }, { email: customer.email }],
    },
    select: { id: true, orderNumber: true, email: true, customerId: true },
  });
}

export async function getOrCreateOrderThread(input: {
  orderId: string;
  customerId: string | null;
}) {
  const existing = await prisma.conversation.findUnique({
    where: { orderId: input.orderId },
    select: { id: true },
  });
  if (existing) return existing;

  return prisma.conversation.create({
    // visitorId is required by the storefront widget's schema and meaningless
    // for an order thread, so it carries a stable synthetic value rather than
    // an empty string that could collide across orders.
    data: {
      orderId: input.orderId,
      customerId: input.customerId,
      visitorId: `order:${input.orderId}`,
    },
    select: { id: true },
  });
}

export function toView(m: MessageRow): ChatMessageView {
  const isDocument = !!m.mediaPublicId && isDocumentMime(m.mediaMimeType);
  return {
    id: m.id,
    sender: m.sender,
    kind: m.kind,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    mediaUrl:
      m.mediaPublicId && !isDocument
        ? signedChatMediaUrl(m.mediaPublicId, m.kind === "VOICE" ? "audio" : "image")
        : null,
    mediaDurationMs: m.mediaDurationMs,
    contextOrderNumber: m.contextOrderNumber ?? null,
    invoice: m.invoice
      ? {
          number: m.invoice.invoiceNumber,
          total: String(m.invoice.total),
          status: m.invoice.voidedAt
            ? "VOID"
            : ((m.invoice.snapshot as { status?: string } | null)?.status ?? "DUE"),
        }
      : null,
    file: isDocument
      ? {
          url: signedChatDocumentUrl(m.mediaPublicId!),
          name: m.mediaFileName || "Document",
          mime: m.mediaMimeType!,
          bytes: m.mediaBytes,
        }
      : null,
    /* A deleted original still answers for the quote, but only as "deleted":
       its text must not leak back into the thread through a reply. */
    replyTo: m.replyTo
      ? {
          id: m.replyTo.id,
          sender: m.replyTo.sender,
          text: m.replyTo.deletedAt ? "" : messagePreview(m.replyTo),
          deleted: !!m.replyTo.deletedAt,
        }
      : null,
    edited: !!m.editedAt,
    guide: m.kind === "IMAGE" && m.mediaFileName === PAYMENT_GUIDE_FILE_NAME,
  };
}

export async function listMessages(conversationId: string): Promise<ChatMessageView[]> {
  const rows = await prisma.chatMessage.findMany({
    // Deleted messages are filtered here rather than at the component, so a
    // new caller cannot accidentally surface one.
    where: { conversationId, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: MESSAGE_SELECT,
  });
  return rows.map(toView);
}

/**
 * The id a new message may quote: one that exists, sits in the same thread
 * and has not been deleted. Anything else becomes a plain message rather than
 * an error — a stale reply from a tab left open must still send.
 */
async function validReplyTarget(
  conversationId: string,
  replyToId: string | null | undefined,
): Promise<string | null> {
  if (!replyToId || typeof replyToId !== "string" || replyToId.length > 64) return null;
  const target = await prisma.chatMessage.findFirst({
    where: { id: replyToId, conversationId, deletedAt: null },
    select: { id: true },
  });
  return target?.id ?? null;
}

/**
 * Append a message and move the thread's denormalised counters in the same
 * transaction, so an inbox badge can never disagree with its own messages.
 */
export async function appendMessage(input: {
  conversationId: string;
  sender: ChatSender;
  kind: ChatMessageKind;
  body: string;
  mediaPublicId?: string | null;
  mediaMimeType?: string | null;
  mediaDurationMs?: number | null;
  mediaBytes?: number | null;
  /** Shown on a document's card. */
  mediaFileName?: string | null;
  /** Which order this message is about, when it is about one. Label only. */
  contextOrderNumber?: string | null;
  /** Invoice delivered by this message, when it carries one. */
  invoiceId?: string | null;
  /** The message this one answers. Checked against the thread here. */
  replyToId?: string | null;
}): Promise<ChatMessageView> {
  const fromCustomer = input.sender === "VISITOR";
  const replyToId = await validReplyTarget(input.conversationId, input.replyToId);

  const [message, convo] = await prisma.$transaction([
    prisma.chatMessage.create({
      data: {
        conversationId: input.conversationId,
        sender: input.sender,
        kind: input.kind,
        body: input.body,
        mediaPublicId: input.mediaPublicId ?? null,
        mediaMimeType: input.mediaMimeType ?? null,
        mediaDurationMs: input.mediaDurationMs ?? null,
        mediaBytes: input.mediaBytes ?? null,
        mediaFileName: input.mediaFileName ?? null,
        contextOrderNumber: input.contextOrderNumber ?? null,
        invoiceId: input.invoiceId ?? null,
        replyToId,
      },
      select: MESSAGE_SELECT,
    }),
    prisma.conversation.update({
      where: { id: input.conversationId },
      data: {
        lastMessageAt: new Date(),
        lastMessageFrom: input.sender,
        status: "OPEN",
        ...(fromCustomer
          ? { adminUnread: { increment: 1 } }
          : { customerUnread: { increment: 1 } }),
      },
      select: { customerId: true },
    }),
  ]);

  // Every open screen on this thread, and the admin inbox, fetches it now.
  await announceChat(input.conversationId, { customerId: convo.customerId });
  return toView(message);
}

/**
 * How far the operator has read, for the customer's ticks.
 *
 * Derived from the operator's own unread count rather than stored: the newest
 * `adminUnread` customer messages are the unread ones, so everything up to the
 * customer message before them has been seen. Returns that message's time, or
 * null when none has been read yet. The customer's two ticks and the
 * operator's unread badge therefore always agree, because they are one number.
 */
export async function adminReadThrough(
  conversationId: string,
  adminUnread: number,
): Promise<string | null> {
  const lastRead = await prisma.chatMessage.findFirst({
    where: { conversationId, sender: "VISITOR", deletedAt: null },
    orderBy: { createdAt: "desc" },
    skip: Math.max(0, adminUnread),
    select: { createdAt: true },
  });
  return lastRead?.createdAt.toISOString() ?? null;
}

/** Clear the badge for whichever side just opened the thread. */
export async function markRead(
  conversationId: string,
  reader: "customer" | "admin",
): Promise<void> {
  await prisma.conversation.update({
    where: { id: conversationId },
    data: reader === "admin" ? { adminUnread: 0 } : { customerUnread: 0 },
  });
}
