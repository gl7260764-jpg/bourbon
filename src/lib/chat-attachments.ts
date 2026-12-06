import type { ChatMessageKind } from "@prisma/client";
import {
  baseMimeType,
  CHAT_AUDIO_MIME_TYPES,
  CHAT_IMAGE_MIME_TYPES,
  MAX_CHAT_AUDIO_BYTES,
  MAX_CHAT_IMAGE_BYTES,
  MAX_VOICE_NOTE_MS,
  uploadChatAudio,
  uploadChatDocument,
  uploadChatImage,
} from "@/lib/cloudinary";
import {
  cleanFileName,
  documentTypeFor,
  MAX_CHAT_DOCUMENT_BYTES,
  type ChatDocumentType,
} from "@/lib/chat-files";

/**
 * One file sent into a chat: checked, uploaded, and returned as the columns
 * appendMessage stores.
 *
 * The four send routes (customer, customer-per-order, admin inbox, admin
 * order page) each carried their own copy of this. Adding documents to four
 * copies is how one of them ends up accepting a type the others refuse.
 */

export type ChatAttachment = {
  kind: ChatMessageKind;
  mediaPublicId: string;
  mediaMimeType: string;
  mediaDurationMs: number | null;
  mediaBytes: number;
  mediaFileName: string | null;
};

export type AttachmentResult =
  | { ok: true; attachment: ChatAttachment }
  | { ok: false; status: number; error: string };

const UNSUPPORTED =
  "Send a photo, a voice note, or a PDF, Word, Excel, CSV or text file.";

function tooLarge(cap: number): AttachmentResult {
  return {
    ok: false,
    status: 413,
    error: `That file is too large (max ${Math.round(cap / 1024 / 1024)}MB).`,
  };
}

/* The name and the browser's type are both the sender's say-so. The first
   bytes are not: a PDF starts %PDF-, a .docx/.xlsx is a zip (PK\3\4), and a
   CSV or text file has no NUL bytes in it. */
function looksLike(doc: ChatDocumentType, buf: Buffer): boolean {
  if (doc.ext === "pdf") return buf.subarray(0, 5).toString("latin1") === "%PDF-";
  if (doc.ext === "docx" || doc.ext === "xlsx") {
    return buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  }
  return !buf.subarray(0, 8192).includes(0);
}

export async function uploadChatAttachment(
  file: File,
  /** The recorder's own duration, used only when Cloudinary reports none. */
  clientDurationMs?: unknown,
): Promise<AttachmentResult> {
  const mime = baseMimeType(file.type);

  try {
    if (CHAT_IMAGE_MIME_TYPES.has(mime)) {
      if (file.size > MAX_CHAT_IMAGE_BYTES) return tooLarge(MAX_CHAT_IMAGE_BYTES);
      const up = await uploadChatImage(Buffer.from(await file.arrayBuffer()));
      return {
        ok: true,
        attachment: {
          kind: "IMAGE",
          mediaPublicId: up.publicId,
          mediaMimeType: mime,
          mediaDurationMs: null,
          mediaBytes: up.bytes,
          mediaFileName: null,
        },
      };
    }

    if (CHAT_AUDIO_MIME_TYPES.has(mime)) {
      if (file.size > MAX_CHAT_AUDIO_BYTES) return tooLarge(MAX_CHAT_AUDIO_BYTES);
      const up = await uploadChatAudio(Buffer.from(await file.arrayBuffer()));
      // The client's stated duration is a hint; Cloudinary's is authoritative.
      const clientMs = Number(clientDurationMs);
      const durationMs =
        up.durationMs ??
        (Number.isFinite(clientMs) && clientMs > 0
          ? Math.min(Math.round(clientMs), MAX_VOICE_NOTE_MS)
          : null);
      return {
        ok: true,
        attachment: {
          kind: "VOICE",
          mediaPublicId: up.publicId,
          mediaMimeType: mime,
          mediaDurationMs: durationMs,
          mediaBytes: up.bytes,
          mediaFileName: null,
        },
      };
    }

    const doc = documentTypeFor(file.name, mime);
    if (!doc) return { ok: false, status: 415, error: UNSUPPORTED };
    if (file.size > MAX_CHAT_DOCUMENT_BYTES) return tooLarge(MAX_CHAT_DOCUMENT_BYTES);
    const buffer = Buffer.from(await file.arrayBuffer());
    if (!looksLike(doc, buffer)) {
      return {
        ok: false,
        status: 415,
        error: `That file doesn't look like a real ${doc.label} file. Try exporting it again.`,
      };
    }
    const up = await uploadChatDocument(buffer, doc.ext);
    return {
      ok: true,
      attachment: {
        /* TEXT, not a new enum value — see mediaFileName in the schema. A
           client that predates documents shows the caption and nothing worse. */
        kind: "TEXT",
        mediaPublicId: up.publicId,
        mediaMimeType: doc.mime,
        mediaDurationMs: null,
        mediaBytes: up.bytes,
        mediaFileName: cleanFileName(file.name, doc.ext),
      },
    };
  } catch (err) {
    console.error("[chat] attachment upload failed:", err);
    return {
      ok: false,
      status: 502,
      error: "Could not upload that attachment. Please try again.",
    };
  }
}

/** The optional reply target a send route was given, before appendMessage vets it. */
export function replyToIdFrom(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
