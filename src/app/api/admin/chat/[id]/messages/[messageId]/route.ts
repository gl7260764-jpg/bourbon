import { NextResponse, type NextRequest } from "next/server";
import { deleteChatMessage, editChatMessage } from "@/lib/chat-moderation";

export const dynamic = "force-dynamic";

/**
 * Operator moderation of a single message in the inbox. Admin-only by virtue
 * of living under /api/admin, which middleware gates. The rules — and why a
 * customer's words are never editable — live in chat-moderation.
 */

type Ctx = { params: Promise<{ id: string; messageId: string }> };

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id, messageId } = await params;
  const r = await deleteChatMessage(id, messageId, "admin");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ ok: true, id: r.id });
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id, messageId } = await params;
  const payload = (await req.json().catch(() => null)) as { body?: unknown } | null;
  if (!payload) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const r = await editChatMessage(id, messageId, payload.body, "admin");
  if (!r.ok) return NextResponse.json({ error: r.error }, { status: r.status });
  return NextResponse.json({ message: r.message });
}
