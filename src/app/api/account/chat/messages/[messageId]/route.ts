import { NextResponse, type NextRequest } from "next/server";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { prisma } from "@/lib/prisma";
import { deleteChatMessage, editChatMessage } from "@/lib/chat-moderation";

export const dynamic = "force-dynamic";

/**
 * A customer deleting or editing one of their own messages — their own, in
 * their own thread, within the window chat-moderation sets. The thread is
 * always the signed-in customer's, so a message id from anyone else's
 * conversation answers 404.
 */

type Ctx = { params: Promise<{ messageId: string }> };

async function threadFor(customerId: string) {
  // Find, not get-or-create: a delete must never be what opens a thread.
  return prisma.conversation.findFirst({
    where: { customerId, isPrimary: true },
    orderBy: { createdAt: "asc" },
    select: { id: true },
  });
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { messageId } = await params;
  const customer = await getCurrentCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to manage your messages." }, { status: 401 });
  const thread = await threadFor(customer.id);
  if (!thread) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const r = await deleteChatMessage(thread.id, messageId, "customer");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, id: r.id });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { messageId } = await params;
  const customer = await getCurrentCustomer();
  if (!customer) return NextResponse.json({ error: "Sign in to manage your messages." }, { status: 401 });
  const thread = await threadFor(customer.id);
  if (!thread) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const payload = (await req.json().catch(() => null)) as { body?: unknown } | null;
  if (!payload) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const r = await editChatMessage(thread.id, messageId, payload.body, "customer");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ message: r.message });
}
