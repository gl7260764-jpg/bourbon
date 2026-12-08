import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { geoFromRequest } from "@/lib/geo";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { VISITOR_COOKIE, isLikelyBot } from "@/lib/visitor";
import { isAppDevice } from "@/lib/pwa";
import {
  APP_DEVICE_COOKIE,
  APP_DEVICE_COOKIE_MAX_AGE,
  isDeviceId,
} from "@/lib/app-installs";

export const dynamic = "force-dynamic";

/**
 * The store just launched as the installed app on this device. Sent once per
 * launch by AppInstallReporter.
 *
 * Nothing here can be proven — any browser can post this. It puts a row on the
 * admin's App installs list, and that row now earns its owner the one-time
 * app install discount at checkout (see discount-eligibility.ts). A forged
 * post can therefore win someone that discount once per email address — the
 * same exposure as any first-order offer, and accepted as the price of
 * rewarding installs at all, since no platform lets a web page prove it.
 *
 * It never sets the visitor cookie. Analytics mints that on the same first
 * page, and two routes minting it at once would split one device into two
 * visitors; a launch that beats it simply links the visitor on the next one.
 */
export async function POST(req: NextRequest) {
  if (isLikelyBot(req.headers.get("user-agent") ?? "")) {
    return NextResponse.json({ ok: true, ignored: "bot" });
  }

  let platform: string | null = null;
  try {
    const body = (await req.json()) as { platform?: unknown };
    if (isAppDevice(body.platform)) platform = body.platform;
  } catch {
    /* falls through to the 400 */
  }
  if (!platform) {
    return NextResponse.json({ error: "Unknown device." }, { status: 400 });
  }

  const cookieId = req.cookies.get(APP_DEVICE_COOKIE)?.value;
  const visitorCookie = req.cookies.get(VISITOR_COOKIE)?.value;

  try {
    const [customer, visitor] = await Promise.all([
      getCurrentCustomer(),
      visitorCookie
        ? prisma.visitor.findUnique({ where: { id: visitorCookie }, select: { id: true } })
        : null,
    ]);
    /* Only ever adds who it is. Signing out does not make the device anyone
       else's, so a launch while signed out leaves the customer as it was. */
    const link = {
      ...(customer ? { customerId: customer.id } : {}),
      ...(visitor ? { visitorId: visitor.id } : {}),
    };

    const id = isDeviceId(cookieId) ? cookieId : crypto.randomUUID();
    const { count } = await prisma.appInstall.updateMany({
      where: { id },
      data: { lastOpenedAt: new Date(), ...link },
    });
    if (count === 0) {
      const geo = await geoFromRequest(req.headers);
      await prisma.appInstall.create({
        data: {
          id,
          platform,
          city: geo.city,
          region: geo.region,
          countryCode: geo.countryCode,
          ...link,
        },
      });
    }

    const res = NextResponse.json({ ok: true });
    res.cookies.set(APP_DEVICE_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: APP_DEVICE_COOKIE_MAX_AGE,
    });
    return res;
  } catch (err) {
    console.error("[app-install] failed:", err);
    // Not ok, so the app reports again on its next launch.
    return NextResponse.json({ error: "Not recorded." }, { status: 500 });
  }
}
