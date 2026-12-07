import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

/**
 * Who installed the app.
 *
 * The installed app reports itself to /api/app-install on each launch, which
 * makes or refreshes one AppInstall row per device and leaves its id in this
 * cookie. The person behind the device is filled in from whatever identifies
 * them on it: a customer session, a checkout, or an email the device's
 * visitor gave the newsletter.
 */

export const APP_DEVICE_COOKIE = "bol_app";

/* Chrome caps a cookie's lifetime at 400 days; refreshed on every launch, so
   only a device unopened for that long loses its row. */
export const APP_DEVICE_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

const DEVICE_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isDeviceId(value: string | undefined): value is string {
  return !!value && DEVICE_ID_RE.test(value);
}

/**
 * A customer just became known on this device — they signed in, or ordered.
 * If the device is an installed app, it is theirs. Never throws: the sign-in
 * or order it rides along with matters far more than this.
 */
export async function linkAppInstallToCustomer(customerId: string): Promise<void> {
  try {
    const jar = await cookies();
    const id = jar.get(APP_DEVICE_COOKIE)?.value;
    if (!isDeviceId(id)) return;
    await prisma.appInstall.updateMany({ where: { id }, data: { customerId } });
  } catch (err) {
    console.error("[app-installs] could not link the customer:", err);
  }
}
