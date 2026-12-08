import type { NextRequest } from "next/server";
import type { SubscriberStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ORDER_SUBSCRIBER_SOURCE } from "@/lib/mailing-list";
import { APP_DEVICE_COOKIE, isDeviceId } from "@/lib/app-installs";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { VISITOR_COOKIE } from "@/lib/visitor";
import { oneTimeFlags, type DiscountFlags } from "@/lib/order-pricing";

/**
 * Who has earned the two one-time discounts, and whether they have spent them.
 *
 * Server only. The browser never says whether someone qualifies; it only asks,
 * and the orders route asks again for itself when the order is placed.
 *
 * - Email subscriber: the address is on the mailing list (Subscriber) with
 *   status SUBSCRIBED — an unsubscribe sets UNSUBSCRIBED — and it got there by
 *   signing up through a newsletter form. Buyers are also put on the list by
 *   checkout itself (source "order", see addBuyerToMailingList); that is a side
 *   effect of buying, not signing up, so it does not earn the discount. If such
 *   a buyer later signs up through a form, the newsletter route re-labels the
 *   row with that form's source and it starts to count.
 *
 * - App install: an AppInstall row belongs to them, through a Customer with
 *   this email or a Visitor that gave this email, or it is the very device the
 *   request came from (ordering from the installed app proves it is installed
 *   there, even before the device knows whose it is).
 *
 * - Spent: some order already carries this email in subscriberDiscountEmail /
 *   appInstallDiscountEmail. Those columns are unique, which is what stops two
 *   quick orders both redeeming; this read is only the fast path.
 */

const NONE: DiscountFlags = { subscriber: false, appInstall: false };

/** On the list by choice, not merely because they bought something. */
export function earnsSubscriberDiscount(
  row: { status: SubscriberStatus; source: string | null } | null,
): boolean {
  return (
    row !== null &&
    row.status === "SUBSCRIBED" &&
    row.source !== ORDER_SUBSCRIBER_SOURCE
  );
}

/**
 * The one-time discounts this email can still use. Never throws: a lookup that
 * cannot run costs the customer a discount, which an operator can make good;
 * a checkout that breaks costs the order.
 */
export async function oneTimeDiscountsFor(
  rawEmail: string,
  appDeviceId: string | null = null,
): Promise<DiscountFlags> {
  const email = rawEmail.trim().toLowerCase();
  if (!email.includes("@")) return NONE;
  const device = isDeviceId(appDeviceId ?? undefined) ? appDeviceId : null;

  try {
    const [subscriber, install, usedSubscriber, usedApp] = await Promise.all([
      prisma.subscriber.findUnique({
        where: { email },
        select: { status: true, source: true },
      }),
      prisma.appInstall.findFirst({
        where: {
          OR: [
            { customer: { email } },
            { visitor: { email } },
            ...(device ? [{ id: device }] : []),
          ],
        },
        select: { id: true },
      }),
      prisma.order.findUnique({
        where: { subscriberDiscountEmail: email },
        select: { id: true },
      }),
      prisma.order.findUnique({
        where: { appInstallDiscountEmail: email },
        select: { id: true },
      }),
    ]);

    return oneTimeFlags(
      { subscriber: earnsSubscriberDiscount(subscriber), appInstall: install !== null },
      { subscriber: usedSubscriber !== null, appInstall: usedApp !== null },
    );
  } catch (err) {
    console.error("[discounts] eligibility lookup failed:", err);
    return NONE;
  }
}

/** The installed-app device id this request carries, if any. */
export function appDeviceIdFrom(req: NextRequest): string | null {
  const id = req.cookies.get(APP_DEVICE_COOKIE)?.value;
  return isDeviceId(id) ? id : null;
}

/**
 * Email addresses this browser has already proven it is connected to:
 *  - the signed-in customer's;
 *  - the one this device's visitor gave the newsletter form;
 *  - the customer or visitor this device's installed app is linked to.
 *
 * Every one of these comes from an httpOnly cookie the server set, so a page
 * cannot claim an address it never gave. Checkout only reveals discount
 * eligibility for an address in this set — anything else would let someone
 * type a stranger's email and learn whether they subscribe or use the app.
 */
export async function emailsKnownToDevice(req: NextRequest): Promise<Set<string>> {
  const known = new Set<string>();
  const visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
  const deviceId = appDeviceIdFrom(req);

  const [customer, visitor, install] = await Promise.all([
    getCurrentCustomer().catch(() => null),
    visitorId
      ? prisma.visitor.findUnique({ where: { id: visitorId }, select: { email: true } })
      : null,
    deviceId
      ? prisma.appInstall.findUnique({
          where: { id: deviceId },
          select: {
            customer: { select: { email: true } },
            visitor: { select: { email: true } },
          },
        })
      : null,
  ]);

  for (const email of [
    customer?.email,
    visitor?.email,
    install?.customer?.email,
    install?.visitor?.email,
  ]) {
    if (email) known.add(email.trim().toLowerCase());
  }
  return known;
}
