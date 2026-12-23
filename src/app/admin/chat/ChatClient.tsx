"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import InvoiceCard from "@/components/InvoiceCard";
import ChatAvatar from "@/components/ChatAvatar";
import ChatReachBadges from "@/components/chat/ChatReachBadges";
import PaymentGuideButton from "./PaymentGuideButton";
import type { ChatReach } from "@/lib/chat-reach";
import {
  ComposerBanner,
  FileCard,
  jumpToMessage,
  Linkified,
  previewOf,
  ReplyQuote,
  type ChatFile,
  type ReplyRef,
} from "@/components/chat/MessageContent";
import {
  ConfirmDelete,
  CopyIcon,
  copyMessageText,
  EditIcon,
  MessageRow,
  ReplyIcon,
  TrashIcon,
  type MessageAction,
} from "@/components/chat/MessageActions";
import { CHAT_DOCUMENT_ACCEPT, documentTypeFor, MAX_CHAT_DOCUMENT_BYTES } from "@/lib/chat-files";
import { ADMIN_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";
import { usePhoneFullScreen } from "@/lib/use-phone-full-screen";
import {
  LIVE_SAFETY_POLL_MS,
  useCoalesced,
  useExpiringFlag,
  useRealtime,
} from "@/lib/use-realtime";
import { ADMIN_CHANNEL, conversationChannel, type ChatChanged } from "@/lib/realtime-channels";

/* The fallback pace, for when Pusher is not connected. Live, the list and the
   open thread are fetched when something is announced, and these timers only
   run a slow safety check (LIVE_SAFETY_POLL_MS). */
const LIST_POLL_MS = 4000;
const THREAD_POLL_MS = 3000;
/* The server's typing window (6s) plus a little: dots shown on an
   announcement go out this long after the last one. */
const TYPING_SHOWN_MS = 6_500;
/* The 3s poll only fetches what is new. Every this-many polls it reloads the
   whole thread instead, so a message the customer edited or deleted stops
   showing its old self, and document links (signed for 15 minutes) stay
   fresh on a thread left open all afternoon. */
const FULL_SYNC_EVERY = 10;
/* Vercel refuses request bodies over 4.5MB before the route runs. */
const MAX_UPLOAD_BYTES = Math.round(4.4 * 1024 * 1024);
/** Matches TYPING_PING_THROTTLE_MS on the server side. */
const TYPING_PING_MS = 2500;
/* Mirror lib/emails/chatEmail.ts, which the email route enforces. Not
   imported: that module pulls in the whole locations table for its footer. */
const EMAIL_SUBJECT_MAX = 150;
const EMAIL_BODY_MAX = 5000;
const EMAIL_DEFAULT_SUBJECT = "A message from Bourbon & Oak";

/** Where the thread's address came from — see api/admin/chat/[id]/email/recipient. */
type EmailSource = "account" | "order" | "visitor";

interface ConversationSummary {
  id: string;
  lastMessageAt: string;
  lastMessageFrom: "VISITOR" | "ADMIN";
  adminUnread: number;
  preview: string;
  /** Set once the person has identified themselves; null for a bare device. */
  email: string | null;
  name: string | null;
  codename: string;
  location: string | null;
  countryCode: string | null;
  /** App installed, and whether a reply pings them right away. */
  reach: ChatReach;
}

interface ChatMessage {
  id: string;
  body: string;
  sender: "VISITOR" | "ADMIN";
  createdAt: string;
  kind?: "TEXT" | "IMAGE" | "VOICE";
  /** Signed and short-lived — never a permanent URL. */
  mediaUrl?: string | null;
  mediaDurationMs?: number | null;
  /** Present when this message delivered an invoice. Rendered as a card. */
  invoice?: { number: string; total: string; status: string } | null;
  file?: ChatFile | null;
  replyTo?: ReplyRef | null;
  edited?: boolean;
  /** A payment guide picture — shown whole, never cropped. */
  guide?: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export default function ChatClient({ vapidPublicKey }: { vapidPublicKey: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // The URL is the source of truth for the open thread (?c=<id>), so a push
  // notification click (which navigates here) opens the right conversation.
  const activeId = searchParams.get("c");

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [notifyState, setNotifyState] = useState<
    "idle" | "enabling" | "on" | "error"
  >("idle");

  const loadList = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/chat", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { conversations: ConversationSummary[] };
      setConversations(data.conversations);
    } catch {
      /* ignore — try again next tick */
    }
  }, []);

  /* Any change to any conversation is announced on the admin channel: the
     list is fetched then, coalesced so a message and the read it causes are
     one fetch. */
  const onInboxAnnounced = useCoalesced(() => void loadList());
  const listLive = useRealtime([ADMIN_CHANNEL], onInboxAnnounced);

  // Poll the inbox list: the fallback pace, or a slow safety check while live.
  useEffect(() => {
    const run = async () => {
      // A tab nobody is at, hidden or left open, stops asking.
      if (!isSomeoneHere(ADMIN_IDLE_MS)) return;
      await loadList();
    };
    run();
    const timer = setInterval(run, listLive ? LIVE_SAFETY_POLL_MS : LIST_POLL_MS);
    const stopReturn = onReturn(() => void loadList(), ADMIN_IDLE_MS);
    return () => {
      clearInterval(timer);
      stopReturn();
    };
  }, [loadList, listLive]);

  /* Pushed, not replaced: on a phone the list and the thread are two screens,
     and the hardware Back button should return to the list rather than leave
     the admin entirely. On desktop both panes are visible and this is just a
     selection. */
  const openConversation = (id: string) => {
    router.push(`/admin/chat?c=${id}`, { scroll: false });
  };

  const closeConversation = () => {
    router.push("/admin/chat", { scroll: false });
  };

  /* Below lg an open thread is the whole screen: the page behind it locked,
     and the thread kept above the keyboard. */
  usePhoneFullScreen(Boolean(activeId), 1024);

  const enableNotifications = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !vapidPublicKey) {
      setNotifyState("error");
      return;
    }
    setNotifyState("enabling");
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration("/")) ??
        (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
      await navigator.serviceWorker.ready;

      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNotifyState("error");
        return;
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
        });
      }

      const json = sub.toJSON();
      const res = await fetch("/api/admin/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: json.endpoint,
          keys: json.keys,
          userAgent: navigator.userAgent,
        }),
      });
      setNotifyState(res.ok ? "on" : "error");
    } catch {
      setNotifyState("error");
    }
  };

  return (
    <div>
      {/* Page furniture stands down on a phone once a conversation is open —
          the thread is the screen at that point, and the editor plus the
          notification button were eating the top third of it. Both panes are
          on screen together from lg up, so it stays put there. */}
      <div className={activeId ? "hidden lg:block" : "block"}>
        <header className="mb-6">
          <p className="text-bourbon-gold text-xs tracking-[0.3em] uppercase mb-2">
            Conversations
          </p>
          <h1 className="font-[family-name:var(--font-playfair)] text-3xl sm:text-4xl font-bold text-bourbon-deep">
            Live Chat
          </h1>
          <p className="text-sm text-bourbon-stone mt-2">
            Reply to visitors in real time. Enable notifications to get pinged
            on this device.
          </p>
        </header>
        <GreetingEditor />
      </div>

      <div className={`mb-4 ${activeId ? "hidden lg:block" : "block"}`}>
        <button
          onClick={enableNotifications}
          disabled={notifyState === "enabling" || notifyState === "on"}
          className="inline-flex items-center gap-2 rounded-lg bg-bourbon-deep px-4 py-2 text-sm font-medium text-bourbon-cream hover:bg-bourbon-deep/90 disabled:opacity-60 cursor-pointer disabled:cursor-default"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          {notifyState === "on"
            ? "Notifications enabled ✓"
            : notifyState === "enabling"
              ? "Enabling…"
              : "Enable notifications on this device"}
        </button>
        {notifyState === "error" && (
          <p className="mt-2 text-xs text-red-600">
            Couldn&apos;t enable notifications. Allow them in your browser, then try again.
          </p>
        )}
      </div>

      <div
        className={`grid min-h-[26rem] grid-cols-1 gap-4 lg:h-[calc(100vh-16rem)] lg:grid-cols-[20rem_1fr] ${
          activeId ? "h-[calc(100dvh-9rem)]" : "h-[calc(100dvh-20rem)]"
        }`}
      >
        {/* Inbox */}
        <aside
          className={`[scrollbar-width:none] [&::-webkit-scrollbar]:hidden overflow-y-auto border border-bourbon-deep/10 bg-white ${
            activeId ? "hidden lg:block" : "block"
          }`}
        >
          {conversations.length === 0 ? (
            <p className="p-6 text-sm text-bourbon-stone">
              No conversations yet. They appear here the moment someone writes
              in from the storefront.
            </p>
          ) : (
            <ul className="divide-y divide-bourbon-deep/5">
              {conversations.map((c) => (
                <li key={c.id}>
                  <button
                    onClick={() => openConversation(c.id)}
                    /* A gold rail on the active row rather than a tinted
                       background: the tint had to be strong enough to see,
                       which made the row louder than the thread beside it. */
                    className={`relative flex w-full items-start gap-3 py-3 pl-4 pr-3 text-left transition-colors ${
                      activeId === c.id
                        ? "bg-bourbon-gold/[0.07]"
                        : "hover:bg-bourbon-deep/[0.03]"
                    }`}
                  >
                    {activeId === c.id && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0 w-[3px] bg-bourbon-gold"
                      />
                    )}

                    <ChatAvatar
                      name={c.name || c.email || c.codename}
                      seed={c.email || c.codename}
                      countryCode={c.countryCode}
                      location={c.location}
                    />

                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span
                          className={`min-w-0 truncate text-sm ${
                            c.adminUnread > 0
                              ? "font-semibold text-bourbon-deep"
                              : "font-medium text-bourbon-deep/90"
                          }`}
                        >
                          {c.name || c.email || c.codename}
                        </span>
                        <ChatReachBadges reach={c.reach} variant="compact" />
                        {c.adminUnread > 0 && (
                          /* Gold, not a red alert. Nothing here is an error —
                             it is somebody waiting, and red was the only
                             colour on the page that belonged to no one. */
                          <span className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-bourbon-gold px-1.5 text-[11px] font-bold tabular-nums text-bourbon-deep">
                            {c.adminUnread}
                          </span>
                        )}
                      </span>

                      {/* The address when the first line used a name, the
                          codename when it used an address, plus where they
                          are. Never repeats what is already above it. */}
                      <span className="mt-0.5 block truncate text-[11px] text-bourbon-deep/45">
                        {[
                          c.name && c.email ? c.email : null,
                          c.name || c.email ? c.codename : null,
                          c.location,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>

                      <span
                        className={`mt-1 block truncate text-xs ${
                          c.adminUnread > 0
                            ? "text-bourbon-deep/75"
                            : "text-bourbon-deep/50"
                        }`}
                      >
                        {c.lastMessageFrom === "ADMIN" && (
                          <span className="text-bourbon-deep/40">You: </span>
                        )}
                        {c.preview || "…"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Thread — keyed so switching conversations remounts with fresh state.
            Below lg an open thread leaves the page and fills the screen, the
            way a messaging app does: identity bar pinned at the top, only the
            messages scroll, composer pinned at the bottom. */}
        <section
          className={`flex-col overflow-hidden rounded-xl border border-bourbon-deep/10 bg-white ${
            activeId
              ? "flex max-lg:fixed max-lg:inset-x-0 max-lg:top-[var(--vv-top,0px)] max-lg:h-[var(--vv-height,100dvh)] max-lg:z-[60] max-lg:rounded-none max-lg:border-0"
              : "hidden lg:flex"
          }`}
        >
          {activeId ? (
            <Thread
              key={activeId}
              conversationId={activeId}
              onActivity={loadList}
              onBack={closeConversation}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center border border-bourbon-gold/40 text-bourbon-gold"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 20l1.8-5.1A7.5 7.5 0 1 1 20 11.5Z" />
                </svg>
              </span>
              <p className="font-[family-name:var(--font-playfair)] text-lg font-bold text-bourbon-deep">
                Pick a conversation
              </p>
              <p className="max-w-xs text-sm text-bourbon-stone">
                Choose someone on the left to read their thread and reply.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function GreetingEditor() {
  const [value, setValue] = useState("");
  const [autoReply, setAutoReply] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch("/api/admin/chat/greeting", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { greeting?: string; autoReply?: string };
        setValue(data.greeting ?? "");
        setAutoReply(data.autoReply ?? "");
      } catch {
        /* ignore */
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async () => {
    const text = value.trim();
    if (!text || saving) return;
    setSaving(true);
    setSaved(false);
    try {
      const res = await fetch("/api/admin/chat/greeting", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ greeting: text, autoReply: autoReply.trim() }),
      });
      if (res.ok) setSaved(true);
    } catch {
      /* ignore */
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-4 rounded-xl border border-bourbon-deep/10 bg-white">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <span className="text-sm font-medium text-bourbon-deep">
          Chat messages
        </span>
        <svg
          className={`h-4 w-4 text-bourbon-deep/50 transition-transform ${open ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open && (
        <div className="border-t border-bourbon-deep/10 p-4">
          <p className="mb-2 text-xs font-medium text-bourbon-deep">Opening line</p>
          <p className="mb-2 text-xs text-bourbon-deep/55">
            Shown under &ldquo;Start the conversation&rdquo; before anyone has
            typed. Not a message — nothing is sent.
          </p>
          <textarea
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setSaved(false);
            }}
            rows={3}
            maxLength={500}
            className="w-full resize-none rounded-lg border border-bourbon-deep/15 bg-white px-3 py-2 text-sm text-bourbon-deep focus:border-bourbon-gold focus:outline-none"
          />
          <p className="mt-4 mb-2 text-xs font-medium text-bourbon-deep">
            Automatic first reply
          </p>
          <p className="mb-2 text-xs text-bourbon-deep/55">
            Posted into the thread once, straight after someone&rsquo;s first
            message, so they know it landed. Never sent again, and never after
            you have replied yourself. Leave empty to send nothing.
          </p>
          <textarea
            value={autoReply}
            onChange={(e) => {
              setAutoReply(e.target.value);
              setSaved(false);
            }}
            rows={3}
            maxLength={500}
            placeholder="Leave empty to send no automatic reply"
            className="w-full resize-none rounded-lg border border-bourbon-deep/15 bg-white px-3 py-2 text-sm text-bourbon-deep focus:border-bourbon-gold focus:outline-none"
          />

          <div className="mt-3 flex items-center gap-3">
            <button
              onClick={save}
              disabled={!value.trim() || saving}
              className="rounded-lg bg-bourbon-gold px-4 py-2 text-sm font-medium text-bourbon-deep hover:bg-bourbon-amber disabled:opacity-50 cursor-pointer disabled:cursor-default"
            >
              {saving ? "Saving…" : "Save"}
            </button>
            {saved && <span className="text-sm text-green-600">Saved ✓</span>}
            <span className="ml-auto text-xs text-bourbon-deep/40">
              {value.length}/500 · {autoReply.length}/500
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function Thread({
  conversationId,
  onActivity,
  onBack,
}: {
  conversationId: string;
  onActivity: () => void;
  /** Returns to the list. Only rendered below lg, where they are two screens. */
  onBack: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  /* Who you are talking to. Shown above the thread so you never have to guess
     from the message body which customer this is. */
  const [who, setWho] = useState<{
    email: string | null;
    emailSource: EmailSource | null;
    name: string | null;
    codename: string | null;
  }>({ email: null, emailSource: null, name: null, codename: null });
  /* When the customer last opened this thread. Anything you sent before it
     has been read — that is the second tick. */
  const [readAt, setReadAt] = useState<string | null>(null);
  /* Is the customer at their screen, and are they typing right now. Both are
     polled stamps, not a socket — see lib/chat-presence. Only ever shown to
     the operator. */
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerTyping, setPeerTyping] = useExpiringFlag(TYPING_SHOWN_MS);
  const [uploadError, setUploadError] = useState<string | null>(null);
  /* Throttles the typing ping. One write per keystroke would be absurd, so a
     stamp is refreshed at most this often and read against a wider window. */
  const lastTypingPingRef = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  /* WhatsApp-style actions: swipe right to reply, swipe left to delete, long
     press (phone) or the arrow on a bubble (computer) for Reply / Copy / Edit /
     Delete. A plain tap on a bubble does nothing — it used to open Delete. */
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  /* Whatever was half-typed when an edit began, put back when it ends. */
  const [draftBeforeEdit, setDraftBeforeEdit] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  // Starting a reply or an edit puts the cursor where the words go.
  useEffect(() => {
    if (replyTo || editing) textRef.current?.focus();
  }, [replyTo, editing]);
  const pollCountRef = useRef(0);
  const lastIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  /* Email to this person, outside the chat. The draft lives here rather than
     in the composer so that closing it — Escape, a tap on the backdrop, a
     failed send — never throws away what was typed. Only a send that went
     out clears it. */
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [emailSending, setEmailSending] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  /* One line under the identity bar: "Email sent to …", or why the button
     did nothing. A tooltip alone explains nothing on a phone. */
  const [notice, setNotice] = useState<{ tone: "ok" | "info"; text: string } | null>(null);
  const noticeTimerRef = useRef<number | undefined>(undefined);
  const emailButtonRef = useRef<HTMLButtonElement>(null);
  /* Blocked from the whole storefront: this device, their email and the IP
     they were last seen on. See lib/blocking. */
  const [blocked, setBlocked] = useState(false);
  /* Installed app and instant delivery. Null until the first full load, so
     the header does not claim "no app" before it has asked. */
  const [reach, setReach] = useState<ChatReach | null>(null);
  const [confirmingBlock, setConfirmingBlock] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  useEffect(() => {
    const timer = noticeTimerRef;
    return () => window.clearTimeout(timer.current);
  }, []);

  // Full load on mount (component is keyed by conversationId).
  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        const res = await fetch(`/api/admin/chat/${conversationId}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          messages: ChatMessage[];
          email?: string | null;
          emailSource?: EmailSource | null;
          name?: string | null;
          codename?: string | null;
          blocked?: boolean;
          reach?: ChatReach | null;
          customerLastReadAt?: string | null;
          peerOnline?: boolean;
          peerTyping?: boolean;
        };
        setMessages(data.messages);
        setBlocked(Boolean(data.blocked));
        setReach(data.reach ?? null);
        setPeerOnline(Boolean(data.peerOnline));
        setPeerTyping(Boolean(data.peerTyping));
        setWho({
          email: data.email ?? null,
          emailSource: data.emailSource ?? null,
          name: data.name ?? null,
          codename: data.codename ?? null,
        });
        setReadAt(data.customerLastReadAt ?? null);
        lastIdRef.current = data.messages.at(-1)?.id ?? null;
        onActivity(); // refresh list (clears unread badge)
      } catch {
        /* ignore */
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [conversationId, onActivity, setPeerTyping]);

  /* This thread's channel. An announcement fetches what is new (or the whole
     thread, for an edit or a delete); the timer drops to a slow safety check
     that re-reads everything. Not gated on someone being at the screen: the
     socket is open anyway, and an announcement is one fetch. */
  const threadRunRef = useRef<((forceFull: boolean) => void) | null>(null);
  const announcedFullRef = useRef(false);
  const onThreadAnnounced = useCoalesced(() => {
    const full = announcedFullRef.current;
    announcedFullRef.current = false;
    threadRunRef.current?.(full);
  });
  const threadLive = useRealtime([conversationChannel(conversationId)], (_event, data) => {
    if ((data as ChatChanged | null)?.full) announcedFullRef.current = true;
    onThreadAnnounced();
  });

  // Incrementally poll for new messages.
  useEffect(() => {
    const run = async (forceFull = false, gated = true) => {
      if (gated && !isSomeoneHere(ADMIN_IDLE_MS)) return;
      try {
        pollCountRef.current += 1;
        /* Live, the timer is the safety check and always re-reads the whole
           thread; the fallback 3s tick does so every FULL_SYNC_EVERY. */
        const full =
          forceFull || (gated && threadLive) || pollCountRef.current % FULL_SYNC_EVERY === 0;
        const after = full ? null : lastIdRef.current;
        const url = after
          ? `/api/admin/chat/${conversationId}?after=${after}`
          : `/api/admin/chat/${conversationId}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          messages: ChatMessage[];
          email?: string | null;
          emailSource?: EmailSource | null;
          blocked?: boolean;
          reach?: ChatReach | null;
          peerOnline?: boolean;
          peerTyping?: boolean;
          customerLastReadAt?: string | null;
        };
        // Only full loads carry it; a block made elsewhere shows up here.
        if (data.blocked !== undefined) setBlocked(data.blocked);
        /* Same cadence: installing the app or turning notifications on
           mid-conversation shows up without reopening the thread. */
        if (data.reach !== undefined) setReach(data.reach);
        /* Presence rides the message poll rather than a timer of its own —
           it is the same 3s tick and the same row, so a second request would
           buy nothing. */
        setPeerOnline(Boolean(data.peerOnline));
        setPeerTyping(Boolean(data.peerTyping));
        if (data.customerLastReadAt !== undefined) {
          setReadAt(data.customerLastReadAt);
        }
        if (!after) {
          // Full sync: the server's list is the truth, bar a reply still in flight.
          setMessages((prev) => [...data.messages, ...prev.filter((m) => m.id.startsWith("local-"))]);
          lastIdRef.current = data.messages.at(-1)?.id ?? null;
          /* An address given mid-conversation (the widget's email step, the
             newsletter form) turns the Email button on without reopening. */
          if (data.email !== undefined) {
            setWho((w) =>
              w.email === (data.email ?? null) && w.emailSource === (data.emailSource ?? null)
                ? w
                : { ...w, email: data.email ?? null, emailSource: data.emailSource ?? null },
            );
          }
        } else if (data.messages?.length) {
          setMessages((prev) => {
            const seen = new Set(prev.map((m) => m.id));
            const fresh = data.messages.filter((m) => !seen.has(m.id));
            return fresh.length ? [...prev, ...fresh] : prev;
          });
          lastIdRef.current = data.messages.at(-1)?.id ?? after;
        }
      } catch {
        /* ignore */
      }
    };
    threadRunRef.current = (forceFull) => void run(forceFull, false);
    const timer = setInterval(() => void run(), threadLive ? LIVE_SAFETY_POLL_MS : THREAD_POLL_MS);
    const stopReturn = onReturn(() => void run(), ADMIN_IDLE_MS);
    return () => {
      threadRunRef.current = null;
      clearInterval(timer);
      stopReturn();
    };
  }, [conversationId, threadLive, setPeerTyping]);

  // Keep the latest message in view.
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  /* Tell the customer we are typing. Fire-and-forget and throttled — the
     stamp is read against a window wide enough that one ping every couple of
     seconds keeps the dots up without a write per keystroke. */
  const pingTyping = () => {
    const now = Date.now();
    if (now - lastTypingPingRef.current < TYPING_PING_MS) return;
    lastTypingPingRef.current = now;
    void fetch(`/api/admin/chat/${conversationId}`, { method: "PATCH" }).catch(
      () => {
        /* cosmetic — a dropped ping just means no dots for a beat */
      },
    );
  };

  const sendFile = async (file: File) => {
    if (sending) return;
    const isMedia = file.type.startsWith("image/") || file.type.startsWith("audio/");
    if (!isMedia && !documentTypeFor(file.name, file.type)) {
      setUploadError("Send a photo, a voice note, or a PDF, Word, Excel, CSV or text file.");
      return;
    }
    const cap = isMedia ? MAX_UPLOAD_BYTES : MAX_CHAT_DOCUMENT_BYTES;
    if (file.size > cap) {
      setUploadError(`That file is too large to send here (max ${Math.floor(cap / 1024 / 1024)}MB).`);
      return;
    }
    setSending(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (draft.trim()) fd.append("message", draft.trim());
      if (replyTo) fd.append("replyToId", replyTo.id);
      const res = await fetch(`/api/admin/chat/${conversationId}`, {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok) {
        setUploadError(data.error ?? "Could not send that file.");
        return;
      }
      setUploadError(null);
      setDraft("");
      setReplyTo(null);
      if (data.message) {
        setMessages((prev) => [...prev, data.message!]);
        lastIdRef.current = data.message.id;
      }
      onActivity();
    } catch {
      setUploadError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const reply = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    if (editing) {
      await saveEdit(editing, text);
      return;
    }
    setSending(true);
    setDraft("");
    const quoting = replyTo;
    setReplyTo(null);

    const optimistic: ChatMessage = {
      id: `local-${messages.length}`,
      body: text,
      sender: "ADMIN",
      createdAt: new Date(0).toISOString(),
      replyTo: quoting
        ? { id: quoting.id, sender: quoting.sender, text: previewOf(quoting), deleted: false }
        : null,
    };
    setMessages((prev) => [...prev, optimistic]);

    try {
      const res = await fetch(`/api/admin/chat/${conversationId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, replyToId: quoting?.id }),
      });
      if (res.ok) {
        const data = (await res.json()) as { message: ChatMessage };
        setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? data.message : m)));
        lastIdRef.current = data.message.id;
        onActivity();
      }
    } catch {
      /* keep optimistic; next poll reconciles */
    } finally {
      setSending(false);
    }
  };

  /* The inbox row names a thread by its account email only, so the header and
     the reply banners do too — opening a thread must not swap one monogram
     for another. An address from an order or the storefront is still shown,
     on the line under the name, and is what the Email button uses. */
  const accountEmail = who.emailSource === "account" ? who.email : null;
  const customerName = who.name || accountEmail || who.codename || "Customer";
  const nameOf = (sender: "VISITOR" | "ADMIN") => (sender === "ADMIN" ? "You" : customerName);

  const showNotice = (tone: "ok" | "info", text: string) => {
    window.clearTimeout(noticeTimerRef.current);
    setNotice({ tone, text });
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 6000);
  };

  const openEmail = async () => {
    if (!who.email) {
      /* They may have given one since the last sync: look once before saying
         there is none. */
      let found: { email: string | null; emailSource: EmailSource | null } | null = null;
      try {
        const res = await fetch(`/api/admin/chat/${conversationId}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { email?: string | null; emailSource?: EmailSource | null };
          found = { email: data.email ?? null, emailSource: data.emailSource ?? null };
        }
      } catch {
        /* fall through to the notice */
      }
      if (!found?.email) {
        showNotice("info", "No email address on file for this conversation yet. Ask for one in the chat.");
        return;
      }
      setWho((w) => ({ ...w, ...found }));
    }
    setEmailError(null);
    setEmailOpen(true);
  };

  /* Not while a send is in flight: the result would land on a closed
     composer and a failure would go unseen. */
  const closeEmail = useCallback(() => {
    if (emailSending) return;
    setEmailOpen(false);
    emailButtonRef.current?.focus();
  }, [emailSending]);

  const sendEmailNow = async () => {
    if (!emailBody.trim() || emailSending) return;
    setEmailSending(true);
    setEmailError(null);
    try {
      /* No address in the request: the route resolves it from the thread. */
      const res = await fetch(`/api/admin/chat/${conversationId}/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: emailSubject, body: emailBody }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        to?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setEmailError(
          res.status === 401
            ? "Your admin session has ended, so the email was not sent. Sign in again in another tab, then press Send."
            : (data.error ?? "The email was not sent. Please try again."),
        );
        return;
      }
      setEmailSubject("");
      setEmailBody("");
      setEmailOpen(false);
      showNotice("ok", `Email sent to ${data.to ?? who.email}`);
      emailButtonRef.current?.focus();
    } catch {
      setEmailError("Network error, so the email was not sent. Please try again.");
    } finally {
      setEmailSending(false);
    }
  };

  /* Block asks first; Unblock does not, since letting someone back in
     cannot hurt anyone and is the way out of a mistake. */
  const setBlock = async (block: boolean) => {
    setBlockBusy(true);
    try {
      const res = await fetch(`/api/admin/chat/${conversationId}/block`, {
        method: block ? "POST" : "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        emails?: number;
        devices?: number;
        ips?: string[];
        skippedIp?: string | null;
      };
      if (!res.ok) {
        showNotice("info", data.error ?? `Could not ${block ? "block" : "unblock"}. Please try again.`);
        return;
      }
      setBlocked(block);
      if (!block) {
        showNotice("ok", "Unblocked. They can use the website again.");
        return;
      }
      const parts = [
        data.emails ? `${data.emails} email${data.emails === 1 ? "" : "s"}` : null,
        data.devices ? `${data.devices} device${data.devices === 1 ? "" : "s"}` : null,
        data.ips?.length ? `IP ${data.ips.join(", ")}` : null,
      ].filter(Boolean);
      showNotice(
        "ok",
        `Blocked: ${parts.join(" · ") || "this conversation"}.` +
          (data.skippedIp ? ` Their IP ${data.skippedIp} is the one you are on, so it was left out.` : ""),
      );
    } catch {
      showNotice("info", "Network error. Please try again.");
    } finally {
      setBlockBusy(false);
      setConfirmingBlock(false);
    }
  };

  function startReply(m: ChatMessage) {
    if (editing) cancelEdit();
    setReplyTo(m);
  }

  /* Editing happens in the composer, as on WhatsApp: the text moves down
     into it, and whatever was half-typed there comes back afterwards. */
  function startEdit(m: ChatMessage) {
    setReplyTo(null);
    if (!editing) setDraftBeforeEdit(draft);
    setEditing(m);
    setDraft(m.body);
  }

  function cancelEdit() {
    setEditing(null);
    setDraft(draftBeforeEdit);
    setDraftBeforeEdit("");
  }

  const saveEdit = async (m: ChatMessage, body: string) => {
    if (body === m.body) {
      cancelEdit();
      return;
    }
    setSending(true);
    setUploadError(null);
    try {
      const res = await fetch(`/api/admin/chat/${conversationId}/messages/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const j = (await res.json().catch(() => ({}))) as { message?: ChatMessage; error?: string };
      if (!res.ok || !j.message) {
        setUploadError(j.error ?? "Could not save that edit.");
        return;
      }
      setMessages((prev) => prev.map((x) => (x.id === m.id ? j.message! : x)));
      setEditing(null);
      setDraft(draftBeforeEdit);
      setDraftBeforeEdit("");
    } catch {
      setUploadError("Network error. Please try again.");
    } finally {
      setSending(false);
    }
  };

  /* Soft delete. The row leaves local state at once; the customer's next poll
     drops it too, with no tombstone. */
  const confirmDelete = async () => {
    const m = pendingDelete;
    if (!m) return;
    setDeleting(true);
    setUploadError(null);
    try {
      const res = await fetch(`/api/admin/chat/${conversationId}/messages/${m.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        setUploadError(j.error ?? "Could not delete that message.");
        return;
      }
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      if (replyTo?.id === m.id) setReplyTo(null);
      if (editing?.id === m.id) cancelEdit();
      onActivity();
    } catch {
      setUploadError("Network error. Please try again.");
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  function actionsFor(m: ChatMessage): MessageAction[] {
    // A reply still on its way has no id the server knows yet.
    if (m.id.startsWith("local-")) return [];
    const list: MessageAction[] = [
      { key: "reply", label: "Reply", icon: <ReplyIcon />, onSelect: () => startReply(m) },
    ];
    if (m.body) {
      list.push({ key: "copy", label: "Copy", icon: <CopyIcon />, onSelect: () => void copyMessageText(m.body) });
    }
    /* Only our own words are editable — see chat-moderation for why the
       customer's are not. Text only, as on WhatsApp. */
    if (m.sender === "ADMIN" && (m.kind ?? "TEXT") === "TEXT" && !m.file && !m.invoice && m.body) {
      list.push({ key: "edit", label: "Edit", icon: <EditIcon />, onSelect: () => startEdit(m) });
    }
    list.push({ key: "delete", label: "Delete", icon: <TrashIcon />, danger: true, onSelect: () => setPendingDelete(m) });
    return list;
  }

  return (
    <>
      {/* Identity bar. An email is a mailto so you can reply outside the chat
          without copying it out by hand. */}
      <div className="flex shrink-0 items-center gap-3 border-b border-bourbon-deep/10 px-4 py-3 max-lg:pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="-ml-1 shrink-0 rounded-lg p-1.5 text-bourbon-deep/60 hover:bg-bourbon-deep/5 hover:text-bourbon-deep transition-colors cursor-pointer lg:hidden"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        {/* The same monogram the inbox row shows, so opening a conversation
            does not swap one representation of a person for another. No flag
            here: `who` carries no country, and the list row already has it. */}
        <ChatAvatar
          name={who.name || accountEmail || who.codename || "Unidentified visitor"}
          seed={accountEmail || who.codename || undefined}
          size="sm"
        />
        <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-bourbon-deep">
          {who.name || accountEmail || who.codename || "Unidentified visitor"}
        </p>
        {/* Typing outranks the address: while it is up it is the only thing
            on this line that is changing, and it is the reason to wait before
            sending. The email comes back the moment they stop. */}
        {peerTyping ? (
          <p className="flex items-center gap-1.5 text-xs text-bourbon-gold">
            <span className="flex items-end gap-0.5" aria-hidden="true">
              <Dot delay="0ms" />
              <Dot delay="150ms" />
              <Dot delay="300ms" />
            </span>
            typing…
          </p>
        ) : who.email ? (
          <a
            href={`mailto:${who.email}`}
            className="truncate text-xs text-bourbon-deep/55 hover:text-bourbon-gold transition-colors"
          >
            {who.email}
          </a>
        ) : (
          <p className="text-xs text-bourbon-deep/45">
            {who.codename ? `${who.codename} · ` : ""}no email yet
          </p>
        )}
        {/* Before you send: will this land on their lock screen now, or wait
            until they next open the site. */}
        {reach && (
          <div className="mt-1">
            <ChatReachBadges reach={reach} />
          </div>
        )}
        </div>
        {/* Online is a property of the person, not of the thread, so it sits
            beside the name rather than replacing a line. Only signed-in
            customers have a session to read, so an anonymous visitor simply
            never lights up. */}
        {peerOnline && (
          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Online
          </span>
        )}
        {/* Always there, so the feature is never silently missing. With no
            address it is aria-disabled rather than disabled: it stays
            focusable and a tap says why, which a tooltip cannot on a phone. */}
        <button
          ref={emailButtonRef}
          type="button"
          onClick={() => void openEmail()}
          aria-disabled={!who.email}
          aria-haspopup={who.email ? "dialog" : undefined}
          aria-label={who.email ? `Send an email to ${who.email}` : "Send email — no email address on file yet"}
          title={who.email ? `Email ${who.email}` : "No email address on file yet"}
          className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
            who.email
              ? "cursor-pointer border-bourbon-deep/15 text-bourbon-deep/70 hover:border-bourbon-gold hover:text-bourbon-gold"
              : "cursor-not-allowed border-bourbon-deep/10 text-bourbon-deep/30"
          }`}
        >
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
            <path d="M4.5 7.5l7.5 5.5 7.5-5.5" />
          </svg>
          <span className="hidden sm:inline">Email</span>
        </button>
        <button
          type="button"
          onClick={() => (blocked ? void setBlock(false) : setConfirmingBlock(true))}
          disabled={blockBusy}
          aria-pressed={blocked}
          title={blocked ? "Blocked from the website. Click to unblock." : "Block them from the website"}
          className={`flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors disabled:opacity-60 ${
            blocked
              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
              : "border-bourbon-deep/15 text-bourbon-deep/70 hover:border-red-300 hover:text-red-600"
          }`}
        >
          <svg className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="8.5" />
            <path d="M6 6l12 12" />
          </svg>
          <span className="hidden sm:inline">{blocked ? "Unblock" : "Block"}</span>
        </button>
      </div>

      {/* Always mounted, so a screen reader hears the line when it appears. */}
      <div role="status" aria-live="polite" className="shrink-0">
        {notice && (
          <div
            className={`flex items-center gap-2 border-b px-4 py-2 text-xs ${
              notice.tone === "ok"
                ? "border-emerald-100 bg-emerald-50 text-emerald-800"
                : "border-bourbon-deep/10 bg-bourbon-gold/[0.07] text-bourbon-deep/75"
            }`}
          >
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true">
              {notice.tone === "ok" ? (
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              ) : (
                <>
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 11v5M12 8h.01" />
                </>
              )}
            </svg>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss"
              className="-mr-1 shrink-0 rounded p-1 opacity-60 hover:opacity-100 cursor-pointer"
            >
              <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        )}
      </div>

      <div ref={scrollRef} className="chat-canvas [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex-1 min-h-0 space-y-1.5 overflow-y-auto overscroll-contain p-4">
        {messages.map((m) => (
          <MessageRow
            key={m.id}
            id={m.id}
            mine={m.sender === "ADMIN"}
            actions={actionsFor(m)}
            onSwipeRight={m.id.startsWith("local-") ? undefined : () => startReply(m)}
            onSwipeLeft={m.id.startsWith("local-") ? undefined : () => setPendingDelete(m)}
            highlighted={flashId === m.id}
            widthClassName="max-w-[75%]"
            bubbleClassName={`rounded-lg px-3 py-2 text-sm leading-relaxed shadow-[0_1px_1px_rgba(12,10,9,0.12)] ${
              m.sender === "ADMIN"
                ? "rounded-br-none bg-[#FBEFC8] text-bourbon-deep"
                : "rounded-bl-none bg-white text-bourbon-deep"
            }`}
          >
              {m.replyTo && (
                <ReplyQuote
                  reply={m.replyTo}
                  name={nameOf(m.replyTo.sender)}
                  onJump={(id) => jumpToMessage(id, setFlashId)}
                />
              )}
              {m.kind === "IMAGE" && m.mediaUrl && (
                /* Plain <img>: the source is a signed, short-lived Cloudinary
                   URL, which next/image cannot cache or re-sign. */
                <a href={m.mediaUrl} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={m.mediaUrl}
                    alt={m.invoice ? `Invoice ${m.invoice.number}` : m.body || "Attachment"}
                    /* object-cover crops to fill, which beheads a portrait
                       invoice. Documents are shown whole and taller; snapshots
                       keep the old crop. */
                    className={
                      m.invoice || m.guide
                        ? "mb-1 max-h-96 w-auto rounded-lg"
                        : "mb-1 max-h-56 w-full rounded-lg object-cover"
                    }
                  />
                </a>
              )}
              {m.kind === "VOICE" && m.mediaUrl && (
                <audio src={m.mediaUrl} controls className="mb-1 w-56 max-w-full" />
              )}
              {/* Light tone: both bubbles on this surface are light (#FBEFC8
                  and white). The dark tone paints bourbon-cream text, which is
                  #FAFAF9 — white on pale yellow, about 1.1:1. */}
              {m.invoice && m.kind !== "IMAGE" && <InvoiceCard invoice={m.invoice} />}

              {m.file && <FileCard file={m.file} />}
              {m.body && <Linkified text={m.body} className="whitespace-pre-wrap break-words" />}

              {m.invoice && m.kind === "IMAGE" && (
                <InvoiceCard invoice={m.invoice} variant="link" />
              )}
              <span className="mt-0.5 flex items-center justify-end gap-1 text-[10px] tabular-nums text-bourbon-deep/50">
                {m.edited && <span className="italic">Edited</span>}
                {new Date(m.createdAt).toLocaleTimeString(undefined, {
                  hour: "numeric",
                  minute: "2-digit",
                })}
                {/* One tick sent, two once they have opened the thread. Only
                    ever here — the customer is not shown ticks on ours. */}
                {m.sender === "ADMIN" && (
                  <Ticks
                    read={Boolean(
                      readAt &&
                        new Date(readAt).getTime() >= new Date(m.createdAt).getTime(),
                    )}
                  />
                )}
              </span>

          </MessageRow>
        ))}
      </div>

      <div className="shrink-0 border-t border-bourbon-deep/10 p-3 max-lg:pb-[max(0.75rem,var(--kb-safe-bottom,env(safe-area-inset-bottom)))]">
        {uploadError && (
          <p className="mb-2 text-xs text-red-600" role="alert">
            {uploadError}
          </p>
        )}
        {replyTo && (
          <ComposerBanner
            mode="reply"
            title={replyTo.sender === "ADMIN" ? "Replying to your message" : `Replying to ${customerName}`}
            text={previewOf(replyTo)}
            onCancel={() => setReplyTo(null)}
          />
        )}
        {editing && <ComposerBanner mode="edit" title="Edit message" text={editing.body} onCancel={cancelEdit} />}
        <div className="flex items-end gap-2">
          {/* Same rules as the customer side: photos, voice notes and documents,
              stored as Cloudinary authenticated assets. */}
          <input
            ref={fileRef}
            type="file"
            accept={`image/*,audio/*,${CHAT_DOCUMENT_ACCEPT}`}
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void sendFile(f);
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={sending || Boolean(editing)}
            aria-label="Attach a file"
            title="Photo, voice note, PDF, Word, Excel, CSV or text file"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-bourbon-deep/15 text-bourbon-deep/60 hover:border-bourbon-gold hover:text-bourbon-gold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.7}
                d="M21.4 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.2-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
            </svg>
          </button>
          <PaymentGuideButton<ChatMessage>
            conversationId={conversationId}
            disabled={sending || Boolean(editing)}
            onSent={(message) => {
              setMessages((prev) => [...prev, message]);
              lastIdRef.current = message.id;
              onActivity();
            }}
          />
          <textarea
            ref={textRef}
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              pingTyping();
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                reply();
              }
              if (e.key === "Escape") {
                if (editing) cancelEdit();
                else if (replyTo) setReplyTo(null);
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder="Type your reply…"
            className="max-h-28 flex-1 resize-none rounded-lg border border-bourbon-deep/15 bg-white px-3 py-2 text-sm text-bourbon-deep placeholder:text-bourbon-deep/40 focus:border-bourbon-gold focus:outline-none"
          />
          <button
            onClick={reply}
            disabled={!draft.trim() || sending}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bourbon-gold text-bourbon-deep hover:bg-bourbon-amber disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            aria-label={editing ? "Save edit" : "Send reply"}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {editing ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12.5l4.5 4.5L19 7.5" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M13 6l6 6-6 6" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {pendingDelete && (
        <ConfirmDelete
          text="It disappears from the customer's chat too. They won't be told."
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}

      {confirmingBlock && (
        <ConfirmDelete
          title={`Block ${customerName}?`}
          text="They will not be able to open the website from this device, from the IP address they were last seen on, or with their email, until you unblock them. An IP can be shared by a household or office."
          confirmLabel="Block"
          busyLabel="Blocking…"
          busy={blockBusy}
          onCancel={() => setConfirmingBlock(false)}
          onConfirm={() => void setBlock(true)}
        />
      )}

      {emailOpen && who.email && (
        <EmailComposer
          to={who.email}
          source={who.emailSource}
          subject={emailSubject}
          body={emailBody}
          sending={emailSending}
          error={emailError}
          onSubjectChange={setEmailSubject}
          onBodyChange={setEmailBody}
          onSend={() => void sendEmailNow()}
          onClose={closeEmail}
        />
      )}
    </>
  );
}

/* None of these proves they own the mailbox: the chat's email step makes an
   account from whatever was typed. Say where it came from, nothing more. */
const SOURCE_LABEL: Record<EmailSource, string> = {
  account: "The email on their customer account",
  order: "The email on their order",
  visitor: "Given on the website",
};

/**
 * Compose an email to the person in the open thread. Full screen on a phone,
 * with Send in the top bar where the keyboard cannot cover it; a centred
 * dialog from sm up, with Send at the bottom where a desktop hand looks.
 * The draft is the thread's state, not this component's.
 */
function EmailComposer({
  to,
  source,
  subject,
  body,
  sending,
  error,
  onSubjectChange,
  onBodyChange,
  onSend,
  onClose,
}: {
  to: string;
  source: EmailSource | null;
  subject: string;
  body: string;
  sending: boolean;
  error: string | null;
  onSubjectChange: (v: string) => void;
  onBodyChange: (v: string) => void;
  onSend: () => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const canSend = Boolean(body.trim()) && !sending;
  /* Full screen below sm, and the keyboard opens at once (the body field
     takes focus): size to what is visible above it, or Safari slides the
     top bar — and Send with it — off the screen. */
  usePhoneFullScreen(true, 640);

  /* The words are what there is to write, so the cursor starts there — at
     the end, when a kept draft is reopened. The page behind holds still. */
  useEffect(() => {
    const el = bodyRef.current;
    if (el) {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    }
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  /* Escape closes (the draft survives) and Tab stays inside the dialog. On
     the window, so it holds wherever inside the page focus happens to be. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(
        panel.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), textarea:not([disabled])",
        ),
      ).filter((el) => el.getClientRects().length > 0);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panel.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panel.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sendLabel = sending ? "Sending…" : "Send";
  /* text-base below sm: iOS zooms the page into any field under 16px. */
  const field =
    "w-full rounded-lg border px-3 py-2 text-base text-bourbon-deep placeholder:text-bourbon-deep/40 focus:border-bourbon-gold focus:outline-none sm:text-sm";

  return createPortal(
    <div
      className="fixed inset-0 z-[210] flex bg-black/40 sm:items-center sm:justify-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chat-email-title"
        aria-busy={sending}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[var(--vv-height,100dvh)] mt-[var(--vv-top,0px)] w-full flex-col bg-white sm:mt-0 sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:max-w-lg sm:rounded-xl sm:shadow-2xl"
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-bourbon-deep/10 px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4 sm:pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            aria-label="Close — your draft is kept"
            className="shrink-0 rounded-lg p-1.5 text-bourbon-deep/60 hover:bg-bourbon-deep/5 hover:text-bourbon-deep transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          <h2 id="chat-email-title" className="min-w-0 flex-1 truncate text-base font-semibold text-bourbon-deep">
            New email
          </h2>
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            className="shrink-0 rounded-lg bg-bourbon-gold px-4 py-2 text-sm font-medium text-bourbon-deep hover:bg-bourbon-amber disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed sm:hidden"
          >
            {sendLabel}
          </button>
        </div>

        {/* Up top, so it is in sight on a phone with the keyboard open. */}
        {error && (
          <p role="alert" className="shrink-0 border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-4">
          <div>
            <label htmlFor="chat-email-to" className="mb-1.5 block text-xs font-medium text-bourbon-deep">
              To
            </label>
            <input
              id="chat-email-to"
              value={to}
              readOnly
              aria-describedby={source ? "chat-email-to-source" : undefined}
              className={`${field} border-bourbon-deep/10 bg-bourbon-deep/[0.03] text-bourbon-deep/80`}
            />
            {source && (
              <p id="chat-email-to-source" className="mt-1 text-[11px] text-bourbon-deep/45">
                {SOURCE_LABEL[source]}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="chat-email-subject" className="mb-1.5 block text-xs font-medium text-bourbon-deep">
              Subject
            </label>
            <input
              id="chat-email-subject"
              value={subject}
              onChange={(e) => onSubjectChange(e.target.value)}
              onKeyDown={(e) => {
                // Enter moves on to the message, as in a mail app — it never sends.
                if (e.key === "Enter") {
                  e.preventDefault();
                  bodyRef.current?.focus();
                }
              }}
              readOnly={sending}
              maxLength={EMAIL_SUBJECT_MAX}
              placeholder={EMAIL_DEFAULT_SUBJECT}
              enterKeyHint="next"
              className={`${field} border-bourbon-deep/15 bg-white`}
            />
          </div>

          <div className="flex min-h-0 flex-1 flex-col">
            <label htmlFor="chat-email-body" className="mb-1.5 block text-xs font-medium text-bourbon-deep">
              Message
            </label>
            <textarea
              id="chat-email-body"
              ref={bodyRef}
              value={body}
              onChange={(e) => onBodyChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  if (canSend) onSend();
                }
              }}
              readOnly={sending}
              rows={9}
              maxLength={EMAIL_BODY_MAX}
              aria-describedby="chat-email-hint"
              className={`${field} min-h-[10rem] flex-1 resize-none border-bourbon-deep/15 bg-white leading-relaxed sm:resize-y`}
            />
            <p id="chat-email-hint" className="mt-1.5 text-[11px] leading-relaxed text-bourbon-deep/50">
              Goes to their inbox, not this chat, with a button back to us.
              Replies land in the support mailbox. Never put payment details in
              an email.
            </p>
          </div>
        </div>

        <div className="hidden shrink-0 items-center gap-2 border-t border-bourbon-deep/10 px-4 py-3 sm:flex">
          <span className="mr-auto text-[11px] tabular-nums text-bourbon-deep/40">
            {body.length}/{EMAIL_BODY_MAX} · Ctrl or ⌘ + Enter sends
          </span>
          <button
            type="button"
            onClick={onClose}
            disabled={sending}
            className="cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-bourbon-deep hover:bg-black/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            className="cursor-pointer rounded-lg bg-bourbon-gold px-4 py-2 text-sm font-medium text-bourbon-deep hover:bg-bourbon-amber disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {sendLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** WhatsApp-style delivery ticks: one for sent, two once it has been read. */
function Ticks({ read }: { read: boolean }) {
  return (
    <span
      title={read ? "Read" : "Sent"}
      aria-label={read ? "Read" : "Sent"}
      className={read ? "text-sky-600" : "text-bourbon-deep/45"}
    >
      <svg className="h-3.5 w-3.5" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M1 7.5l3.6 3.6L11.5 4" />
        {read && <path strokeLinecap="round" strokeLinejoin="round" d="M7.6 10.6l1 1L18.5 2" />}
      </svg>
    </span>
  );
}

/** One bouncing dot of the typing indicator. Mirrors the one in OrderChat. */
function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="h-1.5 w-1.5 rounded-full bg-bourbon-gold/70 animate-typing-dot"
      style={{ animationDelay: delay }}
    />
  );
}
