"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import InvoiceCard from "@/components/InvoiceCard";
import ChatInstallCta from "@/components/ChatInstallCta";
import PaymentCountdown from "@/components/chat/PaymentCountdown";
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
import {
  CHAT_DOCUMENT_ACCEPT,
  CUSTOMER_EDIT_WINDOW_MS,
  documentTypeFor,
  MAX_CHAT_DOCUMENT_BYTES,
} from "@/lib/chat-files";
import { ADMIN_IDLE_MS, VISITOR_IDLE_MS, isSomeoneHere, onReturn } from "@/lib/someone-here";

/* WhatsApp-shaped thread for one order. Text, images, voice notes and
   documents; reply, copy, edit and delete from a swipe, a long press or the
   arrow on a bubble; no calls. Used by both the customer dashboard and the admin order page — the
   only difference is `endpoint` and which side counts as "me", so the bubble
   layout and the composer never drift between the two. */

export type ChatMessage = {
  id: string;
  sender: "VISITOR" | "ADMIN";
  kind: "TEXT" | "IMAGE" | "VOICE";
  body: string;
  createdAt: string;
  mediaUrl: string | null;
  mediaDurationMs: number | null;
  /** Present when this message delivered an invoice. Rendered as a card. */
  invoice?: { number: string; total: string; status: string } | null;
  /** A PDF or other document, with a short-lived link. */
  file?: ChatFile | null;
  /** The message this one answers. */
  replyTo?: ReplyRef | null;
  edited?: boolean;
  /** A payment guide picture — a page of steps, shown large like an invoice. */
  guide?: boolean;
};

/* Vercel turns away any request body over 4.5MB before the route runs, and
   says so with an HTML page rather than a reason. Better to stop here. */
const MAX_UPLOAD_BYTES = Math.round(4.4 * 1024 * 1024);

function plainText(m: ChatMessage): boolean {
  return m.kind === "TEXT" && !m.file && !m.invoice && Boolean(m.body);
}

/* Realtime is the delivery path; this interval is only the safety net for a
   dropped socket or a browser that blocked the connection. It is deliberately
   slow — with Pusher connected it should almost never be the thing that
   surfaces a message. */
/* Typing and online status have to feel live, and Pusher is unavailable, so
   the thread polls faster while it is on screen. Cheap: one row read. */
const PRESENCE_POLL_MS = 3500;
/* Don't stamp "typing" on every keystroke — once per this window is plenty. */
const TYPING_PING_MS = 2500;
const MAX_VOICE_MS = 3 * 60 * 1000;

function clock(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
}

