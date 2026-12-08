/**
 * Whether a person is at this tab: it is in front, and they have clicked,
 * tapped, typed, scrolled or moved the mouse lately. Every timer that calls
 * the server asks this first.
 *
 * "In front" alone is not enough. A tab left open on a desk, or the installed
 * app left on screen, stays visible all night. On the free Vercel plan one
 * such tab running the chat's 4-second poll was most of the store's server
 * time: about 11,000 calls in 12 hours, around the clock.
 *
 * Nobody waits on a stale screen because of this: onReturn fires the moment
 * the person comes back (or the tab comes to the front), so the poller can
 * catch up at once.
 */

/** Shoppers: long enough to sit and wait for a reply without touching anything. */
export const VISITOR_IDLE_MS = 5 * 60_000;
/** The operator gets longer. New messages still reach them by push, ntfy and email. */
export const ADMIN_IDLE_MS = 15 * 60_000;

const ACTIVITY_EVENTS = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "scroll",
  "touchstart",
] as const;

type Returner = { idleMs: number; fn: () => void };

let lastActive = 0;
let installed = false;
const returners = new Set<Returner>();

function install() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  // Loading the page is itself a sign someone is there.
  lastActive = Date.now();

  const mark = () => {
    const now = Date.now();
    const away = now - lastActive;
    lastActive = now;
    for (const r of returners) if (away >= r.idleMs) r.fn();
  };
  for (const name of ACTIVITY_EVENTS) {
    window.addEventListener(name, mark, { passive: true, capture: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    // Polls were skipped while the tab was hidden, however short the gap.
    lastActive = Date.now();
    for (const r of returners) r.fn();
  });
}

/** True while the tab is in front and someone has used it within `idleMs`. */
export function isSomeoneHere(idleMs: number): boolean {
  install();
  return (
    document.visibilityState === "visible" && Date.now() - lastActive < idleMs
  );
}

/**
 * Calls `fn` when the tab comes back to the front, or when someone uses it
 * after `idleMs` without. Returns the unsubscribe.
 */
export function onReturn(fn: () => void, idleMs: number): () => void {
  install();
  const entry: Returner = { idleMs, fn };
  returners.add(entry);
  return () => {
    returners.delete(entry);
  };
}
