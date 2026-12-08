"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_CHAT_GREETING } from "@/lib/chat-constants";
import { Linkified } from "@/components/chat/MessageContent";
import {
  DASHBOARD_CHAT_EVENT,
  isDashboardChatOpen,
} from "@/lib/dashboard-chat-signal";
import {
  INSTALL_PROMPT_DELAY_MS,
  INSTALL_PROMPT_EVENT,
  isInstallPromptOpen,
} from "@/lib/install-prompt-signal";
import {
  LAUNCHER_SIZE,
  launcherTop,
  useDraggableLauncher,
} from "@/lib/use-draggable-launcher";
import { VISITOR_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";
import { useCart } from "./CartContext";

/** One per third of the halo cycle, so the waves are evenly spaced. */
const HALO_WAVES = [0, 1, 2];
const HALO_CYCLE_S = 2.8;

const POLL_INTERVAL_MS = 4000;
/* Before the visitor has written anything there are no messages to fetch,
   only whether we are at the desk, and that can be a minute old. The widget
   opens itself on every first visit, so polling at the message pace here was
   a server call every 4s from nearly every open tab. */
const PRESENCE_ONLY_MS = 60_000;

/* The launcher teaser is a one-time nudge, not a recurring interruption: once
   someone has seen it — or opened the chat — it does not come back on this
   device. Late enough that it is not the first thing to move on a page someone
   just opened, early enough to catch them while they are still browsing. */
const TEASER_SEEN_KEY = "bourbon-chat-teaser-seen";
/* Deliberately past the install banner's own delay. Showing first and being
   replaced a few seconds later reads as a glitch, so the teaser waits out the
   banner's turn entirely: if the banner appears, this timer is cleared and the
   teaser only gets its chance once the banner is dismissed. */
const TEASER_DELAY_MS = INSTALL_PROMPT_DELAY_MS + 4000;

interface ChatMessage {
  id: string;
  body: string;
  sender: "VISITOR" | "ADMIN";
  createdAt: string;
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  /* Replies that arrived while the bubble was shut. A count rather than a
     flag: "3" tells the visitor there is a conversation waiting, where a bare
     dot reads as the same nudge the widget already shows on first load. */
  const [unseen, setUnseen] = useState(0);
  /* Whether someone is actually at the other end, and whether they are typing
     right now. Polled stamps, same as everywhere else — see lib/chat-presence. */
  const [adminOnline, setAdminOnline] = useState(false);
  const [adminTyping, setAdminTyping] = useState(false);
  // The greeting types itself out on first open. "" = still showing the
  // typing-dots indicator; fills up to the full GREETING as it "types".
  /* Now the supporting line under the empty-state heading rather than a
     message bubble, so it never reads as a reply nobody sent. Still
     admin-editable from the same setting. */
  const [greeting, setGreeting] = useState(DEFAULT_CHAT_GREETING);
  /* The first message needs an address, so a reply has somewhere to go and the
     thread belongs to a person rather than a cookie. Once captured, the widget
     hands the conversation over to the dashboard. */
  const [email, setEmail] = useState("");
  const [startError, setStartError] = useState<string | null>(null);
  /* Once an address is captured the widget carries on normally — the thread is
     the same device-scoped one, now stamped with who it belongs to. */
  const [emailCaptured, setEmailCaptured] = useState(false);
  const [linkNote, setLinkNote] = useState<string | null>(null);
  /* The dashboard's Messages tab is the same conversation, so two entry points
     on one screen is just clutter. The dashboard announces its panel and this
     stands down while it is up. */
  const [dashboardChatOpen, setDashboardChatOpen] = useState(false);
  const router = useRouter();

  const lastIdRef = useRef<string | null>(null);
  /* Whether this device has a thread yet: until it does, the open widget only
     refreshes presence (PRESENCE_ONLY_MS). Set by the poll's answer, and at
     once when the visitor sends, so a reply is picked up at the message pace. */
  const hasThreadRef = useRef(false);
  const lastPollAtRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Once the visitor opens/closes the widget themselves, stop auto-opening it.
  const userInteractedRef = useRef(false);

  const mergeMessages = useCallback((incoming: ChatMessage[]) => {
    if (incoming.length === 0) return;
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !seen.has(m.id));
      if (fresh.length === 0) return prev;
      return [...prev, ...fresh];
    });
    lastIdRef.current = incoming[incoming.length - 1].id;
  }, []);

  // Poll for new messages while the widget is open and the tab is visible.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const poll = async (force = false) => {
      if (!isSomeoneHere(VISITOR_IDLE_MS)) return;
      const sinceLast = Date.now() - lastPollAtRef.current;
      if (!force && !hasThreadRef.current && sinceLast < PRESENCE_ONLY_MS) return;
      lastPollAtRef.current = Date.now();
      try {
        const after = lastIdRef.current;
        const url = after ? `/api/chat/poll?after=${after}` : "/api/chat/poll";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          conversationId?: string | null;
          messages: ChatMessage[];
          adminTyping?: boolean;
          adminOnline?: boolean;
        };
        if (data.conversationId) hasThreadRef.current = true;
        setAdminTyping(Boolean(data.adminTyping));
        setAdminOnline(Boolean(data.adminOnline));
        if (data.messages?.length) {
          mergeMessages(data.messages);
          if (data.messages.some((m) => m.sender === "ADMIN")) setUnseen(0);
        }
      } catch {
        // network blip — try again next tick
      }
    };

    void poll(true);
    const timer = setInterval(() => void poll(), POLL_INTERVAL_MS);
    // Back at the screen after a pause: catch up now, not on the next tick.
    const stopReturn = onReturn(() => void poll(true), VISITOR_IDLE_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
      stopReturn();
    };
  }, [open, mergeMessages]);

  // Background poll (closed widget) so the bubble can show an unread dot when
  // the admin replies. Lighter cadence, only after a conversation exists.
  useEffect(() => {
    if (open || !lastIdRef.current) return;
    const check = async () => {
      if (!isSomeoneHere(VISITOR_IDLE_MS) || !lastIdRef.current) return;
      try {
        const res = await fetch(`/api/chat/poll?after=${lastIdRef.current}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { messages: ChatMessage[] };
        if (data.messages?.length) {
          mergeMessages(data.messages);
          const fromAdmin = data.messages.filter(
            (m) => m.sender === "ADMIN",
          ).length;
          if (fromAdmin) setUnseen((n) => n + fromAdmin);
        }
      } catch {
        /* ignore */
      }
    };
    const timer = setInterval(() => void check(), POLL_INTERVAL_MS * 2);
    const stopReturn = onReturn(() => void check(), VISITOR_IDLE_MS);
    return () => {
      clearInterval(timer);
      stopReturn();
    };
  }, [open, mergeMessages]);

  // Keep the latest message in view (also while the greeting types itself out).
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  // Auto-open once after the visitor has spent ~5s on the site — unless they've
  // already opened it themselves. Guarded per session so it doesn't re-pop.
  useEffect(() => {
    try {
      if (sessionStorage.getItem("bol_chat_autoopened")) return;
    } catch {
      /* storage blocked — just skip auto-open */
    }
    const timer = setTimeout(() => {
      if (userInteractedRef.current) return;
      try {
        sessionStorage.setItem("bol_chat_autoopened", "1");
      } catch {
        /* ignore */
      }
      setOpen(true);
      setUnseen(0);
    }, 5000);
    return () => clearTimeout(timer);
  }, []);

  // Fetch the admin-customizable greeting once on mount.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/chat/greeting")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { greeting?: string } | null) => {
        if (!cancelled && data?.greeting) setGreeting(data.greeting);
      })
      .catch(() => {
        /* keep default greeting */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  /* First message with an address: creates the account, files the message in
     the customer's one thread, and then either signs them in (when the site is
     set to email-only sign-in) or emails them a one-tap link. */
  const startWithEmail = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    if (!email.includes("@")) {
      setStartError("Add your email so we can reply.");
      return;
    }
    setSending(true);
    setStartError(null);
    try {
      const res = await fetch("/api/chat/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, message: text }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        next?: "dashboard" | "continue";
        linkSent?: boolean;
      };
      if (!res.ok) {
        setStartError(data.error ?? "Could not send your message.");
        return;
      }

      const text2 = text;
      setDraft("");

      if (data.next === "dashboard") {
        router.refresh();
        router.push("/account?chat=1");
        return;
      }

      /* Stay in the widget. The message is echoed locally rather than
         refetched so the visitor sees it land immediately, and polling
         reconciles it against the server copy on the next tick. */
      setMessages((prev) => [
        ...prev,
        {
          id: `local-start-${text2.length}`,
          body: text2,
          sender: "VISITOR",
          createdAt: new Date().toISOString(),
        },
      ]);
      hasThreadRef.current = true;
      setEmailCaptured(true);
      setLinkNote(
        data.linkSent
          ? "We've emailed you a link — open it any time to pick this up on your dashboard."
          : "We have your message and we'll reply here.",
      );
    } catch {
      setStartError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft("");

    // Optimistic echo so the visitor sees their message instantly.
    const optimistic: ChatMessage = {
      id: `local-${messages.length}-${text.length}`,
      body: text,
      sender: "VISITOR",
      createdAt: new Date(0).toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await fetch("/api/chat/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message: ChatMessage };
        // Swap the optimistic row for the server's persisted one.
        setMessages((prev) =>
          prev.map((m) => (m.id === optimistic.id ? data.message : m)),
        );
        lastIdRef.current = data.message.id;
        hasThreadRef.current = true;
      }
    } catch {
      /* leave the optimistic message; next poll will reconcile */
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    // Read the current state first — the dashboard may have set it before this
    // component existed — then follow changes.
    const t = window.setTimeout(
      () => setDashboardChatOpen(isDashboardChatOpen()),
      0,
    );
    const onPanel = (e: Event) => {
      setDashboardChatOpen(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener(DASHBOARD_CHAT_EVENT, onPanel as EventListener);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(
        DASHBOARD_CHAT_EVENT,
        onPanel as EventListener,
      );
    };
  }, []);

  const { position, side, dragging, consumeDrag, dragHandlers } =
    useDraggableLauncher();
  /* The bubble stacks above the cart drawer, in the corner where the drawer
     keeps its Checkout button, and covered part of it. It steps aside while
     the drawer is open, as the cart bar does. */
  const { isOpen: cartOpen } = useCart();

  const [teaser, setTeaser] = useState(false);
  const [bannerUp, setBannerUp] = useState(false);

  /* Read the flag first — the banner may have gone up before this mounted —
     then follow changes. Same two-part read as the dashboard signal above. */
  useEffect(() => {
    const t = window.setTimeout(() => setBannerUp(isInstallPromptOpen()), 0);
    const onBanner = (e: Event) => {
      setBannerUp(Boolean((e as CustomEvent<boolean>).detail));
    };
    window.addEventListener(INSTALL_PROMPT_EVENT, onBanner as EventListener);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(
        INSTALL_PROMPT_EVENT,
        onBanner as EventListener,
      );
    };
  }, []);

  /* Suppressed while a reply is already waiting: the unread badge is the
     stronger signal, and "ask us" would be the wrong sentence to put next to
     an answer someone has not read yet. */
  useEffect(() => {
    /* Never both at once. While the banner is up the timer does not even
       start; the teaser is hidden at render rather than switched off here,
       which keeps this effect free of a direct setState. */
    if (open || unseen > 0 || bannerUp) return;
    try {
      if (localStorage.getItem(TEASER_SEEN_KEY) === "true") return;
    } catch {
      // Private mode or blocked storage: show it, just do not remember it.
    }
    const t = window.setTimeout(() => setTeaser(true), TEASER_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [open, unseen, bannerUp]);

  const dismissTeaser = () => {
    setTeaser(false);
    try {
      localStorage.setItem(TEASER_SEEN_KEY, "true");
    } catch {
      // Nothing to do — it returns next visit, which is acceptable.
    }
  };

  const openWidget = () => {
    // Carrying the bubble across the page ends in a click on it. That is not a
    // request to open the chat.
    if (consumeDrag()) return;
    userInteractedRef.current = true;
    dismissTeaser();
    setOpen(true);
    setUnseen(0);
  };

  const closeWidget = () => {
    userInteractedRef.current = true;
    setOpen(false);
  };

  // Stand down entirely while the dashboard is showing the same conversation.
  if (dashboardChatOpen) return null;

  return (
    <>
      {/* Launcher bubble */}
      {!open && !cartOpen && (
        /* The wrapper IS the bubble's box, so dragging moves one thing and the
           teaser hangs off whichever side has room. Positioned by left/top only
           once it has been moved; until then it keeps the plain corner offsets,
           which also means nothing jumps on hydration. */
        <div
          className="group fixed z-[90]"
          style={
            position
              ? {
                  left: position.x,
                  top: launcherTop(position.y),
                  width: LAUNCHER_SIZE,
                  height: LAUNCHER_SIZE,
                }
              : {
                  right: 20,
                  /* Rides above the cart bar while there is one. */
                  bottom: "calc(20px + var(--cart-bar-h, 0px))",
                  width: LAUNCHER_SIZE,
                  height: LAUNCHER_SIZE,
                }
          }
        >
          {teaser && !bannerUp && !dragging && (
            <div
              role="status"
              className={`animate-pop-in absolute bottom-0 flex w-[min(16rem,calc(100vw-6rem))] items-start gap-1.5 rounded-xl border border-bourbon-gold/30 bg-bourbon-dark py-2.5 pl-3.5 pr-2 shadow-xl shadow-black/40 ${
                side === "right" ? "right-full mr-3" : "left-full ml-3"
              }`}
            >
              <p className="text-[13px] leading-snug text-bourbon-cream/90">
                Hunting a particular bottle?{" "}
                <span className="font-semibold text-bourbon-gold">Ask us</span>{" "}
                — a person answers.
              </p>
              <button
                onClick={dismissTeaser}
                aria-label="Dismiss"
                className="-mt-0.5 shrink-0 cursor-pointer rounded p-1 text-bourbon-cream/40 transition-colors hover:text-bourbon-cream"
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
          )}

          {/* Siblings of the button, not children: the button takes a transform
              on hover, which would make it a stacking context and bury a
              negative-z-index child behind its own gold fill. They also stand
              down mid-drag — a ripple trailing a bubble being carried reads as
              a smear. */}
          {!dragging &&
            HALO_WAVES.map((wave) => (
              <span
                key={wave}
                aria-hidden="true"
                className="animate-launcher-halo pointer-events-none absolute inset-0 rounded-full bg-bourbon-gold"
                style={{
                  animationDelay: `${-wave * (HALO_CYCLE_S / HALO_WAVES.length)}s`,
                }}
              />
            ))}

          <button
            onClick={openWidget}
            {...dragHandlers}
            aria-label={
              unseen > 0
                ? `Open chat, ${unseen} new ${unseen === 1 ? "message" : "messages"}`
                : "Open chat"
            }
            title="Drag to move"
            className={`absolute inset-0 flex touch-none items-center justify-center rounded-full bg-bourbon-gold text-bourbon-deep shadow-lg shadow-black/40 ring-1 ring-bourbon-warm/40 ${
              dragging
                ? "scale-110 cursor-grabbing shadow-2xl"
                : "cursor-grab transition-transform duration-300 hover:scale-105"
            }`}
          >
            <svg
              className="h-7 w-7"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 10h.01M12 10h.01M16 10h.01M21 12a9 9 0 11-3.6-7.2L21 3l-1.2 3.4A8.96 8.96 0 0121 12z"
              />
            </svg>
            {unseen > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold tabular-nums text-white ring-2 ring-bourbon-deep animate-pulse-badge">
                {unseen > 9 ? "9+" : unseen}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Chat panel */}
      {open && (
        <div
          /* Opens on the side the bubble was left on, so the panel does not
             fly across the screen from the control that summoned it. Sits
             above the cart bar, and gives up that much height for it. */
          className={`fixed bottom-[calc(1.25rem+var(--cart-bar-h,0px))] z-[90] flex h-[min(34rem,calc(100vh-2.5rem-var(--cart-bar-h,0px)))] w-[min(24rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-xl border border-bourbon-gold/30 bg-bourbon-dark shadow-2xl shadow-black/40 ${
            side === "left" ? "left-5" : "right-5"
          }`}
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-bourbon-deep px-4 py-3">
            <div>
              <p className="font-[family-name:var(--font-playfair)] text-base font-bold text-bourbon-cream">
                Bourbon & Oak
              </p>
              {/* Was a fixed green dot and "we reply in a few minutes", which
                  claimed the same thing at 3am as at noon. Now it says what is
                  actually true, and falls back to the promise when nobody is
                  at the desk. */}
              {adminTyping ? (
                <p className="flex items-center gap-1.5 text-[11px] text-bourbon-gold">
                  <span className="flex items-end gap-0.5" aria-hidden="true">
                    <WidgetDot delay="0ms" />
                    <WidgetDot delay="150ms" />
                    <WidgetDot delay="300ms" />
                  </span>
                  Typing…
                </p>
              ) : adminOnline ? (
                <p className="flex items-center gap-1.5 text-[11px] text-bourbon-cream/60">
                  <span className="h-1.5 w-1.5 rounded-full bg-green-400" />
                  We&apos;re online right now
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-[11px] text-bourbon-cream/60">
                  <span className="h-1.5 w-1.5 rounded-full bg-bourbon-cream/40" />
                  We typically reply in a few minutes
                </p>
              )}
            </div>
            <button
              onClick={closeWidget}
              aria-label="Close chat"
              className="text-bourbon-cream/60 hover:text-bourbon-gold cursor-pointer"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            className="flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {/* An empty thread opens on an invitation rather than a fake
                message from us. The old typed greeting looked like a reply
                nobody had written, and it pushed the composer down on a
                phone before the visitor had said anything. */}
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                <span className="mb-4 flex h-14 w-14 items-center justify-center border border-bourbon-gold/40 bg-bourbon-gold/10">
                  <svg
                    className="h-6 w-6 text-bourbon-gold"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M21 11.5a8.38 8.38 0 01-9 8.4 8.5 8.5 0 01-3.8-.9L3 21l1.9-5.2A8.38 8.38 0 014 11.5a8.5 8.5 0 018.5-8.5 8.38 8.38 0 018.5 8.5z"
                    />
                  </svg>
                </span>
                <p className="font-[family-name:var(--font-playfair)] text-lg font-bold text-bourbon-cream">
                  Start the conversation
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-bourbon-cream/55">
                  {greeting}
                </p>
              </div>
            ) : (
              messages.map((m) => (
                <Bubble key={m.id} sender={m.sender} body={m.body} />
              ))
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-bourbon-gold/15 bg-bourbon-dark p-3">
            {/* Both fields visible at once until an address is captured: the
                old version swapped the composer out for the email field, so
                the message you were mid-way through typing vanished behind a
                second step. */}
            {!emailCaptured && (
              <div className="mb-2">
                <input
                  id="chat-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setStartError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (draft.trim()) startWithEmail();
                    }
                  }}
                  placeholder="Your email — so we can reply"
                  aria-label="Your email, so we can reply"
                  aria-invalid={Boolean(startError)}
                  className={`w-full rounded-lg bg-bourbon-deep px-3 py-2.5 text-sm text-bourbon-cream placeholder:text-bourbon-cream/40 focus:outline-none focus:ring-1 transition-shadow ${
                    startError
                      ? "ring-1 ring-red-500/70 focus:ring-red-500"
                      : "focus:ring-bourbon-gold/60"
                  }`}
                />
                {startError && (
                  <p
                    className="mt-1.5 px-1 text-[11px] text-red-400"
                    role="alert"
                  >
                    {startError}
                  </p>
                )}
              </div>
            )}

            {linkNote && (
              <p className="mb-2 px-1 text-[11px] leading-relaxed text-bourbon-cream/50">
                {linkNote}
              </p>
            )}

            <div className="flex items-end gap-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (emailCaptured) send();
                    else startWithEmail();
                  }
                }}
                rows={1}
                maxLength={2000}
                placeholder="Type a message…"
                className="max-h-28 flex-1 resize-none rounded-lg bg-bourbon-deep px-3 py-2 text-sm text-bourbon-cream placeholder:text-bourbon-cream/40 focus:outline-none focus:ring-1 focus:ring-bourbon-gold/50"
              />
              <button
                onClick={emailCaptured ? send : startWithEmail}
                disabled={
                  !draft.trim() ||
                  sending ||
                  (!emailCaptured && !email.includes("@"))
                }
                title={
                  !emailCaptured && !email.includes("@")
                    ? "Add your email so we can reply"
                    : undefined
                }
                aria-label="Send message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bourbon-gold text-bourbon-deep transition-opacity hover:bg-bourbon-amber disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 12h14M13 6l6 6-6 6"
                  />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Bubble({
  sender,
  body,
}: {
  sender: "VISITOR" | "ADMIN";
  body: string;
}) {
  const isVisitor = sender === "VISITOR";
  return (
    <div className={`flex ${isVisitor ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-sm leading-relaxed ${
          isVisitor
            ? "rounded-br-sm bg-bourbon-gold text-bourbon-deep"
            : "rounded-bl-sm bg-bourbon-deep text-bourbon-cream"
        }`}
      >
        <Linkified
          text={body}
          linkClassName={isVisitor ? "text-bourbon-deep font-medium" : "text-bourbon-gold hover:text-bourbon-cream"}
        />
      </div>
    </div>
  );
}

/** One bouncing dot of the typing indicator, on the widget's dark header. */
function WidgetDot({ delay }: { delay: string }) {
  return (
    <span
      className="h-1.5 w-1.5 rounded-full bg-bourbon-gold animate-typing-dot"
      style={{ animationDelay: delay }}
    />
  );
}
