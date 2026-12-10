"use client";

import { useEffect, useRef } from "react";

/**
 * Puts the unread count in the tab title while the tab is in the background:
 * "(1) New message · Shop | Bourbon & Oak". A visitor who has moved to another
 * tab sees it in the tab strip; the moment they come back, or the count drops
 * to zero, the title goes back to what it was.
 *
 * Next.js owns document.title and rewrites it on every navigation. This never
 * fights that: it remembers the title it replaced and the one it wrote, and on
 * the way out only restores when the title is still its own. If Next has set a
 * new one in the meantime, that one stays.
 */

const PREFIX = /^\(\d+\+?\) New messages? · /;

/** The title with the count in front. Idempotent: an existing prefix is replaced. */
export function unreadTitle(base: string, count: number): string {
  const n = count > 9 ? "9+" : String(count);
  const noun = count === 1 ? "New message" : "New messages";
  return `(${n}) ${noun} · ${stripUnreadPrefix(base)}`;
}

export function stripUnreadPrefix(title: string): string {
  return title.replace(PREFIX, "");
}

/** The bits of `document` this touches, so the rules run against a stand-in. */
export interface TitleDoc {
  title: string;
  visibilityState: DocumentVisibilityState;
}

/** The title this replaced, and the one it wrote in its place. */
export type TitleState = { base: string; applied: string } | null;

/** Put the original back — only if the title is still the one written here. */
export function restoreTitle(doc: TitleDoc, state: TitleState): TitleState {
  if (state && doc.title === state.applied) doc.title = state.base;
  return null;
}

/** Bring the title in line with the count and the tab's visibility. */
export function syncTitle(
  doc: TitleDoc,
  state: TitleState,
  count: number,
): TitleState {
  if (doc.visibilityState !== "hidden" || count <= 0) {
    return restoreTitle(doc, state);
  }
  // Still ours: keep the original underneath. Changed since: Next set a new
  // page title, which becomes the one to put back.
  const base =
    state && doc.title === state.applied
      ? state.base
      : stripUnreadPrefix(doc.title);
  const applied = unreadTitle(base, count);
  if (doc.title !== applied) doc.title = applied;
  return { base, applied };
}

export function useUnreadTitle(count: number): void {
  const stateRef = useRef<TitleState>(null);

  useEffect(() => {
    const sync = () => {
      stateRef.current = syncTitle(document, stateRef.current, count);
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      stateRef.current = restoreTitle(document, stateRef.current);
    };
  }, [count]);
}
