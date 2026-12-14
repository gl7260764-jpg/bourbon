import { NextResponse, type NextRequest } from "next/server";
import { createSession, findOrCreateCustomer } from "@/lib/customer-auth";
import { verifyLoginLink } from "@/lib/login-link";
import { refuseIfBlocked } from "@/lib/blocking";

export const dynamic = "force-dynamic";

/**
 * Land here from the button in an email and end up signed in on the dashboard.
 *
 * A GET that creates a session is normally a bad idea, but this is the
 * password-reset pattern: the secret arrived in the mailbox, and a mail client
 * can only follow a link, not post a form. The token is single-use and
 * consumed atomically in verifyLoginLink, so a scanner that prefetches the URL
 * burns it rather than leaving it live — the buyer then gets the "already
 * used" message and can request another, which is the safe failure.
 *
 * Every outcome redirects rather than rendering, so the token never survives
 * in the address bar or in the referrer of anything the dashboard loads.
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? "";
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/account/login?link=${reason}`, req.url));

  const result = await verifyLoginLink(token);
  if (!result.ok) return fail(result.reason);

  // A link mailed before the block must not sign them back in.
  const blocked = await refuseIfBlocked(req, result.email);
  if (blocked) return blocked;

  try {
    const customer = await findOrCreateCustomer(result.email, {});
    await createSession(customer.id);
  } catch (err) {
    console.error("[account/login/link] could not start session:", err);
    return fail("error");
  }

  /* Only one named destination is honoured, never a path from the URL, so the
     link cannot be turned into a redirect to somewhere else. */
  const opensChat = req.nextUrl.searchParams.get("open") === "chat";
  return NextResponse.redirect(
    new URL(opensChat ? "/account?chat=1" : "/account", req.url),
  );
}
