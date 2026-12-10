import { DISTILLERY } from "@/lib/locations";

/**
 * An email the operator writes to one person from the live-chat inbox.
 *
 * Built rather than sent, like followUpEmail.ts: the route owns delivery. It
 * goes through mailer.ts, not campaign-mailer.ts — a one-to-one message is
 * transactional, so it carries no List-Unsubscribe.
 *
 * Everything the operator typed is escaped before it touches the HTML. A blank
 * line starts a new paragraph and a single line break stays a line break, so
 * the email reads the way it was typed.
 *
 * No payment details ever go in this email, only a link to where they can be
 * trusted to be ours. Same rule, and same reason, as paymentDetailsEmail.ts.
 */

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://bourbonoaklover.com";

export const CHAT_EMAIL_DEFAULT_SUBJECT = "A message from Bourbon & Oak";
/* Mirrored as maxLength on the compose fields in admin/chat/ChatClient.tsx.
   The route is what enforces them. */
export const MAX_CHAT_EMAIL_SUBJECT_LEN = 150;
export const MAX_CHAT_EMAIL_BODY_LEN = 5000;

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Straight quotes and dashes read as machine-written in a one-to-one email. */
const typeset = (s: string) =>
  esc(s)
    .replace(/(\w)'(\w)/g, "$1’$2")
    .replace(/ -- /g, " — ");

/**
 * The subject as it will be sent: one line, whitespace collapsed (a pasted
 * line break must not reach a mail header), the house default when blank.
 * Length is the caller's to check — this never truncates silently.
 */
export function chatEmailSubject(raw: unknown): string {
  const line = typeof raw === "string" ? raw.replace(/\s+/g, " ").trim() : "";
  return line || CHAT_EMAIL_DEFAULT_SUBJECT;
}

/** CRLF and stray CR folded to LF, outer blank lines dropped. */
export function normalizeChatEmailBody(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/\r\n?/g, "\n").trim() : "";
}

/** Paragraphs split on blank lines, each kept as its own lines. */
function paragraphsOf(body: string): string[][] {
  return body
    .split(/\n[ \t]*\n/)
    .map((p) => p.split("\n").map((line) => line.trimEnd()))
    .map((lines) => {
      while (lines.length && !lines[0].trim()) lines.shift();
      while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
      return lines;
    })
    .filter((lines) => lines.length > 0);
}

export interface ChatEmail {
  subject: string;
  html: string;
  text: string;
}

export function buildChatEmail(input: {
  /** Already passed through chatEmailSubject. */
  subject: string;
  /** Already passed through normalizeChatEmailBody. */
  body: string;
  /** One-click sign-in URL, when the address has an account and one was minted. */
  signInUrl?: string | null;
  /** The address belongs to a customer account. */
  hasAccount: boolean;
}): ChatEmail {
  const { subject, body, signInUrl, hasAccount } = input;

  /* Three cases, most useful first. An account with a fresh link signs them
     straight in; an account without one (rate-limited, or minting failed)
     still goes to the dashboard, behind the normal sign-in; an address with
     no account behind it gets the shop, because a sign-in link would quietly
     open an account their chat thread is not attached to. */
  const cta = signInUrl
    ? {
        url: signInUrl,
        label: "Reply in your dashboard",
        noteHtml:
          "That button signs you in without a password and opens our conversation in your dashboard. Please don&rsquo;t forward this email &mdash; anyone holding the link can open your account.",
        noteText:
          "That link signs you in without a password and opens our conversation in your dashboard. Please don't forward this email — anyone holding the link can open your account.",
      }
    : hasAccount
      ? {
          url: `${SITE}/account?chat=1`,
          label: "Reply in your dashboard",
          noteHtml:
            "Sign in with this email address and our conversation is under Messages.",
          noteText:
            "Sign in with this email address and our conversation is under Messages.",
        }
      : {
          url: SITE,
          label: "Visit Bourbon & Oak",
          noteHtml: "",
          noteText: "",
        };

  const bodyHtml = paragraphsOf(body)
    .map(
      (lines) =>
        `<p style="font-size:15px;line-height:1.65;color:#44403C;margin:0 0 16px">${lines
          .map(typeset)
          .join("<br>")}</p>`,
    )
    .join("\n        ");

  const safety =
    "We never put account or wallet details in an email; if you receive one that does, it is not from us.";

  const html = `
      <div style="font-family:Georgia,serif;max-width:540px;margin:0 auto;padding:32px 24px;color:#0C0A09">
        <p style="letter-spacing:.3em;text-transform:uppercase;font-size:11px;color:#CA8A04;margin:0 0 20px">Bourbon &amp; Oak</p>
        ${bodyHtml}
        <p style="margin:24px 0 28px">
          <a href="${esc(cta.url)}" style="display:inline-block;background:#CA8A04;color:#0C0A09;text-decoration:none;font-family:Helvetica,Arial,sans-serif;font-weight:bold;letter-spacing:.1em;text-transform:uppercase;font-size:13px;padding:14px 26px">
            ${esc(cta.label)}
          </a>
        </p>
        <p style="font-size:13px;line-height:1.6;color:#78716C;margin:0 0 16px">
          ${cta.noteHtml ? `${cta.noteHtml} ` : ""}${safety}
        </p>
        <p style="font-size:12px;line-height:1.6;color:#A8A29E;margin:0;padding-top:16px;border-top:1px solid #E7E5E4">
          You are receiving this because you chatted with us on our website.
          Reply to this email and a person will read it.<br>
          ${esc(DISTILLERY.name)}, ${esc(DISTILLERY.streetAddress)},
          ${esc(DISTILLERY.addressLocality)}, ${esc(DISTILLERY.addressRegion)}
          ${esc(DISTILLERY.postalCode)} &middot; ${esc(DISTILLERY.email)}
        </p>
      </div>`;

  const text = [
    body,
    "",
    `${cta.label}: ${cta.url}`,
    "",
    ...(cta.noteText ? [cta.noteText] : []),
    safety,
    "",
    "You are receiving this because you chatted with us on our website.",
    "Reply to this email and a person will read it.",
    `${DISTILLERY.name}, ${DISTILLERY.streetAddress}, ${DISTILLERY.addressLocality}, ${DISTILLERY.addressRegion} ${DISTILLERY.postalCode}`,
    DISTILLERY.email,
  ].join("\n");

  return { subject, html, text };
}
