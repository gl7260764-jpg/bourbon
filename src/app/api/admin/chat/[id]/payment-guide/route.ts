import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { appendMessage } from "@/lib/order-chat";
import { clearTyping } from "@/lib/chat-presence";
import { uploadInvoiceImage } from "@/lib/cloudinary";
import { notifyCustomerOfReply } from "@/lib/admin-reply-notify";
import { renderPaymentGuidePdf } from "@/lib/payment-guide-pdf";
import {
  PAYMENT_GUIDE_FILE_NAME,
  guideName,
  guideMessage,
  isGuideMethod,
  validateRecipient,
} from "@/lib/payment-guide";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * The inbox's Pay button: posts a step-by-step "how to pay" guide into the
 * thread — the written steps as the caption, under a drawn picture of the
 * app's screens with our email or phone already filled in.
 *
 * This only sends a message. It does not issue the order's payment details
 * (Admin → Orders does that, with its email and settlement state).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let body: { method?: unknown; email?: unknown; phone?: unknown; cashtag?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const method = body.method;
  if (!isGuideMethod(method)) {
    return NextResponse.json({ error: "Pick a payment method." }, { status: 400 });
  }
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const checked = validateRecipient(method, {
    email: str(body.email),
    phone: str(body.phone),
    cashtag: str(body.cashtag),
  });
  if (!checked.ok) return NextResponse.json({ error: checked.error }, { status: 400 });
  const recipient = checked.recipient;

  const convo = await prisma.conversation.findUnique({
    where: { id },
    select: { id: true, customerId: true },
  });
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  /* Label the guide with the order it is most likely for: the customer's
     newest order still waiting on payment. Only a chip — nothing depends on it. */
  const order = convo.customerId
    ? await prisma.order.findFirst({
        where: { customerId: convo.customerId, status: "PENDING" },
        orderBy: { createdAt: "desc" },
        select: { orderNumber: true },
      })
    : null;

  /* The picture is a help, not the message: if drawing or uploading it fails,
     the written steps still go out on their own. */
  let media: { publicId: string; bytes: number } | null = null;
  try {
    const pdf = await renderPaymentGuidePdf(method, recipient);
    const up = await uploadInvoiceImage(pdf, "bourbon/payment-guides");
    media = { publicId: up.publicId, bytes: up.bytes };
  } catch (err) {
    console.error(`[payment-guide] picture failed for ${method}; sending text only:`, err);
  }

  const created = await appendMessage({
    conversationId: id,
    sender: "ADMIN",
    kind: media ? "IMAGE" : "TEXT",
    body: guideMessage(method, recipient),
    contextOrderNumber: order?.orderNumber ?? null,
    ...(media
      ? {
          mediaPublicId: media.publicId,
          mediaMimeType: "image/jpeg",
          mediaBytes: media.bytes,
          mediaFileName: PAYMENT_GUIDE_FILE_NAME,
        }
      : {}),
  });

  // Same as a typed reply: the operator has read the thread they just wrote in.
  await prisma.conversation.update({ where: { id }, data: { adminUnread: 0 } });
  await clearTyping(id, "admin");

  if (convo.customerId) {
    await notifyCustomerOfReply(convo.customerId, created, {
      title: "Bourbon & Oak sent payment steps",
      body: `How to pay with ${guideName(method)}, in 4 steps.`,
    });
  }

  return NextResponse.json({ message: created, withImage: media !== null });
}
