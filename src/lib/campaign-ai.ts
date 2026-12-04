import { prisma } from "@/lib/prisma";
import {
  EMPTY_CAMPAIGN_FIELDS,
  normalizeCampaignFields,
  type AiCampaignNote,
} from "@/lib/campaign-constants";
import { campaignProductIds } from "@/lib/campaigns";
import { OpenAIError, structuredResponse } from "@/lib/openai";
import { getSetting, setSetting } from "@/lib/settings";

/**
 * "Generate campaign": a draft written by OpenAI around the bottles selling
 * best right now that the list has not just been shown.
 *
 * The CODE picks the bottles; the model only writes. Best sellers are a
 * database fact, and "not in the last three campaigns" is a rule the operator
 * can predict — neither is something to hand to a model and hope. The model
 * gets a fact sheet per bottle and is told to use nothing else.
 *
 * Nothing is sent. The result is an ordinary draft in the composer, where the
 * operator reads it, edits it and presses send — same as one they wrote.
 */

/** Hero plus a row of three, which is what the last few campaigns carried. */
export const AI_CAMPAIGN_BOTTLES = 4;
/** Bottles in this many of the most recent campaigns are skipped. */
const RECENT_CAMPAIGNS = 3;
/**
 * Best sellers are counted over the first window with enough orders to rank
 * AI_CAMPAIGN_BOTTLES bottles. Order volume here is low and lumpy — one order
 * in a month is normal — so a fixed 30 days would often rank nothing.
 */
const WINDOWS_DAYS = [30, 90, 365, null] as const;
const DAY_MS = 86_400_000;
/** Orders that never turned into a sale don't make a bottle popular. */
const NOT_A_SALE = ["CANCELLED", "REFUNDED"] as const;

const NOTE_PREFIX = "campaign-ai:";

export async function getAiCampaignNote(campaignId: string): Promise<AiCampaignNote | null> {
  const raw = await getSetting(NOTE_PREFIX + campaignId, "");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AiCampaignNote;
  } catch {
    return null;
  }
}

export async function deleteAiCampaignNote(campaignId: string): Promise<void> {
  await prisma.setting.deleteMany({ where: { key: NOTE_PREFIX + campaignId } });
}

const periodLabel = (days: number | null) => (days === null ? "all time" : `the last ${days} days`);

const money = (v: unknown) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(v));

async function salesSince(since: Date | null) {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: {
      productId: { not: null },
      order: {
        status: { notIn: [...NOT_A_SALE] },
        ...(since ? { createdAt: { gte: since } } : {}),
      },
    },
    _count: { _all: true },
    _sum: { quantity: true },
  });
  return new Map(
    rows.map((r) => [r.productId as string, { orders: r._count._all, units: r._sum.quantity ?? 0 }]),
  );
}

/** Everything the model may say about a bottle, as plain lines. */
function factSheet(
  p: Awaited<ReturnType<typeof loadSellable>>[number],
  sales: { orders: number; units: number },
  period: string,
  featured: boolean,
): string {
  const mash = [
    p.cornPercent != null && `${p.cornPercent}% corn`,
    p.ryePercent != null && `${p.ryePercent}% rye`,
    p.wheatPercent != null && `${p.wheatPercent}% wheat`,
    p.maltedBarleyPct != null && `${p.maltedBarleyPct}% malted barley`,
  ].filter(Boolean);
  const specs = [
    p.ageYears ? `${p.ageYears} years old` : p.isNAS ? "no age statement" : null,
    `${Number(p.proof)} proof`,
    p.caskType,
    p.finishCask && `finished in ${p.finishCask} casks`,
    p.isAllocated && "allocated",
    p.isLimitedEdition && "limited edition",
    p.releaseYear && `${p.releaseYear} release`,
  ].filter(Boolean);
  const compareAt =
    p.compareAtPrice && Number(p.compareAtPrice) > Number(p.bottlePrice) ? ` (was ${money(p.compareAtPrice)})` : "";
  const lines = [
    `${featured ? "FEATURED BOTTLE" : "Also in this email"}: ${p.name}${p.subtitle ? ` — ${p.subtitle}` : ""}`,
    `Distillery: ${p.distillery}${p.region ? `, ${p.region}` : ""}`,
    sales.orders > 0
      ? `Sales: ordered ${sales.orders} ${sales.orders === 1 ? "time" : "times"} (${sales.units} ${sales.units === 1 ? "unit" : "units"}) in ${period}`
      : `Sales: no orders in ${period} — do NOT call this a best seller`,
    specs.length && `Specs: ${specs.join(", ")}`,
    mash.length && `Mash bill: ${mash.join(", ")}`,
    p.flavorTags.length && `Flavour tags: ${p.flavorTags.join(", ")}`,
    p.palate && `Palate: ${p.palate.slice(0, 220)}`,
    `Price: ${money(p.bottlePrice)}${compareAt} — printed in the email automatically, don't repeat it`,
    `Availability: ${p.availability.replace("_", " ").toLowerCase()}${p.stockBottles > 0 && p.stockBottles <= 12 ? `, ${p.stockBottles} bottles left` : ""}`,
    `About: ${p.description.replace(/\s+/g, " ").slice(0, 400)}`,
  ];
  return lines.filter(Boolean).join("\n");
}

