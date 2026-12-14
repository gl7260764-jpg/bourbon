"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/* WhatsApp-style handling of one message:

   - Phone: swipe right to reply, swipe left to delete (when you may), press
     and hold for the menu.
   - Computer: hover the bubble and a small arrow appears in its corner; the
     menu opens from it.

   Tapping a bubble does nothing on purpose: bubbles carry links, photos,
   documents and voice notes, and a tap belongs to those. The old inbox opened
   Edit/Delete on any tap, which put "delete" one stray touch away.

   Swipes are touch-only. With a mouse, a sideways drag is how text gets
   selected for copying, and taking that away would cost more than it gave. */

export type MessageAction = {
  key: string;
  label: string;
  icon: ReactNode;
  danger?: boolean;
  onSelect: () => void;
};

const SWIPE_COMMIT_PX = 64;
const SWIPE_MAX_PX = 92;
const LONG_PRESS_MS = 450;
const SLOP_PX = 8;

type Gesture = {
  active: boolean;
  pointerId: number;
  x: number;
  y: number;
  dx: number;
  axis: "x" | "y" | null;
  armed: boolean;
  longTimer: number;
  suppressClick: boolean;
};

export function MessageRow({
  id,
  mine,
  actions,
  onSwipeRight,
  onSwipeLeft,
  highlighted = false,
  widthClassName = "max-w-[80%]",
  bubbleClassName,
  children,
}: {
  id: string;
  mine: boolean;
  actions: MessageAction[];
  /** Usually "reply". Omit to disable the gesture. */
  onSwipeRight?: () => void;
  /** Usually "delete". Omit when this person may not delete this message. */
  onSwipeLeft?: () => void;
  highlighted?: boolean;
  widthClassName?: string;
  bubbleClassName: string;
  children: ReactNode;
}) {
  const moverRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const leftIconRef = useRef<HTMLSpanElement>(null);
  const rightIconRef = useRef<HTMLSpanElement>(null);
  const g = useRef<Gesture>({
    active: false, pointerId: -1, x: 0, y: 0, dx: 0, axis: null, armed: false, longTimer: 0, suppressClick: false,
  });
  const [menu, setMenu] = useState<DOMRect | null>(null);

  useEffect(() => {
    const gesture = g.current;
    return () => window.clearTimeout(gesture.longTimer);
  }, []);

  function openMenu() {
    const rect = bubbleRef.current?.getBoundingClientRect();
    if (rect && actions.length) setMenu(rect);
  }

  function paint(x: number, animate: boolean) {
    const el = moverRef.current;
    if (!el) return;
    el.style.transition = animate ? "transform 180ms ease-out" : "none";
    el.style.transform = x ? `translateX(${x}px)` : "";
    const reveal = (icon: HTMLSpanElement | null, amount: number) => {
      if (!icon) return;
      const p = Math.min(1, Math.max(0, amount / SWIPE_COMMIT_PX));
      icon.style.transition = animate ? "opacity 180ms, transform 180ms" : "none";
      icon.style.opacity = String(p);
      icon.style.transform = `translateY(-50%) scale(${0.6 + 0.4 * p})`;
    };
    reveal(leftIconRef.current, x);
    reveal(rightIconRef.current, -x);
  }

  function clearLongPress() {
    window.clearTimeout(g.current.longTimer);
    g.current.longTimer = 0;
  }

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const s = g.current;
    s.suppressClick = false;
    if (e.pointerType !== "touch") return;
    if ((e.target as HTMLElement).closest("audio, video, input, textarea, select, [data-no-gesture]")) return;
    s.active = true;
    s.pointerId = e.pointerId;
    s.x = e.clientX;
    s.y = e.clientY;
    s.dx = 0;
    s.axis = null;
    s.armed = false;
    s.longTimer = window.setTimeout(() => {
      s.longTimer = 0;
      if (!s.active || s.axis !== null) return;
      s.suppressClick = true;
      s.active = false;
      navigator.vibrate?.(12);
      openMenu();
    }, LONG_PRESS_MS);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const s = g.current;
    if (!s.active || e.pointerId !== s.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (s.axis === null) {
      if (Math.abs(dx) < SLOP_PX && Math.abs(dy) < SLOP_PX) return;
      clearLongPress();
      if (Math.abs(dy) >= Math.abs(dx)) {
        // A scroll. The browser takes it from here.
        s.axis = "y";
        s.active = false;
        return;
      }
      s.axis = "x";
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        /* capture is a nicety; the gesture works without it */
      }
    }
    let x = dx;
    if (x > 0 && !onSwipeRight) x = 0;
    if (x < 0 && !onSwipeLeft) x = 0;
    x = Math.max(-SWIPE_MAX_PX, Math.min(SWIPE_MAX_PX, x));
    s.dx = x;
    const armed = Math.abs(x) >= SWIPE_COMMIT_PX;
    if (armed && !s.armed) navigator.vibrate?.(8);
    s.armed = armed;
    paint(x, false);
  }

  function finish(commit: boolean) {
    const s = g.current;
    clearLongPress();
    if (!s.active) return;
    s.active = false;
    if (s.axis === "x") {
      s.suppressClick = true;
      if (commit && s.dx >= SWIPE_COMMIT_PX) onSwipeRight?.();
      else if (commit && s.dx <= -SWIPE_COMMIT_PX) onSwipeLeft?.();
    }
    s.dx = 0;
    paint(0, true);
  }

  return (
    <div
      id={`msg-${id}`}
      className={`relative flex rounded-lg transition-colors duration-500 ${mine ? "justify-end" : "justify-start"} ${
        highlighted ? "bg-bourbon-gold/25" : ""
      }`}
    >
      {onSwipeRight && (
        <span
          ref={leftIconRef}
          aria-hidden="true"
          style={{ opacity: 0, transform: "translateY(-50%) scale(0.6)" }}
          className="pointer-events-none absolute left-1 top-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-bourbon-deep shadow"
        >
          <ReplyIcon />
        </span>
      )}
      {onSwipeLeft && (
        <span
          ref={rightIconRef}
          aria-hidden="true"
          style={{ opacity: 0, transform: "translateY(-50%) scale(0.6)" }}
          className="pointer-events-none absolute right-1 top-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white shadow"
        >
          <TrashIcon />
        </span>
      )}

      <div
        ref={moverRef}
        className={`relative ${widthClassName}`}
        style={{ touchAction: "pan-y" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => finish(true)}
        onPointerCancel={() => finish(false)}
        onContextMenu={(e) => {
          // A long press on a phone raises the browser's own menu; ours is the one wanted.
          if (g.current.active || g.current.suppressClick) e.preventDefault();
        }}
        onClickCapture={(e) => {
          if (g.current.suppressClick) {
            e.preventDefault();
            e.stopPropagation();
            g.current.suppressClick = false;
          }
        }}
      >
        <div
          ref={bubbleRef}
          className={`group relative pointer-coarse:select-none [-webkit-touch-callout:none] ${bubbleClassName}`}
        >
          {children}
          {actions.length > 0 && (
            <button
              type="button"
              data-no-gesture
              onClick={openMenu}
              aria-label="Message options"
              aria-haspopup="menu"
              aria-expanded={menu ? true : undefined}
              className={`absolute right-1 top-1 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-inherit text-bourbon-deep/60 transition-opacity hover:text-bourbon-deep focus-visible:opacity-100 pointer-coarse:hidden ${
                menu ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M6 9l6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {menu && (
        <ActionMenu anchor={menu} alignRight={mine} actions={actions} onClose={() => setMenu(null)} />
      )}
    </div>
  );
}

function ActionMenu({
  anchor,
  alignRight,
  actions,
  onClose,
}: {
  anchor: DOMRect;
  alignRight: boolean;
  actions: MessageAction[];
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  /* Lifting the finger after a long press can arrive as a click on whatever
     is now under it — the backdrop, or a menu item. That release began on the
     bubble, so it never pressed down on the menu; a real choice always does.
     A click with detail 0 is the keyboard (Enter/Space), also a real choice. */
  const pressedRef = useRef(false);
  const chosen = (e: React.MouseEvent) => pressedRef.current || e.detail === 0;

  useEffect(() => {
    /* Focus the menu, not its first item: a ring on "Reply" after a long press
       reads as a choice already made. Arrow keys and Tab step into the items. */
    menuRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const width = 192;
  const height = actions.length * 42 + 10;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const top = Math.max(8, Math.min(anchor.top + 30, vh - height - 8));
  const left = Math.max(8, Math.min(alignRight ? anchor.right - width : anchor.left, vw - width - 8));

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-[200]"
        onPointerDown={() => {
          pressedRef.current = true;
        }}
        onClick={(e) => {
          if (chosen(e)) onClose();
        }}
        onWheel={onClose}
        onTouchMove={onClose}
        aria-hidden="true"
      />
      <div
        ref={menuRef}
        role="menu"
        tabIndex={-1}
        style={{ top, left, width }}
        className="fixed z-[201] overflow-hidden rounded-lg bg-white py-1.5 outline-none shadow-[0_8px_30px_rgba(12,10,9,0.22)] ring-1 ring-black/5"
        onPointerDown={() => {
          pressedRef.current = true;
        }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitem]"));
          const at = items.indexOf(document.activeElement as HTMLButtonElement);
          const next =
            at === -1
              ? e.key === "ArrowDown" ? 0 : items.length - 1
              : e.key === "ArrowDown" ? (at + 1) % items.length : (at - 1 + items.length) % items.length;
          items[next]?.focus();
        }}
      >
        {actions.map((a) => (
          <button
            key={a.key}
            type="button"
            role="menuitem"
            onClick={(e) => {
              if (!chosen(e)) return;
              onClose();
              a.onSelect();
            }}
            className={`flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm outline-none transition-colors focus-visible:bg-black/5 hover:bg-black/5 ${
              a.danger ? "text-red-600" : "text-bourbon-deep"
            }`}
          >
            <span className="h-[18px] w-[18px] shrink-0 opacity-75" aria-hidden="true">
              {a.icon}
            </span>
            {a.label}
          </button>
        ))}
      </div>
    </>,
    document.body,
  );
}

/** A "Delete message?" sheet. Deleting is the one action worth a second tap. */
export function ConfirmDelete({
  text,
  busy,
  onCancel,
  onConfirm,
  title = "Delete message?",
  confirmLabel = "Delete",
  busyLabel = "Deleting…",
}: {
  text: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Defaults to deleting a message; the inbox's Block asks the same way. */
  title?: string;
  confirmLabel?: string;
  busyLabel?: string;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return createPortal(
    <div className="fixed inset-0 z-[210] flex items-end justify-center bg-black/40 p-4 sm:items-center" onClick={onCancel}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="chat-delete-title"
        aria-describedby="chat-delete-text"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl"
      >
        <h2 id="chat-delete-title" className="text-base font-semibold text-bourbon-deep">
          {title}
        </h2>
        <p id="chat-delete-text" className="mt-1.5 text-sm leading-relaxed text-bourbon-stone">
          {text}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-bourbon-deep hover:bg-black/5"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="cursor-pointer rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Copy to the clipboard and say so briefly. No state to thread through. */
export async function copyMessageText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    chatToast("Copied");
  } catch {
    chatToast("Couldn't copy");
  }
}

export function chatToast(message: string) {
  const el = document.createElement("div");
  el.textContent = message;
  el.setAttribute("role", "status");
  el.className =
    "fixed bottom-[calc(1.5rem+var(--cart-bar-h,0px))] left-1/2 z-[220] -translate-x-1/2 rounded-full bg-bourbon-deep px-4 py-2 text-xs font-medium text-white shadow-lg pointer-events-none";
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1400);
}

/* ---- Icons used by the menus ---- */

export function ReplyIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" />
    </svg>
  );
}

export function CopyIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="8" y="8" width="12" height="12" rx="2" strokeWidth={1.8} />
      <path strokeLinecap="round" strokeWidth={1.8} d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </svg>
  );
}

export function EditIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16.9 4.6l2.5 2.5M4 20l1-4L16 5l3 3L8 19l-4 1z" />
    </svg>
  );
}

export function TrashIcon() {
  return (
    <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />
    </svg>
  );
}
