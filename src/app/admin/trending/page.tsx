import { loadResearchHistory } from "@/lib/market-research";
import { openaiConfig } from "@/lib/openai";
import TrendingResearch from "./TrendingResearch";

export const metadata = { title: "Trending bottles | Admin" };
export const dynamic = "force-dynamic";

export default async function TrendingPage() {
  const runs = await loadResearchHistory();
  const { ready } = openaiConfig();

  return (
    <>
      <div className="mb-8">
        <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-2">Sourcing</p>
        <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep">
          Trending bottles
        </h1>
        <p className="text-bourbon-stone text-sm mt-2 max-w-2xl">
          Bottles whiskey buyers are hunting for right now that you don&apos;t sell yet. Found by searching the web,
          so check each source before you buy. Anything already in your catalogue is filtered out.
        </p>
      </div>

      {!ready && (
        <div className="mb-6 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <strong className="font-semibold">OpenAI isn&apos;t connected.</strong> Add{" "}
          <code className="text-xs">OPENAI_API_KEY</code> to the server&apos;s environment to run research.
        </div>
      )}

      <TrendingResearch initialRuns={runs} ready={ready} />
    </>
  );
}
