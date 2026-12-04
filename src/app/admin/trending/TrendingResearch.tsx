"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ResearchRun, TrendingBottle } from "@/lib/market-research-constants";

function when(iso: string) {
  return new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

function domain(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export default function TrendingResearch({ initialRuns, ready }: { initialRuns: ResearchRun[]; ready: boolean }) {
  const [runs, setRuns] = useState(initialRuns);
  const [pending, setPending] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);

  /* A web search takes long enough that a static "Searching…" reads as stuck. */
  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [pending]);

  async function research() {
    setElapsed(0);
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/trending", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { run?: ResearchRun; error?: string };
      if (!res.ok || !data.run) {
        setError(data.error ?? `The research didn't finish (${res.status}). Try again.`);
      } else {
        setRuns((prev) => [data.run as ResearchRun, ...prev.filter((r) => r.id !== data.run?.id)]);
      }
    } catch {
      setError("Network error. Try again.");
    } finally {
      setPending(false);
    }
  }

  const [latest, ...older] = runs;

  return (
    <>
      <div className="mb-6 flex items-center gap-4 flex-wrap">
        <button
          type="button"
          onClick={research}
          disabled={pending || !ready}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-bourbon-deep text-bourbon-cream text-xs tracking-widest uppercase font-semibold hover:bg-bourbon-gold hover:text-bourbon-deep transition-colors disabled:opacity-60 cursor-pointer disabled:cursor-default"
        >
          <svg className={`w-4 h-4 ${pending ? "animate-spin" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            {pending ? (
              <path strokeLinecap="round" strokeWidth={1.8} d="M12 3a9 9 0 109 9" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z" />
            )}
          </svg>
          {pending ? `Searching the web… ${elapsed}s` : "Find trending bottles"}
        </button>
        <p className="text-xs text-bourbon-stone" aria-live="polite">
          {pending
            ? "Usually 20–60 seconds. Keep this tab open."
            : latest
              ? `Last run ${when(latest.at)}`
              : "Each run searches the web and costs a few cents of OpenAI credit."}
        </p>
      </div>

      {error && (
        <p className="mb-6 border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
          {error}
        </p>
      )}

      {!latest ? (
        <section className="bg-white border border-bourbon-deep/10 px-5 py-14 text-center">
          <p className="font-[family-name:var(--font-playfair)] text-xl text-bourbon-deep">No research yet</p>
          <p className="text-bourbon-stone text-sm mt-2">
            Press the button and you&apos;ll get up to four bottles people want right now that you don&apos;t carry.
          </p>
        </section>
      ) : (
        <RunView run={latest} />
      )}

      {older.length > 0 && (
        <section className="mt-10">
          <h2 className="text-[10px] tracking-widest uppercase text-bourbon-stone font-semibold mb-3">Earlier research</h2>
          <div className="space-y-2">
            {older.map((run) => (
              <details key={run.id} className="group bg-white border border-bourbon-deep/10">
                <summary className="cursor-pointer list-none px-5 py-3 flex items-center justify-between gap-3 text-sm hover:bg-bourbon-deep/[0.02]">
                  <span className="text-bourbon-deep font-medium">{when(run.at)}</span>
                  <span className="text-bourbon-stone text-xs truncate">
                    {run.bottles.map((b) => b.name).join(" · ") || "Nothing new found"}
                  </span>
                </summary>
                <div className="px-5 pb-5 pt-2 border-t border-bourbon-deep/5">
                  <RunView run={run} />
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function RunView({ run }: { run: ResearchRun }) {
  return (
    <div>
      {run.bottles.length === 0 ? (
        <p className="bg-white border border-bourbon-deep/10 px-5 py-6 text-sm text-bourbon-stone">
          Everything the search turned up is already in your catalogue. Try again later.
        </p>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {run.bottles.map((b) => (
            <BottleCard key={b.name} bottle={b} />
          ))}
        </ul>
      )}
      {run.dropped.length > 0 && (
        <p className="mt-3 text-xs text-bourbon-stone">
          Left out because you already sell them: {run.dropped.join("; ")}.
        </p>
      )}
    </div>
  );
}

function BottleCard({ bottle: b }: { bottle: TrendingBottle }) {
  return (
    <li className="bg-white border border-bourbon-deep/10 p-5 flex flex-col">
      {b.demandSignal && (
        <p className="self-start mb-3 px-2.5 py-1 border border-amber-200 bg-amber-50 text-amber-900 rounded-full text-[11px] font-semibold">
          {b.demandSignal}
        </p>
      )}
      <h3 className="font-[family-name:var(--font-playfair)] text-xl font-bold text-bourbon-deep leading-snug">{b.name}</h3>
      <p className="text-xs text-bourbon-stone mt-1">{[b.distillery, b.category].filter(Boolean).join(" · ")}</p>

      <p className="text-sm text-bourbon-deep/90 mt-3 leading-relaxed">{b.why}</p>

      {b.priceRange && (
        <p className="text-sm mt-3">
          <span className="text-[10px] tracking-widest uppercase text-bourbon-stone font-semibold mr-2">Price</span>
          <span className="text-bourbon-deep">{b.priceRange}</span>
        </p>
      )}

      <div className="mt-auto pt-4">
        <div className="pt-3 border-t border-bourbon-deep/5">
        {b.sources.length > 0 ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {b.sources.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={s.title || s.url}
                  className="text-xs text-amber-800 underline underline-offset-2 hover:text-bourbon-gold"
                >
                  {domain(s.url)} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-amber-800">No source the search could confirm. Treat it as a rumour until you check it.</p>
        )}
        <Link
          href="/admin/products/new"
          className="inline-block mt-3 text-[11px] tracking-widest uppercase font-semibold text-bourbon-deep hover:text-bourbon-gold"
        >
          Add to catalogue →
        </Link>
        </div>
      </div>
    </li>
  );
}
