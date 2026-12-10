import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/mailer";
import { DISTILLERY } from "@/lib/locations";
import { issueLoginLink } from "@/lib/login-link";
import { signInLinkUrl } from "@/lib/emails/signInLinkEmail";
import {
  buildChatEmail,
  chatEmailSubject,
  MAX_CHAT_EMAIL_BODY_LEN,
  MAX_CHAT_EMAIL_SUBJECT_LEN,
  normalizeChatEmailBody,
} from "@/lib/emails/chatEmail";
import { chatRecipient } from "./recipient";

export const dynamic = "force-dynamic";

interface EmailBody {
  subject?: unknown;
  body?: unknown;
}

/**
 * The operator emails the person behind a chat thread. One message, written by
 * hand, sent the moment Send is pressed — nothing queued, nothing scheduled.
 *
 * Covered by the /api/admin middleware guard. The address is resolved here
 * from the conversation; one sent by the browser would be ignored.
 *
 * Nothing is written to the thread: the customer would otherwise see the same
 * words twice, once in their inbox and once in the chat.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  let input: EmailBody;
  try {
    input = (await req.json()) as EmailBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!input || typeof input !== "object") {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const body = normalizeChatEmailBody(input.body);
  if (!body) {
    return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  }
  if (body.length > MAX_CHAT_EMAIL_BODY_LEN) {
    return NextResponse.json(
      { error: `Message too long (max ${MAX_CHAT_EMAIL_BODY_LEN} characters).` },
      { status: 400 },
    );
  }
  const subject = chatEmailSubject(input.subject);
  if (subject.length > MAX_CHAT_EMAIL_SUBJECT_LEN) {
    return NextResponse.json(
      { error: `Subject too long (max ${MAX_CHAT_EMAIL_SUBJECT_LEN} characters).` },
      { status: 400 },
    );
  }

  const convo = await prisma.conversation.findUnique({
    where: { id },
    select: {
      visitorId: true,
      customer: { select: { email: true } },
      order: { select: { email: true } },
    },
  });
  if (!convo) {
    return NextResponse.json({ error: "Conversation not found." }, { status: 404 });
  }

  const recipient = await chatRecipient(convo);
  if (!recipient) {
    return NextResponse.json(
      { error: "There is no email address on file for this conversation, so nothing was sent." },
      { status: 400 },
    );
  }

  /* A dashboard sign-in button only when this conversation belongs to the
     account. An address found on the order or given on the website may match
     some account, but that thread is not in it: the button would land them in
     a dashboard without this conversation, and their reply would start a new
     one with no context. Those get the shop link, and replying to the email
     still reaches a person. */
  const hasAccount = recipient.source === "account";

  /* consumePrevious is false so an unopened link from an order email keeps
     working. If minting fails the message still goes — the dashboard behind
     the normal sign-in is a worse experience, not a wrong one. */
  let signInUrl: string | null = null;
  if (hasAccount) {
    try {
      const link = await issueLoginLink(recipient.email, { consumePrevious: false });
      if (link.ok) signInUrl = signInLinkUrl(link.token, { opens: "chat" });
    } catch (err) {
      console.error(`[admin chat email] sign-in link for ${id} failed:`, err);
    }
  }

  const mail = buildChatEmail({ subject, body, signInUrl, hasAccount });
  /* mailer.ts, not campaign-mailer.ts: this is one person being answered, so
     it is transactional and carries no List-Unsubscribe. */
  const sent = await sendEmail({
    to: recipient.email,
    subject: mail.subject,
    html: mail.html,
    text: mail.text,
    replyTo: DISTILLERY.email,
  });
  if (!sent) {
    return NextResponse.json(
      {
        error:
          "The email was not sent — the mail server is not set up or did not accept it. Your message is still here; try again in a moment.",
      },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true, to: recipient.email });
}
