"use client";

import { Fragment, type ReactNode } from "react";
import { documentBadge, documentLabel, formatBytes, messagePreview } from "@/lib/chat-files";

/* What goes inside a chat bubble, shared by the admin inbox, the order page
   and the customer's dashboard so the three never drift apart. */

/* ---- Links -------------------------------------------------------------- */

/* Common shop-talk endings only. A bare word.word is linked when it ends in
   one of these, so "bourbonandoak.com/track" works but "invoice.pdf" and
   "1.5" stay plain text. */
const TLDS = "com|net|org|io|co|us|uk|ca|au|de|fr|ng|shop|store|app|dev|me|info|biz|online|site|xyz";

const LINK_RE = new RegExp(
  [
    // scheme or www.
    String.raw`(?:https?:\/\/|www\.)[^\s<>"]+`,
    // email
    String.raw`[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}`,
    // bare domain with a known ending, optional path
    String.raw`\b[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.(?:${TLDS})\b(?:\/[^\s<>"]*)?`,
  ].join("|"),
  "gi",
);

/* Sentence punctuation that hugs a link is not part of it: "see x.com." and
   "(x.com)" both mean x.com. A closing bracket is kept when the link opened
   one itself, as Wikipedia-style URLs do. */
function trimTrailing(raw: string): string {
  let s = raw;
  for (;;) {
    const last = s.at(-1);
    if (!last) return s;
    if (".,:;!?'\"".includes(last)) {
      s = s.slice(0, -1);
      continue;
    }
    if (last === ")" && (s.match(/\(/g)?.length ?? 0) < (s.match(/\)/g)?.length ?? 0)) {
      s = s.slice(0, -1);
      continue;
    }
    return s;
  }
}

function hrefFor(text: string): string | null {
  if (/^https?:\/\//i.test(text)) return text;
  if (text.includes("@") && !text.includes("/")) return `mailto:${text}`;
  return `https://${text}`;
}

/**
 * Message text with its links made clickable, as WhatsApp does. Only ever
 * http(s) and mailto — whatever someone types, a javascript: link cannot be
 * produced, because the match itself only ever starts with one of those.
 */
export function Linkified({
  text,
  className,
  linkClassName = "text-sky-700 hover:text-sky-900",
}: {
  text: string;
  className?: string;
  /** Colour for the links; the default suits a light bubble. */
  linkClassName?: string;
}) {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK_RE)) {
    const start = match.index ?? 0;
    const raw = trimTrailing(match[0]);
    if (!raw) continue;
    const href = hrefFor(raw);
    if (!href) continue;
    if (start > last) parts.push(text.slice(last, start));
    parts.push(
      <a
        key={start}
        href={href}
        target={href.startsWith("mailto:") ? undefined : "_blank"}
        rel="noopener noreferrer nofollow"
        className={`underline underline-offset-2 break-all ${linkClassName}`}
      >
        {raw}
      </a>,
    );
    last = start + raw.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return (
    <span className={className}>
      {parts.map((p, i) => (
        <Fragment key={i}>{p}</Fragment>
      ))}
    </span>
  );
}

/* ---- Documents ---------------------------------------------------------- */

const DOC_TINT: Record<string, string> = {
  PDF: "bg-red-600",
  Word: "bg-blue-600",
  Excel: "bg-green-700",
  CSV: "bg-emerald-700",
  Text: "bg-stone-500",
};

export type ChatFile = { url: string; name: string; mime: string; bytes: number | null };

/** A document in the thread: type badge, name, size; tap to open. */
export function FileCard({ file }: { file: ChatFile }) {
  const label = documentLabel(file.mime);
  const size = formatBytes(file.bytes);
  return (
    <a
      href={file.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Open ${file.name}`}
      className="mb-1 flex w-64 max-w-full items-center gap-3 rounded-md bg-black/[0.045] p-2.5 hover:bg-black/[0.08] transition-colors"
    >
      <span
        aria-hidden="true"
        className={`flex h-11 w-9 shrink-0 items-end justify-center rounded-[3px] pb-1 text-[9px] font-bold tracking-wide text-white ${
          DOC_TINT[label] ?? "bg-stone-500"
        }`}
      >
        {documentBadge(file.mime)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-bourbon-deep">{file.name}</span>
        <span className="block text-[11px] text-bourbon-stone">
          {[label, size].filter(Boolean).join(" · ")}
        </span>
      </span>
      <svg className="h-5 w-5 shrink-0 text-bourbon-deep/50" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />
      </svg>
    </a>
  );
}

/* ---- Replies ------------------------------------------------------------ */

/** One line for a message already on screen, e.g. in the "Replying to" banner. */
export function previewOf(m: { kind?: string; body: string; file?: ChatFile | null }): string {
  return messagePreview({
    kind: m.kind ?? "TEXT",
    body: m.body,
    mediaMimeType: m.file?.mime,
    mediaFileName: m.file?.name,
  });
}

export type ReplyRef = { id: string; sender: "VISITOR" | "ADMIN"; text: string; deleted: boolean };

/** The quoted message at the top of a reply. Tapping it jumps to the original. */
export function ReplyQuote({
  reply,
  name,
  onJump,
}: {
  reply: ReplyRef;
  name: string;
  onJump: (id: string) => void;
}) {
  return (
    <button
      type="button"
      data-no-gesture
      onClick={() => onJump(reply.id)}
      className="mb-1.5 block w-full min-w-[10rem] cursor-pointer rounded-md border-l-4 border-bourbon-gold bg-black/[0.05] px-2.5 py-1.5 text-left hover:bg-black/[0.08] transition-colors"
    >
      <span className="block text-[11px] font-semibold text-amber-800">{name}</span>
      <span className="line-clamp-2 block text-xs text-bourbon-deep/70 break-words">
        {reply.deleted ? <em>This message was deleted</em> : reply.text || "Message"}
      </span>
    </button>
  );
}

/** "Replying to …" / "Editing" strip above the composer, with a way out. */
export function ComposerBanner({
  mode,
  title,
  text,
  onCancel,
}: {
  mode: "reply" | "edit";
  title: string;
  text: string;
  onCancel: () => void;
}) {
  return (
    <div className="mb-2 flex items-start gap-2 rounded-md border-l-4 border-bourbon-gold bg-bourbon-cream px-3 py-2">
      <svg className="mt-0.5 h-4 w-4 shrink-0 text-amber-800" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        {mode === "reply" ? (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M16.9 4.6l2.5 2.5M4 20l1-4L16 5l3 3L8 19l-4 1z" />
        )}
      </svg>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-amber-800">{title}</p>
        <p className="truncate text-xs text-bourbon-deep/70">{text || "Message"}</p>
      </div>
      <button
        type="button"
        onClick={onCancel}
        aria-label={mode === "reply" ? "Cancel reply" : "Cancel edit"}
        className="-mr-1 shrink-0 cursor-pointer rounded p-1 text-bourbon-deep/50 hover:bg-black/5 hover:text-bourbon-deep"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}

/** Scroll a message into view and flash it, for a tapped reply quote. */
export function jumpToMessage(id: string, flash: (id: string | null) => void) {
  const el = document.getElementById(`msg-${id}`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  flash(id);
  window.setTimeout(() => flash(null), 1400);
}
