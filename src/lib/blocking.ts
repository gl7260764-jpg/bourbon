import type { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isValidEmail, normalizeEmail } from "@/lib/customer-auth";
import { VISITOR_COOKIE, visitorLabel } from "@/lib/visitor";
import { blockedResponse, isAdminRequest } from "@/lib/block-gate";
import { extractIp } from "@/lib/geo";
import { chatRecipient } from "@/app/api/admin/chat/[id]/email/recipient";

/**
 * The write side of blocking: who the operator is blocking, and the email
 * check at each form. The read side, run on every request, is
 * lib/block-gate.ts.
 *
 * A block is made from where the operator meets someone, a chat thread or a
 * subscriber row, and records everything known about that person at that
 * moment: their emails, every device cookie tied to them, and the IP each of
 * those devices was last seen on. Unblock deletes the row.
 */

export type BlockSource = "chat" | "subscribers";

/** The identifiers a block starts from, before related devices are added. */
interface Seed {
  emails: string[];
  visitorIds: string[];
}

function unique(values: (string | null | undefined)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))];
}

function cleanEmails(values: (string | null | undefined)[]): string[] {
  return unique(values.filter((v): v is string => Boolean(v && isValidEmail(v))).map(normalizeEmail));
}

/* ---- Who is behind a thread or a subscriber ------------------------------ */

export async function conversationSeed(conversationId: string): Promise<(Seed & { label: string }) | null> {
  const convo = await prisma.conversation.findUnique({
    where: { id: conversationId },
    select: {
      visitorId: true,
      customer: { select: { email: true, fullName: true } },
      order: { select: { email: true } },
    },
  });
  if (!convo) return null;
  const recipient = await chatRecipient(convo);
  const emails = cleanEmails([convo.customer?.email, convo.order?.email, recipient?.email]);
  return {
    emails,
    visitorIds: unique([convo.visitorId]),
    label:
      convo.customer?.fullName ||
      emails[0] ||
      (convo.visitorId ? visitorLabel(convo.visitorId) : "Unknown visitor"),
  };
}

export async function subscriberSeed(subscriberId: string): Promise<(Seed & { label: string }) | null> {
  const sub = await prisma.subscriber.findUnique({
    where: { id: subscriberId },
    select: { email: true, visitorId: true },
  });
  if (!sub) return null;
  return {
    emails: cleanEmails([sub.email]),
    visitorIds: unique([sub.visitorId]),
    label: sub.email,
  };
}

/**
 * Everything tied to a seed: the devices that chatted as that customer, gave
 * that email on the website, or run the app signed in as them — and the IP
 * each was last seen on.
 */
async function expand(seed: Seed): Promise<{ emails: string[]; visitorIds: string[]; ips: string[] }> {
  const emails = seed.emails;
  const customers = emails.length
    ? await prisma.customer.findMany({ where: { email: { in: emails } }, select: { id: true } })
    : [];
  const customerIds = customers.map((c) => c.id);

  const [threads, byEmail, installs] = await Promise.all([
    customerIds.length
      ? prisma.conversation.findMany({
          where: { customerId: { in: customerIds }, visitorId: { not: "" } },
          select: { visitorId: true },
        })
      : [],
    emails.length
      ? prisma.visitor.findMany({ where: { email: { in: emails } }, select: { id: true } })
      : [],
    customerIds.length
      ? prisma.appInstall.findMany({
          where: { customerId: { in: customerIds }, visitorId: { not: null } },
          select: { visitorId: true },
        })
      : [],
  ]);

  const visitorIds = unique([
    ...seed.visitorIds,
    ...threads.map((t) => t.visitorId),
    ...byEmail.map((v) => v.id),
    ...installs.map((i) => i.visitorId),
  ]);
  const visitors = visitorIds.length
    ? await prisma.visitor.findMany({ where: { id: { in: visitorIds } }, select: { lastIp: true } })
    : [];
  return { emails, visitorIds, ips: unique(visitors.map((v) => v.lastIp)) };
}

/* ---- Block, unblock, look up --------------------------------------------- */

function matching(seed: Seed) {
  const or = [
    ...(seed.emails.length ? [{ emails: { hasSome: seed.emails } }] : []),
    ...(seed.visitorIds.length ? [{ visitorIds: { hasSome: seed.visitorIds } }] : []),
  ];
  return or.length ? { OR: or } : null;
}

