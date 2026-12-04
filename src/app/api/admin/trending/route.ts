import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { runMarketResearch } from "@/lib/market-research";
import { OpenAIError } from "@/lib/openai";

export const dynamic = "force-dynamic";
/* Web search opens several pages before answering: 15–60s is normal. The
   OpenAI call gives up at 110s so the operator gets a readable error first. */
export const maxDuration = 120;

/* Authorisation is the middleware's job: src/middleware.ts guards
   /api/admin/:path* the same way it guards /admin/:path*. */

/** Run one round of research: bottles in demand now that the shop doesn't sell. */
export async function POST() {
  try {
    const run = await runMarketResearch();
    revalidatePath("/admin/trending");
    return NextResponse.json({ run });
  } catch (err) {
    if (err instanceof OpenAIError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[trending] research failed:", err);
    return NextResponse.json({ error: "The research didn't finish. Try again." }, { status: 500 });
  }
}
