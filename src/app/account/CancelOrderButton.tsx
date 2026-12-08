"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Two taps to cancel: the first asks, the second does it. No browser confirm
 * dialog, so it reads the same as the rest of the dashboard.
 */
export default function CancelOrderButton({
  orderNumber,
  hasDiscount,
}: {
  orderNumber: string;
  /** The order used a one-time discount, which cancelling gives back. */
  hasDiscount: boolean;
}) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/account/orders/${encodeURIComponent(orderNumber)}/cancel`,
        { method: "POST" },
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "We couldn't cancel this order. Please try again.");
        setBusy(false);
        return;
      }
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className="text-bourbon-stone text-xs font-semibold tracking-wider uppercase hover:text-red-700 transition-colors cursor-pointer"
      >
        Cancel order
      </button>
    );
  }

  return (
    <div className="border border-red-200 bg-red-50/60 p-4">
      <p className="text-bourbon-deep text-sm font-semibold mb-1">
        Cancel {orderNumber}?
      </p>
      <p className="text-bourbon-stone text-sm mb-3.5">
        {hasDiscount
          ? "Nothing has been paid, so nothing is charged. Your one-time discount comes back for your next order."
          : "Nothing has been paid, so nothing is charged."}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={cancel}
          disabled={busy}
          className="px-4 py-2 bg-red-700 text-white text-[11px] font-semibold tracking-widest uppercase hover:bg-red-800 disabled:opacity-60 transition-colors cursor-pointer"
        >
          {busy ? "Cancelling…" : "Yes, cancel it"}
        </button>
        <button
          type="button"
          onClick={() => {
            setAsking(false);
            setError(null);
          }}
          disabled={busy}
          className="px-4 py-2 border border-bourbon-deep/20 text-bourbon-deep text-[11px] font-semibold tracking-widest uppercase hover:border-bourbon-deep/40 transition-colors cursor-pointer"
        >
          Keep my order
        </button>
      </div>
      {error && (
        <p role="alert" className="text-red-700 text-sm mt-3">
          {error}
        </p>
      )}
    </div>
  );
}
