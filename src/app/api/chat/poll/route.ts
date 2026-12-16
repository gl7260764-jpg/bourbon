import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { findVisitorConversationId } from "@/lib/chat";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { adminReadThrough } from "@/lib/order-chat";
import {
  TYPING_WINDOW_MS,
  isAdminOnline,
  isFresh,
} from "@/lib/chat-presence";

export const dynamic = "force-dynamic";

/* The attachment fields let the widget say "Sent you a photo" rather than show
   an empty preview for a bare photo, voice note, document or invoice. No media
   URL: those are signed per view on the dashboard, never handed out here. */
const MESSAGE_FIELDS = {
  id: true,
  body: true,
  sender: true,
  createdAt: true,
  kind: true,
  mediaMimeType: true,
  mediaFileName: true,
  invoiceId: true,
} as const;

/**
 * Replies waiting in the signed-in customer's own threads — the dashboard
 * conversation the device-scoped widget thread never contains. Asked for with
 * `?account=1`, which the widget sends only when the navbar's unread count for
 * a signed-in customer changes, never on its regular tick.
 *
 * The widget's own thread is left out even when it is stamped with this
 * customer: the widget already counts that one itself, and counting it twice
 * would put "2" on the badge for one reply. Read-only — nothing is marked read
 * and nothing is merged; the dashboard does both when it is opened.
 */
async function accountNotice(excludeConversationId: string | null) {
  const customer = await getCurrentCustomer().catch(() => null);
  if (!customer) return { signedIn: false, unread: 0, latest: null };

  const threads = await prisma.conversation.findMany({
    where: {
      customerId: customer.id,
      customerUnread: { gt: 0 },
      ...(excludeConversationId ? { id: { not: excludeConversationId } } : {}),
    },
    select: { id: true, customerUnread: true },
  });
  const unread = threads.reduce((n, t) => n + t.customerUnread, 0);
  if (unread === 0) return { signedIn: true, unread: 0, latest: null };

  const latest = await prisma.chatMessage.findFirst({
    where: {
      conversationId: { in: threads.map((t) => t.id) },
      sender: "ADMIN",
      deletedAt: null,
    },
    orderBy: { createdAt: "desc" },
    select: MESSAGE_FIELDS,
  });
  return { signedIn: true, unread, latest };
}

/**
 * Visitor widget polls this every few seconds. Returns messages newer than the
 * `after` id (or the whole thread when omitted), plus whether we are typing or
 * at the desk — the widget header says so rather than showing a fixed "we
 * reply in a few minutes" that is true at 3am. No conversation yet → empty.
 */
export async function GET(req: NextRequest) {
  const wantsAccount = req.nextUrl.searchParams.get("account") === "1";
  const conversationId = await findVisitorConversationId(req);
  if (!conversationId) {
    // Presence still answers: the header is worth being honest about before
    // the visitor has said anything.
    const [adminOnline, account] = await Promise.all([
      isAdminOnline(),
      wantsAccount ? accountNotice(null) : Promise.resolve(undefined),
    ]);
    return NextResponse.json({
      conversationId: null,
      messages: [],
      adminTyping: false,
      adminOnline,
      ...(account ? { account } : {}),
    });
  }

  const after = req.nextUrl.searchParams.get("after");
  let afterDate: Date | undefined;
  if (after) {
    const found = await prisma.chatMessage.findUnique({
      where: { id: after },
      select: { createdAt: true },
    });
    afterDate = found?.createdAt;
  }

  const [messages, convo, adminOnline, account] = await Promise.all([
    prisma.chatMessage.findMany({
      where: {
        conversationId,
        deletedAt: null,
        ...(afterDate ? { createdAt: { gt: afterDate } } : {}),
      },
      orderBy: { createdAt: "asc" },
      select: MESSAGE_FIELDS,
    }),
    prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { adminTypingAt: true, adminUnread: true },
    }),
    isAdminOnline(),
    wantsAccount ? accountNotice(conversationId) : Promise.resolve(undefined),
  ]);

  return NextResponse.json({
    conversationId,
    messages,
    adminTyping: isFresh(convo?.adminTypingAt, TYPING_WINDOW_MS),
    adminOnline,
    // The visitor's own messages up to here have been read by us.
    adminReadAt: convo ? await adminReadThrough(conversationId, convo.adminUnread) : null,
    ...(account ? { account } : {}),
  });
}
