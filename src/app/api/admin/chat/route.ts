import { NextResponse } from "next/server";
import { messagePreview } from "@/lib/chat-files";
import { prisma } from "@/lib/prisma";
import { visitorLabel } from "@/lib/visitor";
import { chatReachMany } from "@/lib/chat-reach";

export const dynamic = "force-dynamic";

/**
 * Admin inbox. Returns OPEN conversations newest-first with a last-message
 * preview, unread count, and the visitor's geo for context. Polled by the
 * admin chat page to keep the list and unread badges live.
 */
export async function GET() {
  const conversations = await prisma.conversation.findMany({
    where: { status: "OPEN" },
    orderBy: { lastMessageAt: "desc" },
    take: 100,
    select: {
      id: true,
      visitorId: true,
      customerId: true,
      lastMessageAt: true,
      lastMessageFrom: true,
      adminUnread: true,
      /* Threads carry a customer once someone gives their address in the
         widget or signs in, so the inbox can name them instead of showing a
         city. Still null for a browser that has not identified itself. */
      customer: { select: { email: true, fullName: true } },
      messages: {
        /* The newest message that still exists — a deleted one must not keep
           speaking for the thread in the list. */
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { body: true, sender: true, kind: true, mediaMimeType: true, mediaFileName: true },
      },
    },
  });

  const visitorIds = conversations.map((c) => c.visitorId);
  const visitors = await prisma.visitor.findMany({
    where: { id: { in: visitorIds } },
    select: { id: true, country: true, city: true, countryCode: true },
  });
  const geoById = new Map(visitors.map((v) => [v.id, v]));
  /* App installed, and whether a reply would ping them: two queries for the
     whole page, not two per row. */
  const reachById = await chatReachMany(
    conversations.map((c) => ({ key: c.id, customerId: c.customerId, visitorId: c.visitorId })),
  );

  const items = conversations.map((c) => {
    const geo = geoById.get(c.visitorId);
    return {
      id: c.id,
      email: c.customer?.email ?? null,
      name: c.customer?.fullName || null,
      /* Stable per device and readable — the same visitor is always the same
         codename, so an unidentified thread is still recognisable across
         visits rather than being another anonymous row. */
      codename: visitorLabel(c.visitorId),
      lastMessageAt: c.lastMessageAt,
      lastMessageFrom: c.lastMessageFrom,
      adminUnread: c.adminUnread,
      preview: c.messages[0] ? messagePreview(c.messages[0]) : "",
      location: geo
        ? [geo.city, geo.country].filter(Boolean).join(", ") || null
        : null,
      countryCode: geo?.countryCode ?? null,
      reach: reachById.get(c.id) ?? { app: null, instant: false },
    };
  });

  const totalUnread = items.reduce((sum, c) => sum + c.adminUnread, 0);

  return NextResponse.json({ conversations: items, totalUnread });
}
