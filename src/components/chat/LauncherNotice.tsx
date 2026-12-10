"use client";

import type { MouseEvent } from "react";

/**
 * A reply from the shop, shown next to the closed chat launcher.
 *
 * Hangs off whichever side of the bubble has room, the way the teaser does, and
 * grows away from the nearer screen edge so a bubble dragged to the top does
 * not push it off screen. The whole card opens the conversation for a pointer;
 * keyboard and screen-reader users get the same through the Reply button, so
 * nothing interactive is nested inside anything else.
 *
 * It is not itself a live region: one inserted with its text already inside is
 * announced by some screen readers and silently skipped by others. ChatWidget
 * keeps a permanent polite region for that and only changes its text.
 */
export default function LauncherNotice({
  side,
  vertical,
  text,
  count,
  actionLabel,
  onOpen,
  onDismiss,
}: {
  side: "left" | "right";
  vertical: "top" | "bottom";
  text: string;
  /** Every unread reply, not just the one shown. */
  count: number;
  actionLabel: string;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const anchor = [
    vertical === "top" ? "top-0" : "bottom-0",
    side === "right" ? "right-full mr-3" : "left-full ml-3",
    // Grows out of the bubble rather than from the card's own centre.
    vertical === "top"
      ? side === "right"
        ? "origin-top-right"
        : "origin-top-left"
      : side === "right"
        ? "origin-bottom-right"
        : "origin-bottom-left",
  ].join(" ");

  const stop = (fn: () => void) => (e: MouseEvent) => {
    e.stopPropagation();
    fn();
  };

  return (
    <div
      role="group"
      aria-label={
        count > 1
          ? `${count} new messages from Bourbon & Oak`
          : "New message from Bourbon & Oak"
      }
      onClick={onOpen}
      /* 6.5rem keeps 8px clear of the far edge on a 320px phone: the bubble's
         20px margin, its 64px, the 12px gap and the card. */
      className={`animate-pop-in absolute ${anchor} w-[min(17.5rem,calc(100vw-6.5rem))] cursor-pointer rounded-xl border border-bourbon-gold/30 bg-bourbon-dark p-3 shadow-xl shadow-black/40 transition-colors hover:border-bourbon-gold/50`}
    >
      <div className="flex items-start gap-2.5 pr-6">
        {/* The navbar's monogram, so it reads as the shop at a glance. */}
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center border border-bourbon-gold font-[family-name:var(--font-playfair)] text-sm font-bold text-bourbon-gold"
        >
          B
        </span>
        <div className="min-w-0">
          <p className="truncate font-[family-name:var(--font-playfair)] text-sm font-bold leading-tight text-bourbon-cream">
            Bourbon &amp; Oak
          </p>
          <p className="mt-0.5 text-[11px] leading-tight text-bourbon-gold">
            {count > 1 ? `${count > 9 ? "9+" : count} new messages` : "New message"}
          </p>
        </div>
      </div>

      <p className="mt-2 line-clamp-3 break-words text-[13px] leading-snug text-bourbon-cream/85">
        {text}
      </p>

      <button
        type="button"
        onClick={stop(onOpen)}
        className="mt-2.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-bourbon-gold px-3.5 py-2 text-xs font-semibold text-bourbon-deep transition-colors hover:bg-bourbon-amber"
      >
        {actionLabel}
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </button>

      <button
        type="button"
        onClick={stop(onDismiss)}
        aria-label="Dismiss message preview"
        className="absolute right-1 top-1 cursor-pointer rounded p-2 text-bourbon-cream/40 transition-colors hover:text-bourbon-cream"
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
