"use client";

import { useEffect, useState } from "react";
import { PAYMENT_COUNTDOWN_MS } from "@/lib/countdown-constants";

/**
 * The bar right above a buyer's composer in the minutes after checkout: a big
 * clock running down to their payment details, and why there is a wait at
 * all. Deliberately loud — bright gold against the cream chat, sitting where
 * their eyes already are — because it is the one thing a new buyer should see.
 * At zero it does not vanish or go red: it says the details are on the way,
 * which is true, and it goes when a person answers (see order-countdown).
 */
export default function PaymentCountdown({ endsAt }: { endsAt: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const left = Math.max(0, endsAt - now);
  const done = left === 0;
  const secs = Math.ceil(left / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  // The bar fills as the wait runs out, so it reads as progress, not loss.
  const filled = done ? 100 : Math.max(0, Math.min(100, (1 - left / PAYMENT_COUNTDOWN_MS) * 100));

  return (
    <div className="relative z-10 shrink-0 border-t-2 border-bourbon-amber bg-bourbon-gold px-4 pb-3 pt-2.5 text-bourbon-deep shadow-[0_-8px_20px_rgba(12,10,9,0.18)]">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em]">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-bourbon-deep opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-bourbon-deep" />
            </span>
            {done ? "On the way" : "Payment details in"}
          </p>
          {done ? (
            <p className="mt-0.5 font-serif text-2xl font-bold leading-tight" role="status">
              Any moment now
            </p>
          ) : (
            <p className="mt-1 text-[12px] font-medium leading-snug text-bourbon-deep/80">
              Stay here — they arrive in this chat.
            </p>
          )}
        </div>

        {!done && (
          <div
            className="flex shrink-0 items-start gap-1"
            role="timer"
            aria-label={`${mm} minutes ${ss} seconds`}
          >
            <TimeBox value={mm} unit="min" />
            <span className="pt-1 text-3xl font-bold" aria-hidden="true">
              :
            </span>
            <TimeBox value={ss} unit="sec" />
          </div>
        )}
      </div>

      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-bourbon-deep/15" aria-hidden="true">
        <div
          className={`h-full rounded-full bg-bourbon-deep transition-[width] duration-1000 ease-linear ${done ? "animate-pulse" : ""}`}
          style={{ width: `${filled}%` }}
        />
      </div>

      <p className="mt-2 flex items-center gap-1.5 text-[11px] leading-snug text-bourbon-deep/80">
        <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="11" width="14" height="10" rx="2" strokeWidth={2} />
          <path strokeLinecap="round" strokeWidth={2} d="M8 11V8a4 4 0 018 0v3" />
        </svg>
        For your security, a real person checks every order before we send them.
      </p>
    </div>
  );
}

function TimeBox({ value, unit }: { value: string; unit: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="min-w-[3.25rem] rounded-lg bg-bourbon-deep px-2 py-0.5 text-center text-3xl font-bold tabular-nums text-white shadow-sm">
        {value}
      </span>
      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-widest text-bourbon-deep/70">{unit}</span>
    </div>
  );
}
