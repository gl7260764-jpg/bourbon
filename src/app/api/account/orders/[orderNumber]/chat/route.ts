import { NextResponse, type NextRequest } from "next/server";
import { getCurrentCustomer } from "@/lib/customer-auth";
import {
  appendMessage,
  findOrderForCustomer,
  getOrCreateOrderThread,
  listMessages,
  markRead,
  MAX_BODY_CHARS,
} from "@/lib/order-chat";
import { replyToIdFrom, uploadChatAttachment } from "@/lib/chat-attachments";
import { prisma } from "@/lib/prisma";
import { orderChannel, publishChatMessage } from "@/lib/realtime";
import { refuseIfBlockedNow } from "@/lib/blocking";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ orderNumber: string }> };

/** Both verbs need the same three checks, so they share one gate. */
async function resolve(orderNumber: string) {
  const customer = await getCurrentCustomer();
  if (!customer) return { error: "Sign in to view this conversation.", status: 401 } as const;

  const order = await findOrderForCustomer(orderNumber, customer);
  // 404 for "not found" and "not yours" alike, so order numbers stay
  // non-enumerable.
  if (!order) return { error: "Order not found.", status: 404 } as const;

  return { customer, order } as const;
}

export async function GET(_req: NextRequest, ctx: Ctx) {
  const { orderNumber } = await ctx.params;
  const r = await resolve(orderNumber);
  if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });

  const thread = await prisma.conversation.findUnique({
    where: { orderId: r.order.id },
    select: { id: true },
  });
  if (!thread) return NextResponse.json({ messages: [] });

  const messages = await listMessages(thread.id);
  await markRead(thread.id, "customer");
  return NextResponse.json({ messages });
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const { orderNumber } = await ctx.params;
  const r = await resolve(orderNumber);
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

  const thread = await getOrCreateOrderThread({
    orderId: r.order.id,
    customerId: r.customer.id,
  });

  let attachment = null;
  if (hasFile) {
    const up = await uploadChatAttachment(file, form.get("durationMs"));
    if (!up.ok) return NextResponse.json({ error: up.error }, { status: up.status });
    attachment = up.attachment;
  }

  const message = await appendMessage({
    conversationId: thread.id,
    sender: "VISITOR",
    kind: attachment?.kind ?? "TEXT",
    body,
    replyToId: replyToIdFrom(form.get("replyToId")),
    ...attachment,
  });
  await publishChatMessage(orderChannel(orderNumber), message);
  return NextResponse.json({ message });
}
