"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { DEFAULT_CHAT_GREETING } from "@/lib/chat-constants";
import { Linkified } from "@/components/chat/MessageContent";
import LauncherNotice from "@/components/chat/LauncherNotice";
import {
  DASHBOARD_CHAT_EVENT,
  isDashboardChatOpen,
} from "@/lib/dashboard-chat-signal";
import {
  INSTALL_PROMPT_DELAY_MS,
  INSTALL_PROMPT_EVENT,
  isInstallPromptOpen,
} from "@/lib/install-prompt-signal";
import { setChatNoticeOpen } from "@/lib/chat-notice-signal";
import {
  LAUNCHER_SIZE,
  launcherTop,
  useDraggableLauncher,
} from "@/lib/use-draggable-launcher";
import { VISITOR_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";
import { UNREAD_EVENT, peekUnreadCount } from "@/lib/unread-signal";
import {
  INBOX_KEY,
  accountBaseline,
  accountUnseenCount,
  baselineSeen,
  isLocalId,
  isNewer,
  movesPast,
  newestOf,
  noticeText,
  readInbox,
  seenPointOf,
  unseenFromShop,
  writeInbox,
  type AccountNotice,
  type InboxMessage,
  type SeenPoint,
} from "@/lib/chat-inbox";
import { useUnreadTitle } from "@/lib/use-unread-title";
import { useCart } from "./CartContext";
import { usePhoneFullScreen } from "@/lib/use-phone-full-screen";
import {
  LIVE_SAFETY_POLL_MS,
  useCoalesced,
  useExpiringFlag,
  useRealtime,
} from "@/lib/use-realtime";
import { conversationChannel } from "@/lib/realtime-channels";

/** One per third of the halo cycle, so the waves are evenly spaced. */
const HALO_WAVES = [0, 1, 2];
const HALO_CYCLE_S = 2.8;

const POLL_INTERVAL_MS = 4000;
/* Before the visitor has written anything there are no messages to fetch,
   only whether we are at the desk, and that can be a minute old. The widget
   opens itself on every first visit, so polling at the message pace here was
   a server call every 4s from nearly every open tab. */
const PRESENCE_ONLY_MS = 60_000;
/* With the bubble shut, a device that has a thread looks for a reply at half
   the open pace: a reply shows within about 8 seconds while someone is on the
   page, and nothing runs at all while nobody is (see someone-here). A device
   that has never written to us never asks. */
const CLOSED_POLL_MS = POLL_INTERVAL_MS * 2;
/* POLL_INTERVAL_MS and CLOSED_POLL_MS are the fallback for when Pusher is not
   connected. Live, a reply is announced and fetched at once, and the timer
   only runs a slow safety check (LIVE_SAFETY_POLL_MS). */
/* The server's typing window (TYPING_WINDOW_MS, 6s) plus a little: dots
   shown on an announcement go out this long after the last one. */
const TYPING_SHOWN_MS = 6_500;
/* In a background tab, a device with a thread checks every 4th tick (~32s)
   for 10 minutes, then stops until the visitor is back: at most ~19 requests
   per hidden spell, and only from the few devices that have written to us. */
const HIDDEN_WATCH_MS = 10 * 60_000;
const HIDDEN_EVERY_TICKS = 4;

/* A signed-in customer's ongoing conversation lives on the dashboard, not in
   this widget's device-scoped thread. */
const ACCOUNT_CHAT_URL = "/account?chat=1";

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

type ChatMessage = InboxMessage;

interface PollResponse {
  conversationId?: string | null;
  messages?: ChatMessage[];
  adminTyping?: boolean;
  adminOnline?: boolean;
  /** How far we have read their messages: two blue ticks up to here. */
  adminReadAt?: string | null;
  /** Only when asked for with ?account=1. */
  account?: {
    signedIn?: boolean;
    unread?: number;
    latest?: ChatMessage | null;
  };
}

/** What the launcher's pop-up shows, and where Reply takes the visitor. */
interface Notice {
  message: ChatMessage;
  /* "thread": this widget's own conversation, which Reply opens.
     "account": the signed-in customer's dashboard thread, which the widget
     does not hold, so Reply goes there instead. */
  source: "thread" | "account";
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  /* How far into the thread this device has read, and the newest reply the
     visitor waved away. Unread replies are derived from these at render
     rather than kept as a counter, which is what the badge used to be: a
     counter in memory forgot a reply on every reload. Both live in
     localStorage (lib/chat-inbox) and are null until that has been read. */
  const [seen, setSeen] = useState<SeenPoint | null>(null);
  const [dismissed, setDismissed] = useState<SeenPoint | null>(null);
  /* Replies waiting in a signed-in customer's dashboard thread. That thread is
     keyed to the person, not this device, so the widget's own poll never sees
     it; the navbar already polls its unread count, and this follows that. */
  const [account, setAccount] = useState<AccountNotice | null>(null);
  const [accountSeen, setAccountSeen] = useState<SeenPoint | null>(null);
  /* Whether this device has a thread to watch while the bubble is shut. */
  const [threadKnown, setThreadKnown] = useState(false);
  /* Which thread, once a poll has said: the Pusher channel to listen on. */
  const [conversationId, setConversationId] = useState<string | null>(null);
  /* Whether someone is actually at the other end, and whether they are typing
     right now. Polled stamps, same as everywhere else — see lib/chat-presence. */
  const [adminOnline, setAdminOnline] = useState(false);
  /* WhatsApp ticks on the visitor's own messages: one when it is saved, two
     blue once we have read it. Every poll carries the latest. */
  const [adminReadAt, setAdminReadAt] = useState<string | null>(null);
  const [adminTyping, setAdminTyping] = useExpiringFlag(TYPING_SHOWN_MS);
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
  const pathname = usePathname();

  const lastIdRef = useRef<string | null>(null);
  /* Live updates. An announcement on this thread's channel means "fetch
     now": the open bubble re-polls, a shut one checks its inbox. While live,
     both timers drop to the slow safety check. Declared up here because the
     timers need `live`; what an announcement does is set further down, once
     checkInbox exists. */
  const openPollRef = useRef<(() => void) | null>(null);
  const announcedRef = useRef<() => void>(() => {});
  const live = useRealtime(
    [conversationId ? conversationChannel(conversationId) : null],
    () => announcedRef.current(),
  );
  /* Whether this device has a thread yet: until it does, the open widget only
     refreshes presence (PRESENCE_ONLY_MS). Set by the poll's answer, and at
     once when the visitor sends, so a reply is picked up at the message pace. */
  const hasThreadRef = useRef(false);
  /* Bumped whenever the visitor writes. A poll that set off before then and
     comes back with "no thread" is out of date and must not undo it. */
  const threadEpochRef = useRef(0);
  const lastPollAtRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  // Once the visitor opens/closes the widget themselves, stop auto-opening it.
  const userInteractedRef = useRef(false);
  /* Mirrors of state for callbacks that outlive the render that made them. */
  const openRef = useRef(false);
  const seenRef = useRef<SeenPoint | null>(null);
  const accountRef = useRef<AccountNotice | null>(null);
  const accountSeenRef = useRef<SeenPoint | null>(null);
  /** The newest message from the server that this page holds. */
  const newestRef = useRef<ChatMessage | null>(null);
  /** The navbar's last unread count, so only a change triggers a look. */
  const accountCountRef = useRef<number | null>(null);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  const rememberSeen = useCallback((point: SeenPoint) => {
    seenRef.current = point;
    setSeen(point);
    writeInbox({ seen: point });
  }, []);

  /* Everything this page holds has been on screen. Never moves the point
     backwards: another tab may have read further than this one has loaded.
     With nothing loaded yet there is nothing to mark; the first load sets the
     point instead (see mergeMessages). */
  const markThreadSeen = useCallback(() => {
    const newest = newestRef.current;
    if (!newest) return;
    const point = seenPointOf(newest);
    const current = seenRef.current;
    if (current && !movesPast(point, current)) return;
    rememberSeen(point);
  }, [rememberSeen]);

  const rememberAccountSeen = useCallback((point: SeenPoint) => {
    accountSeenRef.current = point;
    setAccountSeen(point);
    writeInbox({ accountSeen: point });
  }, []);

  const acknowledgeAccount = useCallback(() => {
    const latest = accountRef.current?.latest;
    if (!latest) return;
    const point = seenPointOf(latest);
    const current = accountSeenRef.current;
    if (current && !movesPast(point, current)) return;
    rememberAccountSeen(point);
  }, [rememberAccountSeen]);

  const applyAccount = useCallback(
    (next: AccountNotice) => {
      accountRef.current = next;
      setAccount(next);
      // First sight of the account on a device with no record of it.
      if (next.latest && !accountSeenRef.current) {
        const base = accountBaseline(next.latest, Date.now());
        if (base) rememberAccountSeen(base);
      }
    },
    [rememberAccountSeen],
  );

  /* The visitor has written, so there is a thread now — before any poll has
     confirmed it, so a reply is watched for straight away. */
  const claimThread = useCallback(() => {
    threadEpochRef.current += 1;
    if (hasThreadRef.current) return;
    hasThreadRef.current = true;
    setThreadKnown(true);
    writeInbox({ thread: true });
  }, []);

  /* What a poll said about this device's thread. "None" means it never had
     one, or it was folded into the customer's dashboard thread when they
     signed in. Either way there is nothing left to watch, so the closed-bubble
     check stops — unless the visitor wrote while that poll was in flight. */
  const learnThread = useCallback(
    (conversationId: string | null | undefined, epoch: number) => {
      if (conversationId) {
        setConversationId(conversationId);
        if (hasThreadRef.current) return;
        hasThreadRef.current = true;
        setThreadKnown(true);
        writeInbox({ thread: true });
        return;
      }
      if (epoch !== threadEpochRef.current || !hasThreadRef.current) return;
      hasThreadRef.current = false;
      setConversationId(null);
      setThreadKnown(false);
      writeInbox({ thread: false });
    },
    [],
  );

  const mergeMessages = useCallback(
    (incoming: ChatMessage[]) => {
      if (incoming.length === 0) return;
      setMessages((prev) => {
        const have = new Set(prev.map((m) => m.id));
        const fresh = incoming.filter((m) => !have.has(m.id));
        if (fresh.length === 0) return prev;
        /* The visitor's own message comes back from the server under its real
           id. Drop the local echo it stands for, or it shows twice. */
        const echoes = new Map<string, number>();
        for (const m of fresh) {
          if (m.sender === "VISITOR") {
            echoes.set(m.body, (echoes.get(m.body) ?? 0) + 1);
          }
        }
        const kept = prev.filter((m) => {
          if (!isLocalId(m.id) || m.sender !== "VISITOR") return true;
          const n = echoes.get(m.body) ?? 0;
          if (n === 0) return true;
          echoes.set(m.body, n - 1);
          return false;
        });
        return [...kept, ...fresh];
      });
      const last = incoming[incoming.length - 1];
      lastIdRef.current = last.id;
      if (
        !newestRef.current ||
        movesPast(seenPointOf(last), seenPointOf(newestRef.current))
      ) {
        newestRef.current = last;
      }
      if (openRef.current) {
        // With the bubble open, it is read as it arrives.
        markThreadSeen();
      } else if (!seenRef.current) {
        /* First load of this thread on a device with no record of what it has
           read — a fresh device, or one whose storage was cleared. Settle it
           once, here, rather than announce the whole history as new: see
           baselineSeen. With no record, nothing has been merged before, so
           `incoming` is the whole thread. */
        rememberSeen(baselineSeen(incoming, Date.now()));
      }
    },
    [markThreadSeen, rememberSeen],
  );

  // Poll for new messages while the widget is open and the tab is visible.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    const poll = async (force = false) => {
      if (!isSomeoneHere(VISITOR_IDLE_MS)) return;
      const sinceLast = Date.now() - lastPollAtRef.current;
      if (!force && !hasThreadRef.current && sinceLast < PRESENCE_ONLY_MS) return;
      lastPollAtRef.current = Date.now();
      const epoch = threadEpochRef.current;
      try {
        const after = lastIdRef.current;
        const url = after ? `/api/chat/poll?after=${after}` : "/api/chat/poll";
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as PollResponse;
        learnThread(data.conversationId, epoch);
        setAdminTyping(Boolean(data.adminTyping));
        setAdminOnline(Boolean(data.adminOnline));
        if (data.adminReadAt !== undefined) setAdminReadAt(data.adminReadAt);
        if (data.messages?.length) mergeMessages(data.messages);
      } catch {
        // network blip — try again next tick
      }
    };

    void poll(true);
    openPollRef.current = () => void poll(true);
    const timer = setInterval(() => void poll(), live ? LIVE_SAFETY_POLL_MS : POLL_INTERVAL_MS);
    // Back at the screen after a pause: catch up now, not on the next tick.
    const stopReturn = onReturn(() => void poll(true), VISITOR_IDLE_MS);
    return () => {
      cancelled = true;
      openPollRef.current = null;
      clearInterval(timer);
      stopReturn();
    };
  }, [open, live, mergeMessages, learnThread, setAdminTyping]);

  /* One look at the thread with the bubble shut. With `withAccount` it also
     asks after a signed-in customer's dashboard thread — only ever when the
     navbar's count has just changed, never on the regular tick. Resolves to
     whether the server answered. */
  const checkInbox = useCallback(
    async (withAccount: boolean): Promise<boolean> => {
      const epoch = threadEpochRef.current;
      const after = lastIdRef.current;
      const query = [
        after ? `after=${encodeURIComponent(after)}` : "",
        withAccount ? "account=1" : "",
      ]
        .filter(Boolean)
        .join("&");
      try {
        const res = await fetch(`/api/chat/poll${query ? `?${query}` : ""}`, {
          cache: "no-store",
        });
        if (!res.ok) return false;
        const data = (await res.json()) as PollResponse;
        learnThread(data.conversationId, epoch);
        mergeMessages(data.messages ?? []);
        if (data.adminReadAt !== undefined) setAdminReadAt(data.adminReadAt);
        if (data.account) {
          applyAccount({
            unread: Number(data.account.unread) || 0,
            latest: data.account.latest ?? null,
          });
        }
        return true;
      } catch {
        // Offline: the next tick, or the visitor coming back, tries again.
        return false;
      }
    },
    [applyAccount, learnThread, mergeMessages],
  );

  const onAnnounced = useCoalesced(() => {
    if (openPollRef.current) openPollRef.current();
    else void checkInbox(false);
  });
  useEffect(() => {
    announcedRef.current = onAnnounced;
  }, [onAnnounced]);

  /* Watch for a reply while the bubble is shut — only on a device that has a
     thread, only while someone is at the screen, and straight away on return.
     The first look runs at once on a fresh page: before, nothing asked until
     the bubble had been opened in this page session, so a reply sent while the
     visitor was away never showed on a reload or their next visit. */
  useEffect(() => {
    if (open || dashboardChatOpen || !threadKnown) return;
    /* Switched to another tab is not the same as gone. For a while after the
       tab is hidden a slower check keeps going, so a reply can still reach
       the tab title ("(1) New message") and be waiting when they come back.
       Bounded, so a tab left open in the background goes quiet. */
    let hiddenSince = document.visibilityState === "hidden" ? Date.now() : 0;
    let hiddenTicks = 0;
    const onVisibility = () => {
      hiddenSince = document.visibilityState === "hidden" ? Date.now() : 0;
      hiddenTicks = 0;
    };
    document.addEventListener("visibilitychange", onVisibility);
    const look = () => {
      if (isSomeoneHere(VISITOR_IDLE_MS)) {
        void checkInbox(false);
        return;
      }
      if (
        hiddenSince &&
        Date.now() - hiddenSince < HIDDEN_WATCH_MS &&
        ++hiddenTicks % HIDDEN_EVERY_TICKS === 0
      ) {
        void checkInbox(false);
      }
    };
    if (!lastIdRef.current) look();
    const timer = window.setInterval(look, live ? LIVE_SAFETY_POLL_MS : CLOSED_POLL_MS);
    const stopReturn = onReturn(look, VISITOR_IDLE_MS);
    return () => {
      window.clearInterval(timer);
      stopReturn();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [open, dashboardChatOpen, threadKnown, checkInbox, live]);

  /* This device's record: read once on mount (on a timer, as storage does not
     exist on the server and a direct setState in an effect is what the lint
     rules reject), then kept in step with other tabs. Points only ever move
     forward, so a stale tab cannot bring a reply back that was read in
     another. */
  useEffect(() => {
    const adopt = () => {
      const rec = readInbox();
      const s = rec.seen;
      if (s && (!seenRef.current || isNewer(s, seenRef.current))) {
        seenRef.current = s;
        setSeen(s);
      }
      const d = rec.dismissed;
      if (d) setDismissed((cur) => (!cur || isNewer(d, cur) ? d : cur));
      const a = rec.accountSeen;
      if (a && (!accountSeenRef.current || isNewer(a, accountSeenRef.current))) {
        accountSeenRef.current = a;
        setAccountSeen(a);
      }
      if (rec.thread && !hasThreadRef.current) {
        hasThreadRef.current = true;
        setThreadKnown(true);
      }
    };
    const t = window.setTimeout(adopt, 0);
    const onStorage = (e: StorageEvent) => {
      if (e.key === INBOX_KEY) adopt();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  /* Signed-in customers: their ongoing thread is the dashboard one, which this
     widget never polls. The navbar already polls its unread count for them
     (and only for them), so this adds no tick of its own: when that number
     changes, one look fetches what the new reply says. Zero needs no request. */
  useEffect(() => {
    const onCount = (n: number) => {
      if (n === accountCountRef.current) return;
      accountCountRef.current = n;
      if (n <= 0) {
        applyAccount({ unread: 0, latest: null });
        return;
      }
      // A failed look is forgotten, so the navbar's next tick tries again.
      void checkInbox(true).then((ok) => {
        if (!ok && accountCountRef.current === n) accountCountRef.current = null;
      });
    };
    // The navbar may have published before this mounted.
    const t = window.setTimeout(() => {
      const n = peekUnreadCount();
      if (n !== null) onCount(n);
    }, 0);
    const onUnread = (e: Event) => {
      const n = (e as CustomEvent<number>).detail;
      if (typeof n === "number") onCount(n);
    };
    window.addEventListener(UNREAD_EVENT, onUnread);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(UNREAD_EVENT, onUnread);
    };
  }, [applyAccount, checkInbox]);

  // Full screen on a phone: page locked, panel kept above the keyboard.
  usePhoneFullScreen(open, 640);

  // Keep the latest message in view (also while the greeting types itself out).
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  // Auto-open once after the visitor has spent ~5s on the site — unless they've
  // already opened it themselves. Guarded per session so it doesn't re-pop.
  // Never on a phone: there the panel is the whole screen, and taking over
  // the page someone came to read is an interstitial, not an invitation.
  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) return;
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
      openRef.current = true;
      markThreadSeen();
      acknowledgeAccount();
      setOpen(true);
    }, 5000);
    return () => clearTimeout(timer);
  }, [markThreadSeen, acknowledgeAccount]);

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
      claimThread();
      /* The automatic acknowledgement is written before /start answers. Fetch
         it now, while the chat is open, so it is read here rather than waiting
         for the next tick and popping up as "new" if the visitor closes first. */
      void checkInbox(false);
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
        // A reply merged while this was in flight may already be newer.
        if (
          !newestRef.current ||
          movesPast(seenPointOf(data.message), seenPointOf(newestRef.current))
        ) {
          newestRef.current = data.message;
        }
        claimThread();
        if (openRef.current) markThreadSeen();
        // Same for an acknowledgement this send may have triggered.
        void checkInbox(false);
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

  /* Unread replies, from this widget's thread and (signed in) the dashboard
     one. The account side comes from the server with this device's own thread
     left out, so one reply is never counted twice. */
  const shopUnseen = unseenFromShop(messages, seen);
  const accountUnseen = accountUnseenCount(account, accountSeen);
  const totalUnseen = shopUnseen.length + accountUnseen;
  const latestShop = shopUnseen.length
    ? shopUnseen[shopUnseen.length - 1]
    : null;
  /* The pop-up shows the newest unread reply, whichever thread it is in. */
  const notice = newestOf<Notice>(
    latestShop ? { message: latestShop, source: "thread" } : null,
    accountUnseen > 0 && account?.latest
      ? { message: account.latest, source: "account" }
      : null,
  );
  const noticeDismissed = Boolean(
    notice && dismissed && !isNewer(seenPointOf(notice.message), dismissed),
  );
  /* Wanted, as opposed to on screen: the install banner is asked to step
     aside on "wanted", and the card waits for it to have gone — see
     chat-notice-signal for why the two must not be the same flag. */
  const noticeWanted =
    notice !== null &&
    !noticeDismissed &&
    !open &&
    !cartOpen &&
    !dashboardChatOpen;
  const showNotice = noticeWanted && !dragging && !bannerUp;
  /* The teaser invites a first message; a reply waiting outranks it. */
  const showTeaser =
    teaser && !bannerUp && !dragging && !noticeWanted && totalUnseen === 0;
  /* Read out once per new reply. The card is not a live region itself — see
     LauncherNotice — so this text is the announcement. */
  const announcement =
    notice && !noticeDismissed && !dashboardChatOpen
      ? `New message from Bourbon & Oak: ${noticeText(notice.message)}`
      : "";
  /* A bubble dragged into the top half of the screen has its card hang
     downwards, or a three-line reply would run off the top. */
  const vertical: "top" | "bottom" =
    position && position.y + LAUNCHER_SIZE / 2 < window.innerHeight / 2
      ? "top"
      : "bottom";

  useEffect(() => {
    setChatNoticeOpen(noticeWanted);
  }, [noticeWanted]);
  useEffect(() => () => setChatNoticeOpen(false), []);

  useUnreadTitle(open || dashboardChatOpen ? 0 : totalUnseen);

  /* Suppressed while a reply is already waiting: the unread badge is the
     stronger signal, and "ask us" would be the wrong sentence to put next to
     an answer someone has not read yet. */
  useEffect(() => {
    /* Never both at once. While the banner is up the timer does not even
       start; the teaser is hidden at render rather than switched off here,
       which keeps this effect free of a direct setState. */
    if (open || totalUnseen > 0 || bannerUp) return;
    try {
      if (localStorage.getItem(TEASER_SEEN_KEY) === "true") return;
    } catch {
      // Private mode or blocked storage: show it, just do not remember it.
    }
    const t = window.setTimeout(() => setTeaser(true), TEASER_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [open, totalUnseen, bannerUp]);

  const dismissTeaser = () => {
    setTeaser(false);
    try {
      localStorage.setItem(TEASER_SEEN_KEY, "true");
    } catch {
      // Nothing to do — it returns next visit, which is acceptable.
    }
  };

  const openChat = () => {
    userInteractedRef.current = true;
    dismissTeaser();
    openRef.current = true;
    markThreadSeen();
    acknowledgeAccount();
    setOpen(true);
  };

  const openWidget = () => {
    // Carrying the bubble across the page ends in a click on it. That is not a
    // request to open the chat.
    if (consumeDrag()) return;
    openChat();
  };

  const closeWidget = () => {
    userInteractedRef.current = true;
    markThreadSeen();
    openRef.current = false;
    setOpen(false);
  };

  /* On /account already, a client push to the same page would not switch the
     dashboard to its Messages tab (it reads ?chat=1 when it first renders),
     so that one case takes a full load. */
  const goToAccountChat = () => {
    acknowledgeAccount();
    if (openRef.current) closeWidget();
    if (pathname?.startsWith("/account")) {
      window.location.assign(ACCOUNT_CHAT_URL);
    } else {
      router.push(ACCOUNT_CHAT_URL);
    }
  };

  const replyToNotice = () => {
    if (notice?.source === "account") goToAccountChat();
    else openChat();
  };

  /* Waves the card away. The badge stays: the reply is still unread. A newer
     reply brings the card back. */
  const dismissNotice = () => {
    if (!notice) return;
    const point = seenPointOf(notice.message);
    setDismissed(point);
    writeInbox({ dismissed: point });
  };

  // Stand down entirely while the dashboard is showing the same conversation.
  if (dashboardChatOpen) return null;

  return (
    <>
      {/* Always mounted, so a change to its text is announced: a live region
          that appears with its text already inside is skipped by some screen
          readers. Empty until a reply is waiting. */}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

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
          {/* A reply from the shop, hung off the same side as the teaser and
              in its place: keyed by message so a newer reply pops in again. */}
          {showNotice && notice && (
            <LauncherNotice
              key={notice.message.id}
              side={side}
              vertical={vertical}
              text={noticeText(notice.message)}
              count={totalUnseen}
              actionLabel="Reply"
              onOpen={replyToNotice}
              onDismiss={dismissNotice}
            />
          )}

          {showTeaser && (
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
              totalUnseen > 0
                ? `Open chat, ${totalUnseen} new ${totalUnseen === 1 ? "message" : "messages"}`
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
            {totalUnseen > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold tabular-nums text-white ring-2 ring-bourbon-deep animate-pulse-badge"
              >
                {totalUnseen > 9 ? "9+" : totalUnseen}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Chat panel */}
      {open && (
        <div
          /* On a phone the panel is the whole screen, as in a messaging app:
             header pinned, messages scrolling, composer pinned at the bottom.
             From sm up it is a card that opens on the side the bubble was
             left on, so it does not fly across the screen from the control
             that summoned it, and sits above the cart bar. */
          className={`fixed z-[90] flex flex-col overflow-hidden bg-bourbon-dark max-sm:inset-x-0 max-sm:top-[var(--vv-top,0px)] max-sm:h-[var(--vv-height,100dvh)] sm:bottom-[calc(1.25rem+var(--cart-bar-h,0px))] sm:h-[min(34rem,calc(100vh-2.5rem-var(--cart-bar-h,0px)))] sm:w-[min(24rem,calc(100vw-2.5rem))] sm:rounded-xl sm:border sm:border-bourbon-gold/30 sm:shadow-2xl sm:shadow-black/40 ${
            side === "left" ? "sm:left-5" : "sm:right-5"
          }`}
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between bg-bourbon-deep px-4 py-3 max-sm:pt-[max(0.75rem,env(safe-area-inset-top))]">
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

          {/* A signed-in customer's replies live in their dashboard thread,
              which this panel does not show. Say so, and link there, rather
              than open on a thread that has nothing new in it. */}
          {account && account.unread > 0 && (
            <div className="flex items-center justify-between gap-3 border-b border-bourbon-gold/15 bg-bourbon-deep/60 px-4 py-2">
              <p className="text-[12px] leading-snug text-bourbon-cream/75">
                {account.unread === 1
                  ? "1 unread reply"
                  : `${account.unread > 9 ? "9+" : account.unread} unread replies`}{" "}
                on your account
              </p>
              <button
                type="button"
                onClick={goToAccountChat}
                className="shrink-0 cursor-pointer text-[12px] font-semibold text-bourbon-gold transition-colors hover:text-bourbon-cream"
              >
                Open messages
              </button>
            </div>
          )}

          {/* Messages */}
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4"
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
                <Bubble
                  key={m.id}
                  sender={m.sender}
                  /* Only once it is saved: an optimistic echo has no real
                     time to compare and has not reached us yet. */
                  ticks={
                    m.sender !== "VISITOR" || isLocalId(m.id)
                      ? null
                      : adminReadAt && new Date(adminReadAt).getTime() >= new Date(m.createdAt).getTime()
                        ? "read"
                        : "sent"
                  }
                  /* A bare photo, voice note or document has no text, and
                     used to render as an empty bubble. */
                  body={m.body.trim() ? m.body : noticeText(m)}
                />
              ))
            )}
          </div>

          {/* Composer */}
          <div className="shrink-0 border-t border-bourbon-gold/15 bg-bourbon-dark p-3 max-sm:pb-[max(0.75rem,var(--kb-safe-bottom,env(safe-area-inset-bottom)))]">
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
  ticks = null,
}: {
  sender: "VISITOR" | "ADMIN";
  body: string;
  /** The visitor's own messages only: sent (one tick) or read (two, blue). */
  ticks?: "sent" | "read" | null;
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
        {ticks && (
          <span
            title={ticks === "read" ? "Read by Bourbon & Oak" : "Sent"}
            aria-label={ticks === "read" ? "Read by Bourbon & Oak" : "Sent"}
            className={`float-right -mb-0.5 ml-2 mt-1.5 ${ticks === "read" ? "text-blue-800" : "text-bourbon-deep/55"}`}
          >
            <svg className="h-3.5 w-3.5" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M1 7.5l3.6 3.6L11.5 4" />
              {ticks === "read" && (
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.6 10.6l1 1L18.5 2" />
              )}
            </svg>
          </span>
        )}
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
