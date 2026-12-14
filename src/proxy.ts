import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_COOKIE,
  expectedTokenForCurrentPassword,
} from "@/lib/admin-auth";
import { blockedResponse, isAdminRequest, isRequestBlocked } from "@/lib/block-gate";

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
  if (!(await isRequestBlocked(req))) return NextResponse.next();
  // Checked only after a match, so the hash is not computed for every page.
  if (await isAdminRequest(req)) return NextResponse.next();
  return blockedResponse(req);
}

export const config = {
  /* Every route except build assets and plain files: a blocked visitor is
     stopped at the page and the API, which is all that matters, and images
     and scripts need not pay for a check. */
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|map|txt|xml|webmanifest|woff2?|ttf|mp3|mp4|webm|pdf)$).*)",
  ],
};
