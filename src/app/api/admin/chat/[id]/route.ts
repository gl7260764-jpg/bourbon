import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { MAX_CHAT_MESSAGE_LEN } from "@/lib/chat";
import { appendMessage, MESSAGE_SELECT, toView } from "@/lib/order-chat";
import { replyToIdFrom, uploadChatAttachment, type ChatAttachment } from "@/lib/chat-attachments";
import { messagePreview } from "@/lib/chat-files";
import { visitorLabel } from "@/lib/visitor";
import { chatRecipient } from "./email/recipient";
import { conversationSeed, findBlock } from "@/lib/blocking";
import { customerChannel, publishChatMessage } from "@/lib/realtime";
import { sendToCustomer } from "@/lib/push";
import { chatReach } from "@/lib/chat-reach";
import {
  TYPING_WINDOW_MS,
  clearTyping,
  isFresh,
  setTyping,
  isCustomerOnline,
  touchAdminPresence,
} from "@/lib/chat-presence";

export const dynamic = "force-dynamic";

/**
 * Load a thread. Supports incremental polling via `?after=<messageId>`.
 * On a full load (no `after`) the conversation is marked read for the admin.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const after = req.nextUrl.searchParams.get("after");

  const convo = await prisma.conversation.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      visitorTypingAt: true,
      customerLastReadAt: true,
      customer: { select: { email: true, fullName: true } },
      order: { select: { email: true } },
      customerId: true,
      visitorId: true,
    },
  });
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  /* The address the Email button will use — the same resolution the email
     route repeats server-side, so what the operator sees is where it goes.
     Full loads only — the first and the inbox's periodic full sync, which
     picks up an address given mid-conversation. The incremental polls every
     few seconds skip the lookup. */
  const recipient = after ? null : await chatRecipient(convo);
  // Same cadence: the Block button only needs it on a full load.
  const seed = after ? null : await conversationSeed(id);
  const blocked = seed ? Boolean(await findBlock(seed)) : false;
  // App installed / reply lands instantly — full loads only, like the email.
  const reach = after
    ? null
    : await chatReach({ customerId: convo.customerId, visitorId: convo.visitorId });

  // The inbox being open is what "online" means for the operator.
  await touchAdminPresence().catch(() => {});

  let afterDate: Date | undefined;
  if (after) {
    const found = await prisma.chatMessage.findUnique({
      where: { id: after },
      select: { createdAt: true },
    });
    afterDate = found?.createdAt;
  }

  const rows = await prisma.chatMessage.findMany({
    where: {
      conversationId: id,
      deletedAt: null,
      ...(afterDate ? { createdAt: { gt: afterDate } } : {}),
    },
    orderBy: { createdAt: "asc" },
    /* The shared select, so whatever the customer's view carries — invoices,
       documents, the quote a reply answers — the inbox carries too. Media is
       signed per read in toView, never stored as a permanent URL. */
    select: MESSAGE_SELECT,
  });
  const messages = rows.map(toView);

  /* Opening (full load) clears the unread badge, and so does a poll that just
     put a new customer message on the operator's open screen — that is them
     reading it, and it is what turns the customer's ticks blue. */
  if (!after || rows.some((r) => r.sender === "VISITOR")) {
    await prisma.conversation.update({
      where: { id },
      data: { adminUnread: 0 },
    });
  }

  return NextResponse.json({
    conversationId: id,
    status: convo.status,
    /* Best address on file — the account, else the order, else the one the
       device gave on the storefront. `emailSource` says which; only
       "account" matches what the inbox list shows for the same thread. */
    email: recipient?.email ?? null,
    emailSource: recipient?.source ?? null,
    name: convo.customer?.fullName || null,
    codename: visitorLabel(convo.visitorId),
    /* Full loads only, like the email. An incremental poll leaves it out
       rather than sending a false that would flip the button back. */
    ...(after ? {} : { blocked, reach }),
    messages,
    // Only the operator sees these three.
    peerTyping: isFresh(convo.visitorTypingAt, TYPING_WINDOW_MS),
    /* An anonymous storefront thread has no customer behind it, so there is
       no session to read presence from — those stay false rather than
       guessing from the device cookie. */
    peerOnline: convo.customerId ? await isCustomerOnline(convo.customerId) : false,
    customerLastReadAt: convo.customerLastReadAt?.toISOString() ?? null,
  });
}

/** Typing ping from the operator, and a presence heartbeat with it. */
export async function PATCH(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const exists = await prisma.conversation.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!exists) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }
  await Promise.all([setTyping(id, "admin"), touchAdminPresence()]);
  return NextResponse.json({ ok: true });
}

interface ReplyBody {
  message?: string;
  replyToId?: string;
}

/** Admin sends a reply into the thread. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  /* Two shapes: JSON for a plain reply (what the inbox has always sent), and
     multipart when there is a file. Kept on one route so the reply, the
     counters, the push and the auto-reply guard all stay in one place. */
  const contentType = req.headers.get("content-type") ?? "";
  let message = "";
  let file: File | null = null;
  let durationMs: unknown = null;
  let replyToId: string | null = null;

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    if (!form) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    message = String(form.get("message") ?? "").trim();
    const f = form.get("file");
    if (f instanceof File && f.size > 0) file = f;
    durationMs = form.get("durationMs");
    replyToId = replyToIdFrom(form.get("replyToId"));
  } else {
    let body: ReplyBody;
    try {
      body = (await req.json()) as ReplyBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
    }
    message = body.message?.trim() ?? "";
    replyToId = replyToIdFrom(body.replyToId);
  }

  if (!message && !file) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }
  if (message.length > MAX_CHAT_MESSAGE_LEN) {
    return NextResponse.json(
      { error: `Message too long (max ${MAX_CHAT_MESSAGE_LEN} characters).` },
      { status: 400 },
    );
  }

  const convo = await prisma.conversation.findUnique({
    where: { id },
    select: { id: true, customerId: true },
  });
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  /* appendMessage rather than a raw create: it moves lastMessageAt and BOTH
     unread counters inside one transaction. Writing the message by hand here
     bumped nothing on the customer's side, so a reply sent from this inbox
     never lit their badge. */
  let attachment: ChatAttachment | null = null;
  if (file) {
    const up = await uploadChatAttachment(file, durationMs);
    if (!up.ok) return NextResponse.json({ error: up.error }, { status: up.status });
    attachment = up.attachment;
  }
  const created = await appendMessage({
    conversationId: id,
    sender: "ADMIN",
    kind: attachment?.kind ?? "TEXT",
    body: message,
    replyToId,
    ...attachment,
  });

  // The admin has clearly read the thread they just replied in.
  await prisma.conversation.update({ where: { id }, data: { adminUnread: 0 } });
  await clearTyping(id, "admin");

  /* Neither of these may fail the reply — the message is already written and
     the dashboard polls regardless. */
  if (convo.customerId) {
    const line = messagePreview({
      ...created,
      mediaMimeType: attachment?.mediaMimeType,
      mediaFileName: attachment?.mediaFileName,
    });
    const preview = line.length > 90 ? `${line.slice(0, 90)}…` : line;
    try {
      await publishChatMessage(customerChannel(convo.customerId), created);
    } catch (err) {
      console.error("[admin chat] realtime publish failed:", err);
    }
    try {
      await sendToCustomer(convo.customerId, {
        title: "Bourbon & Oak replied",
        body: preview,
        url: "/account?chat=1",
        tag: `customer-${convo.customerId}-chat`,
      });
    } catch (err) {
      console.error("[admin chat] push failed:", err);
    }
  }

  return NextResponse.json({ message: created });
}
