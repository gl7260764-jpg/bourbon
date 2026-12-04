import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { generateAiCampaign } from "@/lib/campaign-ai";
import { OpenAIError } from "@/lib/openai";

export const dynamic = "force-dynamic";
/* One OpenAI call that writes about 300 words; usually 10–30s. The call
   itself gives up at 80s so the operator gets a readable error, not a
   platform timeout. */
export const maxDuration = 90;

/* Authorisation is the middleware's job: src/middleware.ts guards
   /api/admin/:path* the same way it guards /admin/:path*. */

/** Write a campaign draft from this period's best sellers. Sends nothing. */
export async function POST() {
  try {
    const { id } = await generateAiCampaign();
    revalidatePath("/admin/campaigns");
    return NextResponse.json({ id }, { status: 201 });
  } catch (err) {
    if (err instanceof OpenAIError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[campaigns] generate failed:", err);
    return NextResponse.json({ error: "Couldn't generate a campaign. Try again." }, { status: 500 });
  }
}
