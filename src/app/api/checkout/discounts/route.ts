import { NextResponse, type NextRequest } from "next/server";
import {
  appDeviceIdFrom,
  emailsKnownToDevice,
  oneTimeDiscountsFor,
} from "@/lib/discount-eligibility";
import { isValidEmail, normalizeEmail } from "@/lib/customer-auth";

export const dynamic = "force-dynamic";

/**
 * Checkout's preview of the one-time discounts for the email being typed.
 *
 * It answers only for an address this browser is already connected to — the
 * signed-in customer, the address this device gave the newsletter, or the one
 * its installed app is linked to (see emailsKnownToDevice). For any other
 * address the answer is `{ known: false }`, identical whether or not that
 * person subscribes or has the app, so the endpoint cannot be used to look a
 * stranger up. Their discounts are still applied when the order is placed and
 * shown on the confirmation; only the preview is withheld.
 *
 * A preview only. The orders route works the discounts out again for itself
 * and never reads anything this returns.
 */
export async function POST(req: NextRequest) {
  let raw: unknown;
  try {
    raw = ((await req.json()) as { email?: unknown }).email;
  } catch {
    return NextResponse.json({ known: false });
  }
  if (typeof raw !== "string" || raw.length > 254 || !isValidEmail(raw)) {
    return NextResponse.json({ known: false });
  }
  const email = normalizeEmail(raw);

  try {
    const known = await emailsKnownToDevice(req);
    if (!known.has(email)) return NextResponse.json({ known: false });

    const flags = await oneTimeDiscountsFor(email, appDeviceIdFrom(req));
    return NextResponse.json({
      known: true,
      subscriber: flags.subscriber,
      appInstall: flags.appInstall,
    });
  } catch (err) {
    console.error("[checkout/discounts] failed:", err);
    return NextResponse.json({ known: false });
  }
}
