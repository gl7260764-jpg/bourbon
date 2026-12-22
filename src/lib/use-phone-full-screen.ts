"use client";

import { useEffect } from "react";

/* Below this much lost height the change is browser chrome sliding, not a
   keyboard. A phone keyboard takes 250px and up. */
const KEYBOARD_MIN_PX = 120;

/* Every panel that has the hook switched on right now. Panels stack — the
   admin's email window opens over an open thread — so the page lock and the
   published sizes belong to all of them together: closing the top one must
   not unlock the page under the one still showing. */
const panels = new Set<MediaQueryList>();
let locked = false;

function apply(): void {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const phoneActive = [...panels].some((phone) => phone.matches);

  // Only on a change, so this never undoes a lock someone else set.
  if (phoneActive !== locked) {
    locked = phoneActive;
    document.body.style.overflow = phoneActive ? "hidden" : "";
  }

  if (!phoneActive || !vv) {
    root.style.removeProperty("--vv-top");
    root.style.removeProperty("--vv-height");
    root.style.removeProperty("--kb-safe-bottom");
    return;
  }
  root.style.setProperty("--vv-top", `${Math.round(vv.offsetTop)}px`);
  root.style.setProperty("--vv-height", `${Math.round(vv.height)}px`);
  if (window.innerHeight - vv.height > KEYBOARD_MIN_PX) {
    root.style.setProperty("--kb-safe-bottom", "0px");
  } else {
    root.style.removeProperty("--kb-safe-bottom");
  }
}

/**
 * For a panel that fills a phone screen like a messaging app: the customer's
 * account chat, the shop's chat window, an open admin inbox thread, the
 * admin's email window and the admin menu.
 *
 * A plain `fixed inset-0` breaks on an iPhone in two ways. The page behind
 * still scrolls under a drag. Worse, when the keyboard opens Safari does not
 * shrink the panel: it stays full height behind the keyboard and Safari
 * slides everything up to reveal the text box, so the header leaves the
 * screen and the panel and the page underneath end up overlapping.
 *
 * While `active`, and only below `belowPx`, this locks the page and publishes
 * the area the person can actually see on <html>:
 *
 *   --vv-top, --vv-height  the panel's top and height (falls back to 0 and
 *                          100dvh when unset, i.e. everywhere else)
 *   --kb-safe-bottom       0px while the keyboard is up, so a composer drops
 *                          the home-indicator gap it no longer sits on
 *
 * The panel then shrinks to sit above the keyboard instead of under it.
 */
export function usePhoneFullScreen(active: boolean, belowPx: number): void {
  useEffect(() => {
    if (!active) return;
    const phone = window.matchMedia(`(max-width: ${belowPx - 1}px)`);
    const vv = window.visualViewport;
    /* A listener of this panel's own: the browser keeps one copy of an
       identical function per event, so sharing `apply` would let the first
       panel to close remove the listener the others still need. */
    const onChange = () => apply();

    panels.add(phone);
    apply();
    phone.addEventListener("change", onChange);
    vv?.addEventListener("resize", onChange);
    vv?.addEventListener("scroll", onChange);
    return () => {
      panels.delete(phone);
      phone.removeEventListener("change", onChange);
      vv?.removeEventListener("resize", onChange);
      vv?.removeEventListener("scroll", onChange);
      apply();
    };
  }, [active, belowPx]);
}
