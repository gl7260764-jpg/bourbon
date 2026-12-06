/* Documents in chat: which ones, how big, and how they are named.

   Client-safe on purpose (no SDK imports): the composer checks a file against
   the same rules before uploading it, so a customer on mobile data is told
   "too large" before spending a minute sending it, not after. */

export type ChatDocumentType = { mime: string; ext: string; label: string };

/* What a customer plausibly sends a shop: a PDF (bank receipt, invoice,
   ID-free order form), a Word or Excel file, a CSV or a text note.

   Not .doc/.xls: the old Office formats carry macros, and an operator opening
   one from a stranger is the classic way in. .docx/.xlsx cannot hold macros
   (that is .docm/.xlsm, also refused). No archives either — a zip is a box
   nobody can see into before opening it. */
const TYPES: ChatDocumentType[] = [
  { mime: "application/pdf", ext: "pdf", label: "PDF" },
  {
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ext: "docx",
    label: "Word",
  },
  {
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ext: "xlsx",
    label: "Excel",
  },
  { mime: "text/csv", ext: "csv", label: "CSV" },
  { mime: "text/plain", ext: "txt", label: "Text" },
];

const BY_EXT = new Map(TYPES.map((t) => [t.ext, t]));
const BY_MIME = new Map(TYPES.map((t) => [t.mime, t]));

/* Vercel refuses a request body over 4.5MB before our code ever runs, and a
   multipart envelope adds a little on top of the file, so 4MB is the most a
   document can be and still arrive. */
export const MAX_CHAT_DOCUMENT_BYTES = 4 * 1024 * 1024;

/** For <input accept>: extensions, because browsers disagree on mime types. */
export const CHAT_DOCUMENT_ACCEPT = TYPES.map((t) => `.${t.ext}`).join(",");

export function isDocumentMime(mime: string | null | undefined): boolean {
  return !!mime && BY_MIME.has(mime);
}

export function documentLabel(mime: string | null | undefined): string {
  return (mime && BY_MIME.get(mime)?.label) || "File";
}

/** "PDF", "DOCX", "XLSX"… for the badge on a document's card. */
export function documentBadge(mime: string | null | undefined): string {
  return ((mime && BY_MIME.get(mime)?.ext) || "file").toUpperCase();
}

/**
 * Which document this is, read from the name first and the browser's type
 * second. Windows labels a .csv "application/vnd.ms-excel" and some phones
 * send no type at all, so the extension is the more honest of the two.
 */
export function documentTypeFor(fileName: string, mime: string): ChatDocumentType | null {
  const ext = fileName.toLowerCase().match(/\.([a-z0-9]{1,8})$/)?.[1];
  if (ext) return BY_EXT.get(ext) ?? null;
  return BY_MIME.get(mime.split(";")[0]!.trim().toLowerCase()) ?? null;
}

/** A display name with no path, no control characters and a sane length. */
export function cleanFileName(raw: string, ext: string): string {
  const base = raw.split(/[\\/]/).pop() ?? "";
  let name = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "").trim();
  if (!name || name === `.${ext}`) name = `document.${ext}`;
  if (name.length > 120) {
    const tail = `.${ext}`;
    name = name.slice(0, 120 - tail.length).trimEnd() + tail;
  }
  return name;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * One line standing for a message: in the inbox list, a push notification,
 * or the quote above a reply. A bare attachment has an empty body, which
 * every one of those places used to show as nothing at all.
 */
export function messagePreview(m: {
  kind: string;
  body: string;
  mediaMimeType?: string | null;
  mediaFileName?: string | null;
}): string {
  const text = m.body.trim().replace(/\s+/g, " ");
  if (m.kind === "IMAGE") return text ? `📷 ${text}` : "📷 Photo";
  if (m.kind === "VOICE") return text ? `🎤 ${text}` : "🎤 Voice note";
  if (isDocumentMime(m.mediaMimeType)) {
    const name = m.mediaFileName || documentLabel(m.mediaMimeType);
    return text ? `📄 ${text}` : `📄 ${name}`;
  }
  return text;
}

/* How long a customer may edit or delete their own message — WhatsApp's edit
   window. Longer would let "I've paid" be quietly withdrawn after we have
   acted on it; the row survives either way (soft delete, originalBody). The
   operator has no window. */
export const CUSTOMER_EDIT_WINDOW_MS = 15 * 60 * 1000;
