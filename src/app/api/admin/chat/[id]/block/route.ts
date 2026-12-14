import { NextResponse, type NextRequest } from "next/server";
import { extractIp } from "@/lib/geo";
import { conversationSeed, createBlock, removeBlocksFor } from "@/lib/blocking";

export const dynamic = "force-dynamic";

/** Block the person behind this thread from the whole storefront. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const seed = await conversationSeed(id);
  if (!seed) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  const result = await createBlock(seed, "chat", extractIp(req.headers));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 });
  return NextResponse.json(result);
}

/** Let them back in. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const seed = await conversationSeed(id);
  if (!seed) return NextResponse.json({ error: "Conversation not found." }, { status: 404 });

  await removeBlocksFor(seed);
  return NextResponse.json({ ok: true });
}
