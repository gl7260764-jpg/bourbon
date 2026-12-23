import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { findOrderForCustomer } from "@/lib/order-chat";
import { authorizeChannel } from "@/lib/realtime";
import { ADMIN_CHANNEL } from "@/lib/realtime-channels";
import { ADMIN_COOKIE, expectedTokenForCurrentPassword } from "@/lib/admin-auth";
import { VISITOR_COOKIE } from "@/lib/visitor";

export const dynamic = "force-dynamic";

/**
 * Pusher private-channel authorisation.
 *
 * Without this, channel names are guessable strings and anyone could subscribe
 * to `private-order-BO-1043` and read another customer's thread in real time.
 * A subscription is signed only for someone who may read that thread, or for a
 * signed-in admin. The events carry little (an id, or a message the reader
 * could fetch anyway), but the rule is the same as for the thread itself.
 *
 *   private-admin                the operator only
 *   private-conversation-<id>    the operator, the device that started it
 *                                (its bol_vid cookie), or its signed-in customer
 *   private-customer-<id>        the operator, or that customer
 *   private-order-<number>       the operator, or that order's customer
 */
export async function POST(req: NextRequest) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const socketId = String(form.get("socket_id") ?? "");
  const channel = String(form.get("channel_name") ?? "");
  if (!socketId || !channel) {
    return NextResponse.json({ error: "Unknown channel." }, { status: 400 });
  }

  const allowed = await mayRead(req, channel);
  if (allowed === "unknown") return NextResponse.json({ error: "Unknown channel." }, { status: 400 });
  if (allowed === "signed-out") return NextResponse.json({ error: "Not authorised." }, { status: 401 });
  if (!allowed) return NextResponse.json({ error: "Not authorised." }, { status: 403 });

  const auth = authorizeChannel(socketId, channel);
  if (!auth) return NextResponse.json({ error: "Realtime unavailable." }, { status: 503 });
  return NextResponse.json(auth);
}

async function isAdmin(): Promise<boolean> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const expected = await expectedTokenForCurrentPassword();
  return Boolean(expected && token === expected);
}

async function mayRead(
  req: NextRequest,
  channel: string,
): Promise<boolean | "unknown" | "signed-out"> {
  if (channel === ADMIN_CHANNEL) return isAdmin();

  if (channel.startsWith("private-conversation-")) {
    const id = channel.slice("private-conversation-".length);
    if (!id) return "unknown";
    if (await isAdmin()) return true;
    const convo = await prisma.conversation.findUnique({
      where: { id },
      select: { visitorId: true, customerId: true },
    });
    if (!convo) return false;
    const visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
    if (visitorId && convo.visitorId === visitorId) return true;
    if (convo.customerId) {
      const me = await getCurrentCustomer().catch(() => null);
      return me?.id === convo.customerId;
    }
    return false;
  }

  /* Customer threads. The channel embeds the customer id, so the only holder
     ever signed for it is that customer — or an admin, who can already read
     every thread from the inbox. */
  if (channel.startsWith("private-customer-")) {
    const customerId = channel.slice("private-customer-".length);
    if (!customerId) return "unknown";
    if (await isAdmin()) return true;
    const me = await getCurrentCustomer();
    if (!me) return "signed-out";
    return me.id === customerId;
  }

  if (channel.startsWith("private-order-")) {
    const orderNumber = channel.slice("private-order-".length);
    if (!orderNumber) return "unknown";
    if (await isAdmin()) return true;
    const customer = await getCurrentCustomer();
    if (!customer) return "signed-out";
    return Boolean(await findOrderForCustomer(orderNumber, customer));
  }

  return "unknown";
}
