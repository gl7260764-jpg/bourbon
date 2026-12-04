"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Asks OpenAI for a draft built on this period's best sellers, then opens it
 * in the composer. Nothing is sent from here.
 */
export default function GenerateCampaignButton({ ready }: { ready: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/campaigns/generate", { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        setError(data.error ?? `Couldn't generate a campaign (${res.status}). Try again.`);
        setPending(false);
        return;
      }
      router.push(`/admin/campaigns/${data.id}`);
    } catch {
      setError("Network error. Try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={generate}
        disabled={pending || !ready}
        title={ready ? "Writes a draft around your best sellers, skipping bottles from your last 3 campaigns" : "Add OPENAI_API_KEY to the server's environment to turn this on"}
        className="inline-flex items-center gap-2 px-5 py-2.5 border border-bourbon-deep/20 text-bourbon-deep text-xs tracking-widest uppercase font-semibold hover:border-bourbon-gold hover:text-bourbon-gold transition-colors disabled:opacity-60 disabled:hover:border-bourbon-deep/20 disabled:hover:text-bourbon-deep cursor-pointer disabled:cursor-default"
      >
        <svg className={`w-4 h-4 ${pending ? "animate-pulse" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
        {pending ? "Writing… about 20s" : "Generate campaign"}
      </button>
      {error && (
        <p className="text-xs text-rose-700 max-w-xs text-right" role="alert">
          {error}
        </p>
      )}
      {!ready && <p className="text-[11px] text-bourbon-stone">Needs OPENAI_API_KEY</p>}
    </div>
  );
}
