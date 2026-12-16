"use client";

import { useEffect, useState } from "react";
import { PAYMENT_COUNTDOWN_MS } from "@/lib/countdown-constants";

/**
 * The strip at the top of a buyer's chat in the minutes after checkout: a
 * clock running down to their payment details, and why there is a wait at
 * all. At zero it does not vanish or go red — it says the details are on the
 * way, which is true; it goes when a person answers (see order-countdown).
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
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;

  // The ring empties as the time runs out.
  const R = 14;
  const C = 2 * Math.PI * R;
  const frac = Math.min(1, left / PAYMENT_COUNTDOWN_MS);

  return (
    <div className="shrink-0 flex items-center gap-3 border-b border-bourbon-gold/30 bg-bourbon-gold/10 px-3.5 py-2.5">
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center" aria-hidden="true">
        <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r={R} fill="none" strokeWidth="3" className="stroke-bourbon-gold/20" />
          <circle
            cx="18"
            cy="18"
            r={R}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - (done ? 1 : frac))}
            className="stroke-bourbon-gold transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        {done ? (
          <span className="h-2 w-2 rounded-full bg-bourbon-gold animate-pulse" />
        ) : (
          <svg className="h-4 w-4 text-bourbon-gold" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 3l7 3v5c0 4.5-3 8.3-7 9.5-4-1.2-7-5-7-9.5V6l7-3z" />
          </svg>
        )}
      </span>
      <div className="min-w-0">
        {done ? (
          <p className="text-[13px] font-semibold text-bourbon-deep" role="status">
            Your payment details are on the way — any moment now
          </p>
        ) : (
          <p className="text-[13px] text-bourbon-deep">
            Your payment details arrive in{" "}
            <span className="font-semibold tabular-nums" role="timer">
              {clock}
            </span>
          </p>
        )}
        <p className="text-[11px] leading-snug text-bourbon-stone">
          For your security, a real person checks every order before we send them.
        </p>
      </div>
    </div>
  );
}
