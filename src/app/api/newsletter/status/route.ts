import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { emailsKnownToDevice } from "@/lib/discount-eligibility";

export const dynamic = "force-dynamic";

/**
 * Is the person on this device already on the mailing list? Asked by the
 * signup popup before it schedules itself, so a buyer checkout already added —
 * or a subscriber on a new device — is not asked to subscribe again.
 *
 * Only addresses the device has proven through its own httpOnly cookies are
 * checked (see emailsKnownToDevice), and the answer is a bare yes or no about
 * those, so nobody can probe whether some other address subscribes. Someone
 * who unsubscribed is not "on the list" here, so the popup behaves for them
 * exactly as it did before.
 */
export async function GET(req: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const emails = [...(await emailsKnownToDevice(req))];
    if (emails.length === 0) return NextResponse.json({ subscribed: false }, { headers });
    const row = await prisma.subscriber.findFirst({
      where: { email: { in: emails }, status: "SUBSCRIBED" },
      select: { id: true },
    });
    return NextResponse.json({ subscribed: row !== null }, { headers });
  } catch (err) {
    console.error("[GET /api/newsletter/status] failed:", err);
    return NextResponse.json({ subscribed: false }, { headers });
  }
}
