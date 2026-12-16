"use client";

import { useEffect, useRef, useState } from "react";
import { GUIDE_METHODS, takesCashtag, validateRecipient, type GuideMethod } from "@/lib/payment-guide";

/* The last address used for each method, so the operator types it once. */
const STORE_KEY = "bourbon-admin-pay-guide";

type Saved = Partial<Record<GuideMethod, { email: string; phone: string; cashtag?: string }>>;

function readSaved(): Saved {
  try {
    return JSON.parse(localStorage.getItem(STORE_KEY) ?? "{}") as Saved;
  } catch {
    return {};
  }
}

/**
 * The composer's Pay button: pick a payment method, give the email and/or
 * phone number the customer should pay, and the thread gets the step-by-step
 * guide with its picture. Operator only — this lives in the admin inbox.
 */
export default function PaymentGuideButton<M extends { id: string }>({
  conversationId,
  disabled,
  onSent,
}: {
  conversationId: string;
  disabled?: boolean;
  onSent: (message: M) => void;
}) {
  const [open, setOpen] = useState(false);
  const [method, setMethod] = useState<GuideMethod | null>(null);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [cashtag, setCashtag] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const close = () => {
    if (busy) return;
    setOpen(false);
    setMethod(null);
    setError(null);
  };

  // Click outside or Escape closes it, like any menu.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  });

  const pick = (m: GuideMethod) => {
    const saved = readSaved()[m];
    setMethod(m);
    setEmail(saved?.email ?? "");
    setPhone(saved?.phone ?? "");
    setCashtag(saved?.cashtag ?? "");
    setError(null);
  };

  const send = async () => {
    if (!method || busy) return;
    const checked = validateRecipient(method, { email, phone, cashtag });
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/chat/${conversationId}/payment-guide`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method, email, phone, cashtag }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: M; error?: string };
      if (!res.ok || !data.message) {
        setError(data.error ?? "Could not send the payment steps.");
        return;
      }
      try {
        localStorage.setItem(
          STORE_KEY,
          JSON.stringify({
            ...readSaved(),
            [method]: { email: email.trim(), phone: phone.trim(), cashtag: cashtag.trim() },
          }),
        );
      } catch {
        /* private mode — they just type it again next time */
      }
      onSent(data.message);
      setOpen(false);
      setMethod(null);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const label = GUIDE_METHODS.find((m) => m.key === method)?.label;
  const field =
    "w-full rounded-lg border border-bourbon-deep/15 bg-white px-3 py-2 text-sm text-bourbon-deep placeholder:text-bourbon-deep/35 focus:border-bourbon-gold focus:outline-none";

  return (
    <div ref={boxRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        disabled={disabled}
        aria-label="Send payment steps"
        aria-expanded={open}
        title="Send step-by-step payment instructions"
        className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
          open
            ? "border-bourbon-gold text-bourbon-gold"
            : "border-bourbon-deep/15 text-bourbon-deep/60 hover:border-bourbon-gold hover:text-bourbon-gold"
        }`}
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <rect x="2.5" y="6" width="19" height="12" rx="2" strokeWidth={1.7} />
          <circle cx="12" cy="12" r="2.6" strokeWidth={1.7} />
          <path strokeLinecap="round" strokeWidth={1.7} d="M6 9.5v5M18 9.5v5" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Send payment steps"
          className="absolute bottom-full left-0 z-30 mb-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-bourbon-deep/10 bg-white p-3 shadow-xl"
        >
          {!method ? (
            <>
              <p className="text-sm font-semibold text-bourbon-deep">Send payment steps</p>
              <p className="mt-0.5 text-xs text-bourbon-deep/55">
                Step-by-step instructions with pictures, sent into this chat.
              </p>
              <ul className="mt-2 space-y-1">
                {GUIDE_METHODS.map((m) => (
                  <li key={m.key}>
                    <button
                      type="button"
                      onClick={() => pick(m.key)}
                      className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-bourbon-deep hover:bg-bourbon-gold/10 cursor-pointer"
                    >
                      {m.label}
                      <span aria-hidden className="text-bourbon-deep/35">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => !busy && setMethod(null)}
                  aria-label="Back to payment methods"
                  className="-ml-1 rounded p-1 text-bourbon-deep/50 hover:text-bourbon-deep cursor-pointer"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 18l-6-6 6-6" />
                  </svg>
                </button>
                <p className="text-sm font-semibold text-bourbon-deep">{label}</p>
              </div>
              <p className="mt-1 text-xs text-bourbon-deep/55">
                Where they should send the money. Fill in at least one.
              </p>
              {method && takesCashtag(method) && (
                <label className="mt-2 block text-xs font-medium text-bourbon-deep/70">
                  $Cashtag
                  <input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={cashtag}
                    onChange={(e) => setCashtag(e.target.value)}
                    placeholder="$YourCashtag"
                    className={`mt-1 ${field}`}
                    autoFocus
                  />
                </label>
              )}
              <label className="mt-2 block text-xs font-medium text-bourbon-deep/70">
                Email
                <input
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="payments@example.com"
                  className={`mt-1 ${field}`}
                  autoFocus={!(method && takesCashtag(method))}
                />
              </label>
              <label className="mt-2 block text-xs font-medium text-bourbon-deep/70">
                Phone number
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="(202) 555-0147"
                  className={`mt-1 ${field}`}
                />
              </label>
              {error && (
                <p className="mt-2 text-xs text-red-600" role="alert">
                  {error}
                </p>
              )}
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={close}
                  disabled={busy}
                  className="rounded-lg px-3 py-1.5 text-sm text-bourbon-deep/60 hover:text-bourbon-deep cursor-pointer disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || (!email.trim() && !phone.trim() && !cashtag.trim())}
                  className="rounded-lg bg-bourbon-gold px-3 py-1.5 text-sm font-semibold text-bourbon-deep hover:bg-bourbon-amber cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {busy ? "Sending…" : "Send"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
