import { NextResponse } from "next/server";
import { getPushPromptSettings } from "@/lib/settings";
import { DEFAULT_PUSH_PROMPT_SETTINGS } from "@/lib/push-prompt-constants";

export const dynamic = "force-dynamic";

/* The same answer for every visitor, so Vercel's CDN serves it for ten minutes
   instead of starting a server function on every page load. An admin change
   shows within that time. */
const CDN_CACHE = { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=86400" };

// Public — the dashboard prompt fetches its timing here so the admin can
// retune it without a redeploy.
export async function GET() {
  try {
    return NextResponse.json(await getPushPromptSettings(), { headers: CDN_CACHE });
  } catch (err) {
    // A settings-table blip must not break the dashboard; fall back to the
    // built-in defaults rather than 500ing.
    console.error("[GET /api/push-prompt-settings] failed:", err);
    return NextResponse.json(DEFAULT_PUSH_PROMPT_SETTINGS);
  }
}