/** The block covering this person, if any. */
export async function findBlock(seed: Seed): Promise<{ id: string } | null> {
  const where = matching(seed);
  if (!where) return null;
  return prisma.block.findFirst({ where, select: { id: true } });
}

export interface BlockResult {
  ok: true;
  emails: number;
  devices: number;
  ips: string[];
  /** The operator's own IP, left out so they do not block themselves. */
  skippedIp: string | null;
}

export async function createBlock(
  seed: Seed & { label: string },
  source: BlockSource,
  operatorIp: string | null,
): Promise<BlockResult | { ok: false; error: string }> {
  const found = await expand(seed);
  const ips = found.ips.filter((ip) => ip !== operatorIp);
  const skippedIp = ips.length < found.ips.length ? operatorIp : null;
  if (!found.emails.length && !found.visitorIds.length && !ips.length) {
    return { ok: false, error: "There is nothing to block them by yet: no email, device or IP on file." };
  }

  const existing = await findBlock(seed);
  const data = {
    label: seed.label.slice(0, 200),
    emails: found.emails,
    visitorIds: found.visitorIds,
    ips,
    source,
  };
  if (existing) {
    // Blocking again refreshes what is known: new devices, a new IP.
    const prior = await prisma.block.findUniqueOrThrow({ where: { id: existing.id } });
    await prisma.block.update({
      where: { id: existing.id },
      data: {
        emails: unique([...prior.emails, ...data.emails]),
        visitorIds: unique([...prior.visitorIds, ...data.visitorIds]),
        ips: unique([...prior.ips, ...data.ips]),
      },
    });
  } else {
    await prisma.block.create({ data });
  }
  return { ok: true, emails: found.emails.length, devices: found.visitorIds.length, ips, skippedIp };
}

/** Lets this person back in: every block that names any of their identifiers. */
export async function removeBlocksFor(seed: Seed): Promise<number> {
  const where = matching(seed);
  if (!where) return 0;
  const { count } = await prisma.block.deleteMany({ where });
  return count;
}

export async function removeBlock(id: string): Promise<void> {
  await prisma.block.deleteMany({ where: { id } });
}

/* ---- The email check at each form ---------------------------------------- */

/**
 * For any form that takes an email address: sign-in, checkout, chat and the
 * newsletter. A blocked email gets the blocked response, and the device it
 * was typed on joins the block, so the rest of the site closes to it too.
 *
 * Returns null when the request may go ahead.
 */
export async function refuseIfBlocked(req: NextRequest, email: string): Promise<NextResponse | null> {
  if (!isValidEmail(email)) return null;
  const block = await prisma.block
    .findFirst({
      where: { emails: { has: normalizeEmail(email) } },
      select: { id: true, visitorIds: true },
    })
    .catch((err) => {
      // Same rule as the gate: an outage must not stop every checkout.
      console.error("[blocking] email check failed:", err);
      return null;
    });
  if (!block) return null;
  if (await isAdminRequest(req)) return null;

  const visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
  if (visitorId && !block.visitorIds.includes(visitorId)) {
    await prisma.block
      .update({ where: { id: block.id }, data: { visitorIds: { push: visitorId } } })
      .catch(() => {});
  }
  return blockedResponse(req);
}

/**
 * The live check, for the endpoints a blocked person can keep using after a
 * block: sending in a chat they already have open. The page gate re-reads
 * the list only every half hour (see block-gate.ts) so the database can
 * sleep; this reads the table itself, inside a request that writes to the
 * database anyway, so a chat goes quiet the moment the operator presses
 * Block. Matches the device cookie, the IP and the email, as the gate does.
 */
export async function refuseIfBlockedNow(
  req: NextRequest,
  email?: string | null,
): Promise<NextResponse | null> {
  const visitorId = req.cookies.get(VISITOR_COOKIE)?.value;
  const ip = extractIp(req.headers);
  const mail = email && isValidEmail(email) ? normalizeEmail(email) : null;
  const or = [
    ...(visitorId ? [{ visitorIds: { has: visitorId } }] : []),
    ...(ip ? [{ ips: { has: ip } }] : []),
    ...(mail ? [{ emails: { has: mail } }] : []),
  ];
  if (or.length === 0) return null;
  const block = await prisma.block
    .findFirst({ where: { OR: or }, select: { id: true } })
    .catch((err) => {
      // Same rule as the gate: an outage must not stop every chat.
      console.error("[blocking] live check failed:", err);
      return null;
    });
  if (!block) return null;
  if (await isAdminRequest(req)) return null;
  return blockedResponse(req);
}
