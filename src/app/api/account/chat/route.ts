import { NextResponse, type NextRequest } from "next/server";
import { getCurrentCustomer } from "@/lib/customer-auth";
import {
  adminReadThrough,
  appendMessage,
  listMessages,
  MAX_BODY_CHARS,
} from "@/lib/order-chat";
import {
  getOrCreateCustomerThread,
  mergeIntoPrimaryThread,
} from "@/lib/customer-chat";
import { replyToIdFrom, uploadChatAttachment } from "@/lib/chat-attachments";
import { messagePreview } from "@/lib/chat-files";
import { customerChannel, publishChatMessage } from "@/lib/realtime";
import { maybeAutoReply } from "@/lib/chat-auto-reply";
import { refuseIfBlockedNow } from "@/lib/blocking";
import { notifyAsync } from "@/lib/ntfy";
import { paymentCountdownFor } from "@/lib/order-countdown";
import {
  TYPING_WINDOW_MS,
  clearTyping,
  isAdminOnline,
  isFresh,
  markCustomerRead,
  setTyping,
} from "@/lib/chat-presence";

export const dynamic = "force-dynamic";

/**
 * The customer's one ongoing conversation.
 *
 * Replaces the per-order routes as the customer-facing surface: a buyer now
 * has a single thread and names the order in the message when it matters,
 * rather than hunting for the right inbox. Photos, voice notes and documents,
 * all stored as Cloudinary `authenticated` assets (see chat-attachments).
 */
async function resolve() {
  const customer = await getCurrentCustomer();
  if (!customer) {
    return { error: "Sign in to view your messages.", status: 401 } as const;
  }
  // Folds any leftover per-order threads in on first touch, so history is
  // never stranded behind a surface the customer can no longer reach.
  await mergeIntoPrimaryThread(customer.id);
  const thread = await getOrCreateCustomerThread(customer.id);
  return { customer, thread } as const;
}

export async function GET() {
  const r = await resolve();
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });

  const messages = await listMessages(r.thread.id);
  await markCustomerRead(r.thread.id);

  return NextResponse.json({
    messages,
    peerTyping: isFresh(r.thread.adminTypingAt, TYPING_WINDOW_MS),
    peerOnline: await isAdminOnline(),
    // Their own messages up to here have been read by us: two blue ticks.
    peerReadAt: await adminReadThrough(r.thread.id, r.thread.adminUnread),
    // Just ordered and nobody has answered yet: the 5-minute clock.
    countdown: await paymentCountdownFor(r.customer.id, r.thread.id),
  });
}

/** Typing ping. Cheap on purpose — one row, one column, no body. */
export async function PATCH() {
  const r = await resolve();
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  await setTyping(r.thread.id, "customer");
  return NextResponse.json({ ok: true });
}

export async function POST(req: NextRequest) {
  const r = await resolve();
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
  const refused = await refuseIfBlockedNow(req, r.customer.email);
  if (refused) return refused;

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const body = String(form.get("body") ?? "").trim();
  const file = form.get("file");
  const hasFile = file instanceof File && file.size > 0;

  if (!hasFile && !body) {
    return NextResponse.json({ error: "Nothing to send." }, { status: 400 });
  }
  if (body.length > MAX_BODY_CHARS) {
    return NextResponse.json(
      { error: `Message is too long (${MAX_BODY_CHARS} characters max).` },
      { status: 400 },
    );
  }

  /* Optional: which order this message is about. Only ever a label — it never
     grants access to anything, so an unrecognised value is harmless. */
  const rawContext = String(form.get("contextOrderNumber") ?? "").trim();
  const contextOrderNumber = rawContext ? rawContext.slice(0, 40) : null;
  const replyToId = replyToIdFrom(form.get("replyToId"));
  const channel = customerChannel(r.customer.id);
  await clearTyping(r.thread.id, "customer");

  let attachment = null;
  if (hasFile) {
    const up = await uploadChatAttachment(file, form.get("durationMs"));
    if (!up.ok) return NextResponse.json({ error: up.error }, { status: up.status });
    attachment = up.attachment;
  }

  const message = await appendMessage({
    conversationId: r.thread.id,
    sender: "VISITOR",
    kind: attachment?.kind ?? "TEXT",
    body,
    contextOrderNumber,
    replyToId,
    ...attachment,
  });
  await publishChatMessage(channel, message);

  const who = r.customer.fullName || r.customer.email;
  const noun =
    attachment?.kind === "VOICE" ? "Voice note" : attachment?.kind === "IMAGE" ? "Photo" : attachment ? "File" : "Message";
  notifyAsync({
    event: "messages",
    title: `${noun} from ${who}`,
    message: messagePreview({ ...message, mediaMimeType: attachment?.mediaMimeType, mediaFileName: attachment?.mediaFileName }),
    url: `/admin/chat?c=${r.thread.id}`,
    priority: 4,
  });
  /* The auto-reply answers a customer who wrote in while nobody is around;
     it has only ever followed a typed message, and still does. */
  if (!attachment) await maybeAutoReply(r.thread.id);
  return NextResponse.json({ message });
}
