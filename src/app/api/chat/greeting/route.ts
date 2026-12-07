import { NextResponse } from "next/server";
import { getSetting } from "@/lib/settings";
import { CHAT_GREETING_KEY, DEFAULT_CHAT_GREETING } from "@/lib/chat-constants";

export const dynamic = "force-dynamic";

/* The same answer for every visitor, so Vercel's CDN serves it for ten minutes
   instead of starting a server function on every page load. An admin change
   shows within that time. */
const CDN_CACHE = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" };

// Public — the storefront chat widget fetches the current greeting here.
export async function GET() {
  const greeting = await getSetting(CHAT_GREETING_KEY, DEFAULT_CHAT_GREETING);
  return NextResponse.json({ greeting }, { headers: CDN_CACHE });
}
