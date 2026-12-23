import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE,
  expectedTokenForCurrentPassword,
} from "@/lib/admin-auth";
import { blockGateDiagnostic, blockedResponse, isAdminRequest, isRequestBlocked } from "@/lib/block-gate";

/**
 * Two jobs, split by path:
 *   /admin, /api/admin   the admin password gate
 *   everything else      shut out anyone the operator blocked
 *
 * This was middleware.ts. It is proxy.ts because Next 16 runs a proxy on
 * Node, and the block list lives in the database.
 */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isAdminPath(pathname)) return adminGate(req);
  // An in-app navigation or prefetch comes from a page that already passed
  // the gate on its full load, so it is let through without a lookup.
  if (req.headers.has("rsc") || req.headers.has("next-router-prefetch")) {
    return NextResponse.next();
  }
  return storefrontGate(req);
}

function isAdminPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/api/admin" ||
    pathname.startsWith("/api/admin/")
  );
}

async function adminGate(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith("/api/admin");

  // Login page is the only /admin route that's publicly accessible.
  if (pathname === "/admin/login") return NextResponse.next();

  const expected = await expectedTokenForCurrentPassword();
  if (!expected) {
    if (isApi) {
      return NextResponse.json(
        { error: "Admin password not configured on the server." },
        { status: 503 }
      );
    }
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.searchParams.set("error", "unconfigured");
    return NextResponse.redirect(url);
  }

  const token = req.cookies.get(ADMIN_COOKIE)?.value;
  if (token !== expected) {
    if (isApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    if (pathname !== "/admin") url.searchParams.set("from", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

/* Unsubscribing must keep working for everyone: it is the law for marketing
   email, and a blocked person asking to hear less from us is no threat. */
const ALWAYS_OPEN = ["/unsubscribe", "/api/unsubscribe"];

async function storefrontGate(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (ALWAYS_OPEN.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }
  if (!(await isRequestBlocked(req))) {
    // TEMP diagnostic (remove after checking blocking on Vercel).
    const res = NextResponse.next();
    res.headers.set("x-block-gate", blockGateDiagnostic());
    return res;
  }
  // Checked only after a match, so the hash is not computed for every page.
  if (await isAdminRequest(req)) return NextResponse.next();
  return blockedResponse(req);
}

export const config = {
  matcher: [
    /* The admin gate runs on every admin request, client navigations
       included: an RSC fetch of an admin page is admin data too. */
    "/admin/:path*",
    "/api/admin/:path*",
    /* The block gate runs on full page loads only. Each run is a billed
       function invocation, and running it on every API call, prefetch and
       in-app navigation (the old matcher) was a large share of the Hobby
       plan's CPU allowance. A blocked visitor is still stopped at the first
       page they load; anything they could send from an open tab (chat,
       sign-in, checkout, newsletter) checks the block list itself, through
       refuseIfBlocked / refuseIfBlockedNow in src/lib/blocking.ts.
       `missing` means every listed header must be absent: in-app navigations
       carry `rsc`, prefetches carry both. It has to be here: Next.js strips
       these headers before proxy() runs, so proxy() cannot see them. */
    {
      source:
        "/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|map|txt|xml|webmanifest|woff2?|ttf|mp3|mp4|webm|pdf)$).*)",
      missing: [
        { type: "header", key: "rsc" },
        { type: "header", key: "next-router-prefetch" },
      ],
    },
  ],
};
