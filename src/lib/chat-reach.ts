import { prisma } from "@/lib/prisma";

/**
 * Will a reply reach this person now, or only when they next open the site?
 *
 * Shown to the operator above a thread, so they know before sending whether
 * the message lands on a lock screen or waits. Two separate facts, because
 * they come apart: an app can be installed with notifications refused, and
 * notifications can be on in a desktop browser with no app at all.
 *
 * `instant` mirrors the send paths exactly — an operator reply calls
 * sendToCustomer(customerId), which fans out to every push subscription
 * stored under that customer. No customer on the thread, or no subscription
 * under them, and nothing is pushed.
 *
 * The app is known from an AppInstall row on their account or device. An
 * iPhone or iPad notification subscription proves it too: iOS only lets a
 * website send notifications from its Home Screen app, and an iPhone install
 * keeps its cookies apart from Safari's, so it can exist with no row linked.
 */
export interface ChatReach {
  /** The device the app was most recently opened on; null when none is known.
      lastOpenedAt is null when the app is known only from its notifications. */
  app: { platform: string; lastOpenedAt: string | null } | null;
  /** A reply pings one of their devices the moment it is sent. */
  instant: boolean;
}

export interface ReachSubject {
  /** Whatever the caller keys its results by: a conversation or order id. */
  key: string;
  customerId: string | null;
  /** The device cookie behind a storefront thread; empty for order threads. */
  visitorId?: string | null;
}

export async function chatReachMany(
  subjects: ReachSubject[],
): Promise<Map<string, ChatReach>> {
  const customerIds = [...new Set(subjects.map((s) => s.customerId).filter((v): v is string => Boolean(v)))];
  const visitorIds = [...new Set(subjects.map((s) => s.visitorId).filter((v): v is string => Boolean(v)))];

  const [installs, pushRows] = await Promise.all([
    customerIds.length || visitorIds.length
      ? prisma.appInstall.findMany({
          where: {
            OR: [
              ...(customerIds.length ? [{ customerId: { in: customerIds } }] : []),
              ...(visitorIds.length ? [{ visitorId: { in: visitorIds } }] : []),
            ],
          },
          orderBy: { lastOpenedAt: "desc" },
          select: { platform: true, lastOpenedAt: true, customerId: true, visitorId: true },
        })
      : [],
    customerIds.length
      ? prisma.pushSubscription.findMany({
          where: { customerId: { in: customerIds } },
          select: { customerId: true, userAgent: true },
        })
      : [],
  ]);

  const pushed = new Set(pushRows.map((r) => r.customerId));
  // customerId → "iPhone" | "iPad", for subscriptions only an installed app can make.
  const iosApp = new Map<string, string>();
  for (const r of pushRows) {
    const platform = /iPhone/.test(r.userAgent ?? "") ? "iPhone" : /iPad/.test(r.userAgent ?? "") ? "iPad" : null;
    if (r.customerId && platform && !iosApp.has(r.customerId)) iosApp.set(r.customerId, platform);
  }

  const out = new Map<string, ChatReach>();
  for (const s of subjects) {
    // Newest first, so the first match is the device they last opened it on.
    const install = installs.find(
      (i) =>
        (s.customerId && i.customerId === s.customerId) ||
        (s.visitorId && i.visitorId === s.visitorId),
    );
    const iosPlatform = s.customerId ? iosApp.get(s.customerId) : undefined;
    out.set(s.key, {
      app: install
        ? { platform: install.platform, lastOpenedAt: install.lastOpenedAt.toISOString() }
        : iosPlatform
          ? { platform: iosPlatform, lastOpenedAt: null }
          : null,
      instant: Boolean(s.customerId && pushed.has(s.customerId)),
    });
  }
  return out;
}

export async function chatReach(subject: Omit<ReachSubject, "key">): Promise<ChatReach> {
  const map = await chatReachMany([{ key: "one", ...subject }]);
  return map.get("one")!;
}