function dayOf(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  if (isToday) return "Today";
  const yest = new Date(today);
  yest.setDate(today.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return "Yesterday";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export default function OrderChat({
  endpoint,
  me,
  orderNumber,
  channel,
  contextOrderNumber,
  emptyHint,
  showInstallCta = false,
  mobileFullScreen = false,
}: {
  endpoint: string;
  me: "VISITOR" | "ADMIN";
  /** Legacy per-order threads. Ignored when `channel` is given. */
  orderNumber?: string;
  /** Full realtime channel name. Preferred over orderNumber. */
  channel?: string;
  /** Tags outgoing messages with the order they are about. */
  contextOrderNumber?: string | null;
  emptyHint?: string;
  /** Operator switch from Admin > Settings. Off hides it everywhere. */
  showInstallCta?: boolean;
  /** Below md, fill the parent instead of sitting in a fixed-height box: the
      full-screen phone layout, where only the messages scroll and the
      composer stays pinned above the home indicator. The parent supplies the
      height. From md up it is the usual bordered box. */
  mobileFullScreen?: boolean;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  // Voice
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAtRef = useRef(0);
  const cancelledRef = useRef(false);
  const tickRef = useRef<number | null>(null);
  const autoStopRef = useRef<number | null>(null);

  const [peerTyping, setPeerTyping] = useState(false);
  const [peerOnline, setPeerOnline] = useState(false);
  /* Only ever set on the admin side; the customer is never told when we read
     their message. */
  const [peerReadAt, setPeerReadAt] = useState<string | null>(null);
  /* When the buyer's payment details are due, in this device's clock. Only the
     customer's own chat endpoint sends one, so the admin never sees it. */
  const [countdownEnd, setCountdownEnd] = useState<number | null>(null);
  const lastTypingPingRef = useRef(0);

  const pingTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingPingRef.current < TYPING_PING_MS) return;
    lastTypingPingRef.current = now;
    void fetch(endpoint, { method: "PATCH" }).catch(() => {
      /* presence is cosmetic; a dropped ping costs nothing */
    });
  }, [endpoint]);

  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  /* WhatsApp-style message actions. Reply and edit both work through the
     composer: a banner over it says what the next send will do. */
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  /* Whatever was half-typed when an edit began, put back when it ends. */
  const [draftBeforeEdit, setDraftBeforeEdit] = useState("");
  const [pendingDelete, setPendingDelete] = useState<ChatMessage | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  // Starting a reply or an edit puts the cursor where the words go.
  useEffect(() => {
    if (replyTo || editing) textRef.current?.focus();
  }, [replyTo, editing]);
  /* A customer's edit/delete window is judged against this, refreshed each
     half-minute, rather than reading the clock during render. */
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        messages?: ChatMessage[];
        peerTyping?: boolean;
        peerOnline?: boolean;
        /** When the other side last read the thread: drives our ticks. */
        peerReadAt?: string | null;
        /** Just ordered, nobody has answered yet. */
        countdown?: { orderNumber: string; remainingMs: number } | null;
      };
      setMessages(data.messages ?? []);
      setPeerTyping(Boolean(data.peerTyping));
      setPeerOnline(Boolean(data.peerOnline));
      setPeerReadAt(data.peerReadAt ?? null);
      const cd = data.countdown;
      if (cd) {
        const end = Date.now() + cd.remainingMs;
        // Re-synced every poll, but a second's network jitter is not a jump.
        setCountdownEnd((prev) => (prev !== null && Math.abs(prev - end) < 2000 ? prev : end));
      } else {
        setCountdownEnd(null);
      }
    } catch {
      /* a dropped poll is not worth surfacing; the next one covers it */
    } finally {
      setLoaded(true);
    }
  }, [endpoint]);

  useEffect(() => {
    /* The first fetch is deferred a tick rather than called straight from the
       effect body: `load` sets state, and calling it synchronously here
       triggers the cascading-render lint rule this repo enforces. */
    const first = window.setTimeout(() => void load(), 0);
    /* Two cadences: the slow one is the message fallback, the fast one keeps
       typing and online status honest now that Pusher is returning 401. */
    const idleMs = me === "ADMIN" ? ADMIN_IDLE_MS : VISITOR_IDLE_MS;
    const id = window.setInterval(() => {
      // Don't poll a tab nobody is at: hidden, or left open with no one using it.
      if (isSomeoneHere(idleMs)) void load();
    }, PRESENCE_POLL_MS);
    const stopReturn = onReturn(() => void load(), idleMs);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      stopReturn();
    };
  }, [load, me]);

  /* Live delivery over Pusher. Loaded dynamically so the ~40KB client is only
     fetched by someone who actually opens a thread, rather than by every
     visitor who loads the dashboard. */
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
    const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER;
    if (!key || !cluster) return;

    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      try {
        const { default: Pusher } = await import("pusher-js");
        if (cancelled) return;
        const socket = new Pusher(key, {
          cluster,
          authEndpoint: "/api/realtime/auth",
        });
        const name = channel ?? `private-order-${orderNumber}`;
        const sub = socket.subscribe(name);
        sub.bind("chat:message", (incoming: ChatMessage) => {
          setMessages((prev) =>
            /* The sender already appended this optimistically, and a dropped
               socket can redeliver — dedupe on id so neither doubles up. */
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        });
        cleanup = () => {
          sub.unbind_all();
          socket.unsubscribe(name);
          socket.disconnect();
        };
      } catch {
        /* Realtime is an enhancement. If it fails to load or authorise, the
           fallback poll above still delivers. */
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [orderNumber, channel]);

  // Stick to the bottom as messages arrive.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  /* Release the microphone on unmount. Without this the browser keeps showing
     the recording indicator after the panel closes. */
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (tickRef.current) window.clearInterval(tickRef.current);
      if (autoStopRef.current) window.clearTimeout(autoStopRef.current);
    };
  }, []);

  async function send(payload: { body?: string; file?: File; durationMs?: number }) {
    setBusy(true);
    setError(null);
    try {
      const fd = new FormData();
      if (contextOrderNumber) fd.append("contextOrderNumber", contextOrderNumber);
      if (replyTo) fd.set("replyToId", replyTo.id);
      if (payload.body) fd.set("body", payload.body);
      if (payload.file) fd.set("file", payload.file);
      if (payload.durationMs) fd.set("durationMs", String(payload.durationMs));

      const res = await fetch(endpoint, { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as {
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok || !data.message) {
        setError(data.error ?? "Could not send.");
        return false;
      }
      setMessages((prev) =>
        prev.some((m) => m.id === data.message!.id) ? prev : [...prev, data.message!],
      );
      setReplyTo(null);
      return true;
    } catch {
      setError("Network error. Please try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function sendText(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    if (editing) {
      await saveEdit(editing, body);
      return;
    }
    const ok = await send({ body });
    if (ok) setText("");
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const isMedia = file.type.startsWith("image/") || file.type.startsWith("audio/");
    if (!isMedia && !documentTypeFor(file.name, file.type)) {
      setError("Send a photo, a voice note, or a PDF, Word, Excel, CSV or text file.");
      return;
    }
    const cap = isMedia ? MAX_UPLOAD_BYTES : MAX_CHAT_DOCUMENT_BYTES;
    if (file.size > cap) {
      setError(`That file is too large to send here (max ${Math.floor(cap / 1024 / 1024)}MB).`);
      return;
    }
    // Whatever is typed goes with it as the caption, as on WhatsApp.
    const ok = await send({ file, body: text.trim() || undefined });
    if (ok) setText("");
  }

  /* ---- Message actions ---- */

  const theirName = me === "ADMIN" ? "Customer" : "Bourbon & Oak";
  const nameOf = (sender: "VISITOR" | "ADMIN") => (sender === me ? "You" : theirName);

  /** The operator may remove anything; a customer only their own, while fresh. */
  function mayChange(m: ChatMessage): boolean {
    if (me === "ADMIN") return true;
    return m.sender === "VISITOR" && now - new Date(m.createdAt).getTime() < CUSTOMER_EDIT_WINDOW_MS;
  }

  function startReply(m: ChatMessage) {
    if (editing) cancelEdit();
    setReplyTo(m);
  }

  function startEdit(m: ChatMessage) {
    setReplyTo(null);
    if (!editing) setDraftBeforeEdit(text);
    setEditing(m);
    setText(m.body);
  }

  function cancelEdit() {
    setEditing(null);
    setText(draftBeforeEdit);
    setDraftBeforeEdit("");
  }

  async function saveEdit(m: ChatMessage, body: string) {
    if (body === m.body) {
      cancelEdit();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`${endpoint}/messages/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: ChatMessage; error?: string };
      if (!res.ok || !data.message) {
        setError(data.error ?? "Could not save that edit.");
        return;
      }
      setMessages((prev) => prev.map((x) => (x.id === m.id ? data.message! : x)));
      setEditing(null);
      setText(draftBeforeEdit);
      setDraftBeforeEdit("");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmDelete() {
    const m = pendingDelete;
    if (!m) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`${endpoint}/messages/${m.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete that message.");
        return;
      }
      setMessages((prev) => prev.filter((x) => x.id !== m.id));
      if (replyTo?.id === m.id) setReplyTo(null);
      if (editing?.id === m.id) cancelEdit();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  }

  function actionsFor(m: ChatMessage): MessageAction[] {
    const list: MessageAction[] = [
      { key: "reply", label: "Reply", icon: <ReplyIcon />, onSelect: () => startReply(m) },
    ];
    if (m.body) {
      list.push({ key: "copy", label: "Copy", icon: <CopyIcon />, onSelect: () => void copyMessageText(m.body) });
    }
    if (m.sender === me && plainText(m) && mayChange(m)) {
      list.push({ key: "edit", label: "Edit", icon: <EditIcon />, onSelect: () => startEdit(m) });
    }
    if (mayChange(m)) {
      list.push({ key: "delete", label: "Delete", icon: <TrashIcon />, danger: true, onSelect: () => setPendingDelete(m) });
    }
    return list;
  }

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (tickRef.current) window.clearInterval(tickRef.current);
    if (autoStopRef.current) window.clearTimeout(autoStopRef.current);
    tickRef.current = null;
    autoStopRef.current = null;
  }

  async function startRecording() {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Voice notes aren't supported in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      cancelledRef.current = false;

      /* Chrome and Firefox give webm/opus, Safari mp4/aac. Letting the browser
         pick its own default is what makes this work on all three. */
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        const durationMs = Date.now() - startedAtRef.current;
        stopStream();
        setRecording(false);
        setElapsed(0);
        if (cancelledRef.current) return;
        // Anything shorter than this is a mis-tap, not a message.
        if (durationMs < 600) return;
        const blob = new Blob(chunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        const ext = (rec.mimeType || "audio/webm").includes("mp4") ? "m4a" : "webm";
        await send({
          file: new File([blob], `voice-note.${ext}`, { type: blob.type }),
          durationMs,
        });
      };

      startedAtRef.current = Date.now();
      rec.start();
      setRecording(true);
      tickRef.current = window.setInterval(
        () => setElapsed(Date.now() - startedAtRef.current),
        200,
      );
      // Hard ceiling, so a forgotten recorder cannot run for an hour.
      autoStopRef.current = window.setTimeout(() => {
        if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      }, MAX_VOICE_MS);
    } catch {
      setError("Microphone permission was denied.");
      stopStream();
      setRecording(false);
    }
  }

  function stopRecording(cancel: boolean) {
    cancelledRef.current = cancel;
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    } else {
      stopStream();
      setRecording(false);
      setElapsed(0);
    }
  }

  let lastDay = "";

  return (
    <div
      className={`flex flex-col overflow-hidden ${
        mobileFullScreen
          ? "h-full min-h-0 md:h-[30rem] md:border md:border-bourbon-deep/10"
          : "h-[26rem] sm:h-[30rem] border border-bourbon-deep/10"
      }`}
    >
      {/* Status strip. Only rendered when it has something to say, so a quiet
          thread does not carry an empty bar. */}
      {(peerOnline || peerTyping) && (
        <div className="shrink-0 flex items-center gap-2 px-3.5 py-2 bg-white border-b border-bourbon-deep/10">
          {peerOnline && !peerTyping && (
            <>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
              <span className="text-bourbon-stone text-[11px]">
                {me === "ADMIN" ? "Customer online" : "We're online"}
              </span>
            </>
          )}
          {peerTyping && (
            <>
              <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                <Dot delay="0ms" />
                <Dot delay="150ms" />
                <Dot delay="300ms" />
              </span>
              <span className="text-bourbon-stone text-[11px]">
                {me === "ADMIN" ? "Customer is typing…" : "Typing…"}
              </span>
            </>
          )}
        </div>
      )}

      {/* ---- Messages ---- */}
      <div
        ref={listRef}
        className="chat-canvas flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-4 space-y-1.5"
      >
        {!loaded ? (
          <p className="text-bourbon-stone text-sm text-center py-8">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="text-bourbon-stone text-sm text-center py-8 px-6 leading-relaxed">
            {emptyHint ?? "No messages yet."}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender === me;
            const day = dayOf(m.createdAt);
            const showDay = day !== lastDay;
            lastDay = day;
            return (
              <div key={m.id}>
                {showDay && (
                  <p className="text-center my-3">
                    <span className="text-bourbon-stone text-[10px] tracking-widest uppercase bg-white/70 px-2.5 py-1">
                      {day}
                    </span>
                  </p>
                )}
                <MessageRow
                  id={m.id}
                  mine={mine}
                  actions={actionsFor(m)}
                  onSwipeRight={() => startReply(m)}
                  onSwipeLeft={mayChange(m) ? () => setPendingDelete(m) : undefined}
                  highlighted={flashId === m.id}
                  /* Messaging convention: received white on the left, sent
                     tinted on the right, one square corner where the tail
                     would be. Borders dropped for a shadow — an outline on
                     every bubble made a busy thread look like a form. */
                  bubbleClassName={`rounded-lg px-3 py-2 shadow-[0_1px_1px_rgba(12,10,9,0.12)] ${
                    mine ? "rounded-br-none bg-[#FBEFC8]" : "rounded-bl-none bg-white"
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
                      /* Signed, short-lived Cloudinary URL. next/image would
                         proxy and cache it, which defeats an expiring link and
                         would leave payment screenshots in a shared cache. */
                      <a href={m.mediaUrl} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={m.mediaUrl}
                          alt={m.invoice ? `Invoice ${m.invoice.number}` : m.body || "Attachment"}
                          /* An invoice is a page of text, not a snapshot: at
                             the 16rem cap a portrait A4 comes out ~180px wide
                             and nothing on it can be read. */
                          className={`w-auto mb-1 ${m.invoice || m.guide ? "max-h-96" : "max-h-64"}`}
                        />
                      </a>
                    )}

                    {m.kind === "VOICE" && m.mediaUrl && (
                      <div className="flex items-center gap-2 min-w-[13rem]">
                        <audio controls src={m.mediaUrl} className="h-9 max-w-[15rem]" />
                        {m.mediaDurationMs != null && (
                          <span className="text-bourbon-stone text-[10px] tabular-nums">
                            {clock(m.mediaDurationMs)}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Delivered before invoices were sent as pictures, or the
                        rasteriser failed: the card is the whole message. */}
                    {m.invoice && m.kind !== "IMAGE" && (
                      <InvoiceCard invoice={m.invoice} />
                    )}

                    {m.file && <FileCard file={m.file} />}

                    {m.body && (
                      <p className="text-bourbon-deep text-sm leading-relaxed whitespace-pre-wrap break-words">
                        <Linkified text={m.body} />
                      </p>
                    )}

                    {/* Picture above, caption just read — all that is left to
                        offer is the file itself. */}
                    {m.invoice && m.kind === "IMAGE" && (
                      <InvoiceCard invoice={m.invoice} variant="link" />
                    )}

                    <p className="text-bourbon-stone/70 text-[10px] text-right mt-0.5 tabular-nums flex items-center justify-end gap-1">
                      {/* Operator-only, like the ticks: the customer has never
                          been shown that we changed one of ours. */}
                      {me === "ADMIN" && m.edited && <span className="italic">Edited</span>}
                      {timeOf(m.createdAt)}
                      {/* WhatsApp ticks on your own messages, both sides: one
                          when sent, two blue once the other side has read it. */}
                      {mine && (
                        <ReadTick
                          readBy={me === "ADMIN" ? "the customer" : "Bourbon & Oak"}
                          read={Boolean(
                            peerReadAt &&
                              new Date(peerReadAt).getTime() >=
                                new Date(m.createdAt).getTime(),
                          )}
                        />
                      )}
                    </p>
                </MessageRow>
              </div>
            );
          })
        )}

        {/* Sits after the last message, so on a fresh order it lands directly
            under the welcome note. Renders nothing once the app is installed,
            and nothing on a platform that cannot install at all. Customers
            only — the operator has no use for it. */}
        {me === "VISITOR" && loaded && showInstallCta && <ChatInstallCta />}
      </div>

      {/* Right above the composer, where a buyer's eyes already are. */}
      {me === "VISITOR" && countdownEnd !== null && <PaymentCountdown endsAt={countdownEnd} />}

      {error && (
        <p className="shrink-0 text-red-600 text-xs px-3 py-2 bg-red-50 border-t border-red-200" role="alert">
          {error}
        </p>
      )}

      {/* ---- Composer ---- */}
      <div
        className={`shrink-0 border-t border-bourbon-deep/10 bg-white p-2 ${
          mobileFullScreen ? "max-md:pb-[max(0.5rem,var(--kb-safe-bottom,env(safe-area-inset-bottom)))]" : ""
        }`}
      >
        {!recording && replyTo && (
          <ComposerBanner
            mode="reply"
            title={replyTo.sender === me ? "Replying to your message" : `Replying to ${theirName}`}
            text={previewOf(replyTo)}
            onCancel={() => setReplyTo(null)}
          />
        )}
        {!recording && editing && (
          <ComposerBanner mode="edit" title="Edit message" text={editing.body} onCancel={cancelEdit} />
        )}
        {recording ? (
          <div className="flex items-center gap-3 px-1">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse shrink-0" />
            <span className="text-bourbon-deep text-sm tabular-nums">
              {clock(elapsed)}
            </span>
            <span className="text-bourbon-stone text-xs flex-1">Recording…</span>
            <button
              type="button"
              onClick={() => stopRecording(true)}
              className="px-3 py-2 text-bourbon-stone text-xs font-semibold tracking-wider uppercase hover:text-bourbon-deep cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => stopRecording(false)}
              className="px-4 py-2 bg-bourbon-gold text-bourbon-deep text-xs font-semibold tracking-wider uppercase hover:bg-bourbon-amber cursor-pointer"
            >
              Send
            </button>
          </div>
        ) : (
          <form onSubmit={sendText} className="flex items-end gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={`image/*,${CHAT_DOCUMENT_ACCEPT}`}
              onChange={onPickFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={busy || Boolean(editing)}
              aria-label="Attach a photo or document"
              title="Photo, PDF, Word, Excel, CSV or text file"
              className="shrink-0 p-2 text-bourbon-stone hover:text-bourbon-deep transition-colors cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                  d="M21.44 11.05l-9.19 9.19a5 5 0 01-7.07-7.07l9.19-9.19a3.5 3.5 0 014.95 4.95l-9.2 9.19a2 2 0 01-2.82-2.83l8.49-8.48" />
              </svg>
            </button>

            <textarea
              ref={textRef}
              rows={1}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value) pingTyping();
              }}
              onKeyDown={(e) => {
                // Enter sends, Shift+Enter makes a new line — the messaging
                // convention people already have in their fingers.
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void sendText(e);
                }
                if (e.key === "Escape") {
                  if (editing) cancelEdit();
                  else if (replyTo) setReplyTo(null);
                }
              }}
              placeholder="Type a message"
              disabled={busy}
              className="flex-1 resize-none max-h-28 px-3 py-2.5 bg-bourbon-cream border border-bourbon-deep/10 text-bourbon-deep text-sm focus:outline-none focus:border-bourbon-gold transition-colors disabled:opacity-60"
            />

            {text.trim() || editing ? (
              <button
                type="submit"
                disabled={busy || !text.trim()}
                aria-label={editing ? "Save edit" : "Send message"}
                className="shrink-0 p-2.5 bg-bourbon-gold text-bourbon-deep hover:bg-bourbon-amber transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {editing ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12.5l4.5 4.5L19 7.5" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                      d="M4.5 19.5l15-7.5-15-7.5v6l9 1.5-9 1.5v6z" />
                  )}
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={startRecording}
                disabled={busy}
                aria-label="Record a voice note"
                className="shrink-0 p-2.5 bg-bourbon-deep text-bourbon-gold hover:bg-bourbon-dark transition-colors cursor-pointer disabled:opacity-60"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75}
                    d="M12 15a3 3 0 003-3V6a3 3 0 10-6 0v6a3 3 0 003 3zM19 11a7 7 0 01-14 0M12 18v3" />
                </svg>
              </button>
            )}
          </form>
        )}
      </div>

      {pendingDelete && (
        <ConfirmDelete
          text={
            me === "ADMIN"
              ? "It disappears from the customer's chat too. They won't be told."
              : "It will be removed from this chat for everyone."
          }
          busy={deleting}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => void confirmDelete()}
        />
      )}
    </div>
  );
}

/** One bouncing dot of the WhatsApp-style typing indicator. */
function Dot({ delay }: { delay: string }) {
  return (
    <span
      className="w-1.5 h-1.5 rounded-full bg-bourbon-stone/60 animate-typing-dot"
      style={{ animationDelay: delay }}
    />
  );
}

/**
 * Sent / read ticks on your own messages, on both sides of the thread.
 *
 * Read is derived from one time per thread rather than stored per message —
 * when the customer last opened it, or how far the operator has read (see
 * adminReadThrough) — which answers the only question worth asking, have they
 * seen this yet, without a row per message per reader.
 */
function ReadTick({ read, readBy }: { read: boolean; readBy: string }) {
  return (
    <span
      title={read ? `Read by ${readBy}` : "Sent"}
      aria-label={read ? `Read by ${readBy}` : "Sent"}
      className={read ? "text-sky-600" : "text-bourbon-stone/50"}
    >
      <svg className="w-3.5 h-3.5" viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M1 7.5l3.6 3.6L11.5 4" />
        {read && (
          <path strokeLinecap="round" strokeLinejoin="round" d="M7.6 10.6l1 1L18.5 2" />
        )}
      </svg>
    </span>
  );
}
