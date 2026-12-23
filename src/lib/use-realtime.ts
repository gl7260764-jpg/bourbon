"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type PusherClient from "pusher-js";

/**
 * Live chat updates over Pusher, for every chat screen: the shop's bubble,
 * the customer's account chat, the admin inbox and thread, and the admin
 * menu badges.
 *
 * A screen says which channels it watches and what to do when one of them
 * announces a change — almost always "fetch again, once". While every
 * channel is connected the hook returns true and the screen keeps only a
 * slow safety check (LIVE_SAFETY_POLL_MS). While it is false — no keys,
 * Pusher unreachable, or the server refusing the channel login — the screen
 * falls back to its old fast poll, so a chat never goes deaf. A fast poll
 * that never stops is the sign Pusher is broken: see lib/realtime.ts.
 */

/** How often a live screen still checks, in case an announcement was lost. */
export const LIVE_SAFETY_POLL_MS = 60_000;

/** Raised to the screen when its channels are (re)joined: anything announced
    while it was not listening is fetched now. */
export const REALTIME_JOINED = "realtime:joined";

let shared: Promise<PusherClient | null> | null = null;
/* One connection per page however many screens listen, and one subscription
   per channel however many screens watch it: the admin menu and the inbox
   both watch the admin channel, and closing one must not deafen the other. */
const holds = new Map<string, number>();

function connect(): Promise<PusherClient | null> {
  if (shared) return shared;
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
  shared =
    !key || !cluster
      ? Promise.resolve(null)
      : import("pusher-js")
          .then(({ default: Pusher }) => new Pusher(key, { cluster, authEndpoint: "/api/realtime/auth" }))
          .catch(() => null);
  return shared;
}

export function useRealtime(
  channels: readonly (string | null | undefined)[],
  onEvent: (event: string, data: unknown) => void,
): boolean {
  const key = channels.filter(Boolean).join("|");
  const handler = useRef(onEvent);
  useEffect(() => {
    handler.current = onEvent;
  });
  const [status, setStatus] = useState<{ key: string; live: boolean }>({ key: "", live: false });

  useEffect(() => {
    if (!key) return;
    const names = key.split("|");
    let cancelled = false;
    let teardown: (() => void) | undefined;

    void connect().then((p) => {
      if (cancelled || !p) return;
      const subs = names.map((name) => {
        holds.set(name, (holds.get(name) ?? 0) + 1);
        return p.subscribe(name);
      });
      const refresh = () =>
        setStatus({
          key,
          live: p.connection.state === "connected" && subs.every((c) => c.subscribed),
        });
      const onChannelEvent = (event: string, data: unknown) => {
        if (event === "pusher:subscription_succeeded") {
          refresh();
          handler.current(REALTIME_JOINED, null);
          return;
        }
        if (event === "pusher:subscription_error") {
          console.warn("[realtime] channel login refused — falling back to polling:", data);
          refresh();
          return;
        }
        if (event.startsWith("pusher:") || event.startsWith("pusher_internal:")) return;
        handler.current(event, data);
      };
      subs.forEach((c) => c.bind_global(onChannelEvent));
      p.connection.bind("state_change", refresh);
      refresh();

      teardown = () => {
        p.connection.unbind("state_change", refresh);
        subs.forEach((c) => c.unbind_global(onChannelEvent));
        for (const name of names) {
          const left = (holds.get(name) ?? 1) - 1;
          if (left > 0) {
            holds.set(name, left);
          } else {
            holds.delete(name);
            p.unsubscribe(name);
          }
        }
      };
    });

    return () => {
      cancelled = true;
      teardown?.();
    };
  }, [key]);

  return status.key === key && status.live;
}

/**
 * A burst of announcements (a message, then the read it caused) becomes one
 * fetch: the first call schedules `fn`, later calls within `ms` ride along.
 */
export function useCoalesced(fn: () => void, ms = 250): () => void {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  return useCallback(() => {
    if (timer.current) return;
    timer.current = window.setTimeout(() => {
      timer.current = null;
      fnRef.current();
    }, ms);
  }, [ms]);
}

/**
 * Typing dots that go out by themselves. Polling every 3s used to clear them;
 * with announcements nothing says "stopped typing", so a dot shown on a
 * ping goes out `ms` after it unless another ping arrives.
 */
export function useExpiringFlag(ms: number): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  const set = useCallback(
    (value: boolean) => {
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = value ? window.setTimeout(() => setOn(false), ms) : null;
      setOn(value);
    },
    [ms],
  );
  return [on, set];
}