function loadSellable() {
  return prisma.product.findMany({
    /* Sold-out and archived bottles would send the list to a page it can't
       buy from. */
    where: { availability: { notIn: ["ARCHIVED", "SOLD_OUT"] } },
    select: {
      id: true,
      name: true,
      subtitle: true,
      description: true,
      distillery: true,
      region: true,
      ageYears: true,
      isNAS: true,
      proof: true,
      caskType: true,
      finishCask: true,
      releaseYear: true,
      isAllocated: true,
      isLimitedEdition: true,
      cornPercent: true,
      ryePercent: true,
      wheatPercent: true,
      maltedBarleyPct: true,
      flavorTags: true,
      palate: true,
      bottlePrice: true,
      compareAtPrice: true,
      availability: true,
      stockBottles: true,
      isFeatured: true,
      createdAt: true,
    },
  });
}

const COPY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["subject", "preheader", "eyebrow", "body", "ctaLabel", "urgency"],
  properties: {
    subject: { type: "string" },
    preheader: { type: "string" },
    eyebrow: { type: "string" },
    body: { type: "string" },
    ctaLabel: { type: "string" },
    urgency: { type: "string" },
  },
} as const;

type Copy = { subject: string; preheader: string; eyebrow: string; body: string; ctaLabel: string; urgency: string };

