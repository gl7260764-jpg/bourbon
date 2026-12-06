import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { deleteChatMessage, editChatMessage } from "@/lib/chat-moderation";

export const dynamic = "force-dynamic";

/* Same moderation as the inbox, reached from an order's page, where the thread
   is known by its order number rather than its id. Middleware gates
   /api/admin/:path*. */

type Ctx = { params: Promise<{ orderNumber: string; messageId: string }> };

async function threadId(orderNumber: string): Promise<string | null> {
  const order = await prisma.order.findUnique({
    where: { orderNumber },
    select: { conversation: { select: { id: true } } },
  });
  return order?.conversation?.id ?? null;
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { orderNumber, messageId } = await params;
  const id = await threadId(orderNumber);
  if (!id) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const r = await deleteChatMessage(id, messageId, "admin");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, id: r.id });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { orderNumber, messageId } = await params;
  const id = await threadId(orderNumber);
  if (!id) return NextResponse.json({ error: "Message not found." }, { status: 404 });
  const payload = (await req.json().catch(() => null)) as { body?: unknown } | null;
  if (!payload) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const r = await editChatMessage(id, messageId, payload.body, "admin");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ message: r.message });
}
