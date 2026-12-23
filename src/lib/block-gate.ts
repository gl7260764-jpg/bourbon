import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { extractIp } from "@/lib/geo";
import { VISITOR_COOKIE } from "@/lib/visitor";
import { ADMIN_COOKIE, expectedTokenForCurrentPassword } from "@/lib/admin-auth";

/**
 * The read side of blocking: is this request from someone the operator
 * blocked? Runs in src/proxy.ts on every storefront request, so it must be
 * cheap and must never take the store down.
 *
 *   - The whole list is held in memory and re-read at most every
 *     REFRESH_MS. A block made in the admin reaches every page within that.
 *   - If the database cannot be read, the last list read is kept (empty on a
 *     cold start) and the request goes through. A missed block costs one
 *     page; a gate that fails closed costs every customer the whole site.
 *
 * Kept apart from lib/blocking.ts, which does the admin's writes, so the
 * proxy bundle carries only this.
 */

/* Half an hour, not seconds. This runs for every bot and crawler as well as
   every person, and each re-read wakes the database: at 15s it was read
   about every 7 seconds around the clock, so Neon never got the 5 quiet
   minutes it needs to suspend, and the free plan's compute hours ran down
   on an idle shop. What a blocked person could do in that half hour is
   closed at once elsewhere: orders, sign-in, newsletter and new chats check
   the email (refuseIfBlocked), and sending in an open chat checks the table
   live (refuseIfBlockedNow). Only browsing waits for the gate. */
const REFRESH_MS = 30 * 60_000;

/** Must match CUSTOMER_COOKIE in lib/customer-auth, which imports next/headers. */
const CUSTOMER_COOKIE = "bol_customer";

interface BlockSet {
  visitorIds: Set<string>;
  ips: Set<string>;
  /** Live sign-in sessions of blocked emails, so a signed-in device on a
      cookie and IP we never saw is still shut out. */
  sessionTokens: Set<string>;
}

const EMPTY: BlockSet = { visitorIds: new Set(), ips: new Set(), sessionTokens: new Set() };

let current: BlockSet = EMPTY;
let loadedAt = 0;
let inflight: Promise<void> | null = null;
// TEMP diagnostic (remove after checking blocking on Vercel).
let lastError: string | null = null;
export function blockGateDiagnostic(): string {
  return lastError ? `error:${lastError}` : `ok:${current.visitorIds.size}/${current.ips.size}/${loadedAt ? "loaded" : "never"}`;
}

async function load(): Promise<void> {
  try {
    const blocks = await prisma.block.findMany({
      select: { emails: true, visitorIds: true, ips: true },
    });
    const emails = blocks.flatMap((b) => b.emails);
    const sessions = emails.length
      ? await prisma.customerSession.findMany({
          where: { customer: { email: { in: emails } }, expiresAt: { gt: new Date() } },
          select: { token: true },
        })
      : [];
    lastError = null;
    current = {
      visitorIds: new Set(blocks.flatMap((b) => b.visitorIds)),
      ips: new Set(blocks.flatMap((b) => b.ips)),
      sessionTokens: new Set(sessions.map((s) => s.token)),
    };
  } catch (err) {
    // Fail open, and keep whatever was last read.
    console.error("[block-gate] could not read the block list:", err);
    const e = err as { name?: string; code?: string; errorCode?: string; message?: string };
    lastError = `${e?.name ?? "Error"}:${e?.code ?? e?.errorCode ?? ""}:${String(e?.message ?? "").replace(/[^\w .:-]/g, "").slice(0, 120)}`;
  } finally {
    // Stamped even on failure, so a database outage is retried every
    // REFRESH_MS rather than on every request.
    loadedAt = Date.now();
  }
}

async function blockSet(): Promise<BlockSet> {
  if (Date.now() - loadedAt > REFRESH_MS) {
    inflight ??= load().finally(() => {
      inflight = null;
    });
    await inflight;
  }
  return current;
}

export async function isRequestBlocked(req: NextRequest): Promise<boolean> {
  const set = await blockSet();
  if (set.visitorIds.size === 0 && set.ips.size === 0 && set.sessionTokens.size === 0) {
    return false;
  }
  const visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
  if (visitorId && set.visitorIds.has(visitorId)) return true;
  const session = req.cookies.get(CUSTOMER_COOKIE)?.value;
  if (session && set.sessionTokens.has(session)) return true;
  const ip = extractIp(req.headers);
  return Boolean(ip && set.ips.has(ip));
}

/**
 * The operator is never shut out of their own store. Blocking an IP they
 * happen to share (the shop's wifi) would otherwise lock out the browser they
 * run the admin from.
 */
export async function isAdminRequest(req: NextRequest): Promise<boolean> {
  const expected = await expectedTokenForCurrentPassword();
  return Boolean(expected && req.cookies.get(ADMIN_COOKIE)?.value === expected);
}

/**
 * What a blocked visitor gets instead of the store. JSON for the API, so the
 * storefront's forms show a message rather than failing to parse; a bare page
 * for everything else. The page names no reason and nothing about how they
 * were recognised, but it does give a way to write in: an IP block can catch
 * someone else on the same network.
 */
export function blockedResponse(req: NextRequest): NextResponse {
  if (req.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: "This site is not available to you.", blocked: true },
      { status: 403 },
    );
  }
  return new NextResponse(BLOCKED_PAGE, {
    status: 403,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

const BLOCKED_PAGE = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Not available</title>
<style>
  html,body{height:100%;margin:0}
  body{display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;
    background:#f7f1e6;color:#2b1a10;font-family:Georgia,"Times New Roman",serif}
  main{max-width:420px;text-align:center}
  h1{font-size:28px;margin:0 0 12px}
  p{font-family:system-ui,-apple-system,"Segoe UI",sans-serif;font-size:15px;line-height:1.6;color:#6b5a4c;margin:0}
  a{color:#9a6a1f}
</style>
</head>
<body>
<main>
  <h1>This site is not available</h1>
  <p>Access from your device or network has been restricted.
  If you think this is a mistake, write to
  <a href="mailto:support@bourbonoaklover.com">support@bourbonoaklover.com</a>.</p>
</main>
</body>
</html>`;