/** Picks the bottles, has the copy written, saves a draft. Returns its id. */
export async function generateAiCampaign(): Promise<{ id: string }> {
  const [sellable, recentRows] = await Promise.all([
    loadSellable(),
    prisma.campaign.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        productId: true,
        productIds: true,
        subject: true,
        preheader: true,
        eyebrow: true,
        body: true,
      },
    }),
  ]);
  if (sellable.length === 0) {
    throw new OpenAIError("There are no bottles in stock to build a campaign around.", 409);
  }

  /* Empty drafts are noise; a campaign "counts" once it has bottles. Drafts
     count as well as sent ones, so pressing Generate twice gives two
     different sets rather than the same four again. */
  const recent = recentRows.filter((c) => campaignProductIds(c).length > 0).slice(0, RECENT_CAMPAIGNS);

  /* Skip the last three campaigns' bottles — unless that leaves too few to
     fill an email, in which case look back over fewer campaigns. A short
     catalogue repeating itself beats a campaign with one bottle in it. */
  let checked = recent.length;
  let excluded = new Set<string>();
  for (; checked >= 0; checked--) {
    excluded = new Set(recent.slice(0, checked).flatMap((c) => campaignProductIds(c)));
    if (sellable.filter((p) => !excluded.has(p.id)).length >= AI_CAMPAIGN_BOTTLES || checked === 0) break;
  }
  const remaining = sellable.filter((p) => !excluded.has(p.id));

  let sales = new Map<string, { orders: number; units: number }>();
  let days: number | null = null;
  for (const w of WINDOWS_DAYS) {
    days = w;
    sales = await salesSince(w === null ? null : new Date(Date.now() - w * DAY_MS));
    if (remaining.filter((p) => sales.has(p.id)).length >= AI_CAMPAIGN_BOTTLES) break;
  }
  const period = periodLabel(days);
  const salesOf = (id: string) => sales.get(id) ?? { orders: 0, units: 0 };

  /* Most orders first, then most units. If fewer than four bottles sold at
     all, the rest fill from featured, then newest — and their fact sheet says
     they are not best sellers, so the copy can't claim it. */
  const picked = [...remaining]
    .sort(
      (a, b) =>
        salesOf(b.id).orders - salesOf(a.id).orders ||
        salesOf(b.id).units - salesOf(a.id).units ||
        Number(b.isFeatured) - Number(a.isFeatured) ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    )
    .slice(0, AI_CAMPAIGN_BOTTLES);

  const voice = recentRows
    .filter((c) => c.subject && c.body)
    .slice(0, 3)
    .map(
      (c, i) =>
        `Previous campaign ${i + 1}\nSubject: ${c.subject}\nPreheader: ${c.preheader}\nEyebrow: ${c.eyebrow}\nBody:\n${c.body.slice(0, 900)}`,
    )
    .join("\n\n---\n\n");

  const today = new Date().toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" });

  const { data, model } = await structuredResponse<Copy>({
    schemaName: "campaign_copy",
    schema: COPY_SCHEMA,
    effort: "low",
    timeoutMs: 80_000,
    instructions: [
      "You write marketing emails for an online bourbon shop. The list is whiskey enthusiasts who opted in.",
      "Voice: plain, confident and specific, like the previous campaigns you're shown. Short sentences. No hype words (elevate, indulge, unmissable, curated, journey, treasure, nectar), no exclamation marks, no clichés about 'the perfect pour'.",
      "Facts: use ONLY what the bottle fact sheets say. Never invent tasting notes, awards, ages, proofs, prices, discounts, deadlines, shipping promises or stock counts. If a sheet says a bottle had no orders, don't call it a best seller or popular.",
      "These bottles were chosen because they are what customers have ordered most from the shop recently (period given). You may say so; don't quote the order numbers.",
      "Fields:",
      "- subject: at most 60 characters, at most one emoji. Inviting and human, the way a shop owner would write to regulars — not a report ('Recent orders point to…'). A fresh angle: don't reuse a previous campaign's subject or its wording.",
      "- preheader: at most 110 characters. Adds to the subject rather than repeating it; naming the bottles works well.",
      "- eyebrow: at most 40 characters. A small label above the featured bottle saying why it leads.",
      "- body: 60 to 110 words in 2 or 3 short paragraphs separated by one blank line. Open with one sentence on the angle (what customers have been ordering), not with a spec. Mention every bottle, featured one first, each with one or two concrete details (age, proof, distillery, one flavour) — not its full tasting notes. Put each bottle's name in **double asterisks** the first time it appears. No links, no headings, no bullet lists, no greeting, no sign-off — the email adds its own header and footer. Don't state prices; they print under each bottle.",
      "- ctaLabel: at most 28 characters, for the button to the featured bottle, e.g. 'Shop Weller 12'.",
      "- urgency: one plain sentence under 90 characters stating one fact: a stock count that appears in a fact sheet, or that the bottles are allocated, e.g. 'All four are allocated, so we can't promise a restock.' Empty string if no sheet supports it.",
    ].join("\n"),
    input: [
      `Today is ${today}. Best sellers were counted over ${period}.`,
      "",
      "BOTTLES (in the order they appear in the email):",
      "",
      picked.map((p, i) => factSheet(p, salesOf(p.id), period, i === 0)).join("\n\n"),
      "",
      voice ? `PREVIOUS CAMPAIGNS — match this voice, but don't reuse their subjects, eyebrows or opening sentences:\n\n${voice}` : "",
    ].join("\n"),
  });

  const { fields } = normalizeCampaignFields({
    ...EMPTY_CAMPAIGN_FIELDS,
    subject: data.subject,
    preheader: data.preheader,
    eyebrow: data.eyebrow,
    /* Blank on purpose: the featured bottle's name fills it, which is how
       the campaigns written by hand have looked. */
    heading: "",
    body: data.body.replace(/\n{3,}/g, "\n\n"),
    ctaLabel: data.ctaLabel,
    urgency: data.urgency,
    productId: picked[0]?.id ?? null,
    productIds: picked.map((p) => p.id),
    audience: "ALL",
  });

  const campaign = await prisma.campaign.create({ data: fields, select: { id: true } });

  const note: AiCampaignNote = {
    generatedAt: new Date().toISOString(),
    model,
    period,
    picked: picked.map((p) => ({ name: p.name, ...salesOf(p.id) })),
    skipped: sellable.filter((p) => excluded.has(p.id)).map((p) => p.name),
    checkedCampaigns: checked,
  };
  await setSetting(NOTE_PREFIX + campaign.id, JSON.stringify(note));

  return campaign;
}
