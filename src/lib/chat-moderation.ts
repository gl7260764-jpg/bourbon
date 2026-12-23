import { prisma } from "@/lib/prisma";
import { MAX_BODY_CHARS, MESSAGE_SELECT, toView, type ChatMessageView } from "@/lib/order-chat";
import { CUSTOMER_EDIT_WINDOW_MS } from "@/lib/chat-files";
import { announceChat } from "@/lib/realtime";

/**
 * Deleting and editing a message, for whoever is allowed to.
 *
 * The operator may delete anything in a thread and edit what they wrote.
 * A customer may delete or edit only their own messages, and only for
 * CUSTOMER_EDIT_WINDOW_MS after sending.
 *
 * Nobody edits someone else's words: deleting removes something that was
 * said, but editing it puts words in their mouth, and these threads carry
 * payment claims a dispute may later turn on.
 *
 * Deletes are soft. The row stays, every read path filters it, and each
 * client full-replaces its list on the next poll, so the message is simply
 * gone — no tombstone.
 */

export type ChatActor = "admin" | "customer";

type Fail = { ok: false; status: number; error: string };

function fail(status: number, error: string): Fail {
  return { ok: false, status, error };
}

async function load(conversationId: string, messageId: string) {
  const message = await prisma.chatMessage.findUnique({
    where: { id: messageId },
    select: {
      id: true,
      conversationId: true,
      sender: true,
      body: true,
      deletedAt: true,
      originalBody: true,
      createdAt: true,
    },
  });
  if (!message || message.conversationId !== conversationId) return null;
  return message;
}

/** The customer-side gate both actions share: theirs, and still fresh. */
function customerMayChange(message: { sender: string; createdAt: Date }, verb: string): Fail | null {
  if (message.sender !== "VISITOR") return fail(403, `You can only ${verb} your own messages.`);
  if (Date.now() - message.createdAt.getTime() > CUSTOMER_EDIT_WINDOW_MS) {
    return fail(403, `Messages can only be ${verb === "edit" ? "edited" : "deleted"} for 15 minutes after sending.`);
  }
  return null;
}

export async function deleteChatMessage(
  conversationId: string,
  messageId: string,
  actor: ChatActor,
): Promise<{ ok: true; id: string } | Fail> {
  const message = await load(conversationId, messageId);
  if (!message) return fail(404, "Message not found.");
  if (message.deletedAt) return { ok: true, id: messageId };
  if (actor === "customer") {
    const refused = customerMayChange(message, "delete");
    if (refused) return refused;
  }

  /* Unread counters are denormalised on the conversation, so removing a
     message that was still unread has to move the counter too — otherwise the
     badge keeps promising something the thread no longer contains. Clamped at
     zero because the counters are also reset by "mark read" and could already
     be lower than the number of unread rows. */
  const isFromCustomer = message.sender === "VISITOR";
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: { adminUnread: true, customerUnread: true },
  });

  await prisma.$transaction([
    prisma.chatMessage.update({
      where: { id: messageId },
      data: { deletedAt: new Date(), deletedBy: actor },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: isFromCustomer
        ? { adminUnread: Math.max(0, (convo?.adminUnread ?? 0) - 1) }
        : { customerUnread: Math.max(0, (convo?.customerUnread ?? 0) - 1) },
    }),
  ]);

  /* lastMessageAt drives the inbox ordering and preview. If the message just
     removed was the newest one, fall back to the newest that remains so the
     thread does not advertise a message nobody can open. Only rewritten when
     something remains: both columns are non-nullable. */
  const newest = await prisma.chatMessage.findFirst({
    where: { conversationId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true, sender: true },
  });
  if (newest) {
    await prisma.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: newest.createdAt, lastMessageFrom: newest.sender },
    });
  }

  // A delete changes a message already on screen: a whole re-read, not "new since".
  await announceChat(conversationId, { full: true });
  return { ok: true, id: messageId };
}

export async function editChatMessage(
  conversationId: string,
  messageId: string,
  rawBody: unknown,
  actor: ChatActor,
): Promise<{ ok: true; message: ChatMessageView } | Fail> {
  const body = (typeof rawBody === "string" ? rawBody : "").trim();
  if (!body) return fail(400, "A message cannot be empty. Delete it instead.");
  if (body.length > MAX_BODY_CHARS) {
    return fail(400, `Message is too long (${MAX_BODY_CHARS} characters max).`);
  }

  const message = await load(conversationId, messageId);
  if (!message || message.deletedAt) return fail(404, "Message not found.");
  if (actor === "admin" && message.sender !== "ADMIN") {
    return fail(403, "Only your own messages can be edited.");
  }
  if (actor === "customer") {
    const refused = customerMayChange(message, "edit");
    if (refused) return refused;
  }

  const updated = await prisma.chatMessage.update({
    where: { id: messageId },
    data: {
      body,
      editedAt: new Date(),
      // Keep the wording as it FIRST stood. A second edit must not overwrite
      // the original with the text of the first edit.
      originalBody: message.originalBody ?? message.body,
    },
    select: MESSAGE_SELECT,
  });

  await announceChat(conversationId, { full: true });
  return { ok: true, message: toView(updated) };
}
