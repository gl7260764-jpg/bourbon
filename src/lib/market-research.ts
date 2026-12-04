import { prisma } from "@/lib/prisma";
import { getSetting, setSetting } from "@/lib/settings";
import { sourceKey, structuredResponse, type WebSource } from "@/lib/openai";
import type { ResearchRun, TrendingBottle } from "@/lib/market-research-constants";

/**
 * "Trending bottles": what US whiskey buyers are hunting for right now that
 * this shop doesn't carry, found by OpenAI with live web search.
 *
 * This is a lead list for the buyer, not a fact. So every suggestion keeps
 * the pages it came from, and a link the model names is only shown if the
 * search actually opened that page. A model will happily cite a plausible
 * URL it never visited, and a dead link next to a "hot" bottle is exactly
 * the kind of thing that makes someone chase a rumour.
 *
 * Runs are kept in the Setting table (the newest few), so the page still shows
 * the last research after a reload and the next run can steer away from
 * repeating it. Each run costs a paid web search, so nothing runs on its own:
 * only the button starts one.
 */

const HISTORY_KEY = "market-research.history";
const HISTORY_LIMIT = 12;
/** Suggestions from this many recent runs are named to the model as "already suggested". */
const AVOID_RUNS = 4;
export const BOTTLES_PER_RUN = 4;

export async function loadResearchHistory(): Promise<ResearchRun[]> {
  const raw = await getSetting(HISTORY_KEY, "");
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ResearchRun[]) : [];
  } catch {
    return [];
  }
}

/* ---- Is this already in the catalogue? ----------------------------------- */

/** Words that say nothing about WHICH bottle it is. */
const FILLER = new Set([
  "the", "a", "of", "and", "&", "bourbon", "whiskey", "whisky", "kentucky", "straight", "tennessee",
  "american", "rye", "year", "years", "yr", "old", "aged", "edition", "release", "bottle", "proof",
]);

function nameTokens(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/['’`]/g, "")
      .replace(/(\d+)\s*-?\s*(yr|year)s?/g, "$1")
      .split(/[^a-z0-9]+/)
      .filter((t) => t && !FILLER.has(t)),
  );
}

/**
 * Same bottle if every distinguishing word of one name is in the other:
 * "Weller 12" matches "W.L. Weller 12 Year Wheated Bourbon", but "Blanton's
 * Original Single Barrel" does not match "Blanton's Straight From the Barrel".
 * Errs toward "we have it" — a missed lead costs less than telling the buyer
 * to source something already on the shelf.
 */
function sameBottle(a: Set<string>, b: Set<string>): boolean {
  if (a.size === 0 || b.size === 0) return false;
  const [small, big] = a.size <= b.size ? [a, b] : [b, a];
  for (const t of small) if (!big.has(t)) return false;
  return true;
}

/* ---- The research call --------------------------------------------------- */

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["bottles"],
  properties: {
    bottles: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "distillery", "category", "demandSignal", "why", "priceRange", "sources"],
        properties: {
          name: { type: "string" },
          distillery: { type: "string" },
          category: { type: "string" },
          demandSignal: { type: "string" },
          why: { type: "string" },
          priceRange: { type: "string" },
          sources: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["url", "title"],
              properties: { url: { type: "string" }, title: { type: "string" } },
            },
          },
        },
      },
    },
  },
} as const;

type Raw = { bottles: Array<Omit<TrendingBottle, "sources"> & { sources: WebSource[] }> };

/** Inline "([site](url))" citations belong in the sources list, not the prose. */
function cleanProse(s: string): string {
  return s
    .replace(/\s*\(\[[^\]]*\]\([^)]*\)\)/g, "")
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export async function runMarketResearch(): Promise<ResearchRun> {
  const [catalogue, history] = await Promise.all([
    /* Archived bottles too: the buyer has already dealt with those, and
       "go source X" about one they delisted is noise. */
    prisma.product.findMany({ select: { name: true, distillery: true } }),
    loadResearchHistory(),
  ]);

  const recentlySuggested = [
    ...new Set(history.slice(0, AVOID_RUNS).flatMap((r) => r.bottles.map((b) => b.name))),
  ];
  const today = new Date().toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" });

  const { data, sources, model } = await structuredResponse<Raw>({
    schemaName: "trending_bottles",
    schema: SCHEMA,
    webSearch: true,
    effort: "low",
    timeoutMs: 110_000,
    instructions: [
      "You are the buying assistant for a small US online shop selling bourbon, rye and other American whiskey.",
      `Today is ${today}. Use web search to find which bottles US whiskey buyers are actively hunting for RIGHT NOW — this month and the last few weeks — not all-time classics everyone already knows.`,
      "Good evidence: releases and allocations landing now, sell-outs, lotteries/raffles, secondary-market price jumps, recent award wins, heavy current coverage on whiskey news sites, retailers or forums.",
      "Only suggest bottles a small retailer could realistically try to source (distributor allocation, a new release, a restock), not a single cask that no longer exists.",
      "Every bottle must be backed by pages you actually opened or saw in search results; list them in sources with their exact URLs. Never invent a URL, price, release date or statistic.",
      "Fields: name = the full bottle name a buyer would search; distillery = producer; category = e.g. 'Bourbon', 'Rye', 'Wheated bourbon'; demandSignal = at most 8 words naming the main signal, e.g. 'Fall 2026 allocation, selling out'; why = 1–2 sentences with the specific evidence and when it happened; priceRange = typical US retail (MSRP), plus secondary price if it's far higher.",
    ].join("\n"),
    input: [
      `Find ${BOTTLES_PER_RUN} bottles in high demand right now.`,
      "",
      "The shop ALREADY SELLS these — do not suggest any of them or another size/label of the same bottle:",
      catalogue.map((p) => `- ${p.name} (${p.distillery})`).join("\n"),
      "",
      recentlySuggested.length
        ? `Already suggested in recent research — find different ones unless one is clearly the biggest story right now:\n${recentlySuggested.map((n) => `- ${n}`).join("\n")}`
        : "",
    ].join("\n"),
  });

  /* Only links to pages the search really reached. */
  const consulted = new Map(sources.map((s) => [sourceKey(s.url), s]));
  const owned = catalogue.map((p) => ({ name: p.name, tokens: nameTokens(p.name) }));

  const dropped: string[] = [];
  const bottles: TrendingBottle[] = [];
  for (const b of data.bottles ?? []) {
    const name = b.name?.trim();
    if (!name) continue;
    const match = owned.find((o) => sameBottle(o.tokens, nameTokens(name)));
    if (match) {
      dropped.push(`${name} (you sell ${match.name})`);
      continue;
    }
    const verified = new Map<string, WebSource>();
    for (const s of b.sources ?? []) {
      const seen = consulted.get(sourceKey(s.url));
      if (seen) verified.set(sourceKey(s.url), { url: seen.url, title: s.title || seen.title });
    }
    bottles.push({
      name,
      distillery: b.distillery?.trim() ?? "",
      category: b.category?.trim() ?? "",
      demandSignal: cleanProse(b.demandSignal ?? ""),
      why: cleanProse(b.why ?? ""),
      priceRange: cleanProse(b.priceRange ?? ""),
      sources: [...verified.values()].slice(0, 4),
    });
    if (bottles.length === BOTTLES_PER_RUN) break;
  }

  const run: ResearchRun = {
    id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    at: new Date().toISOString(),
    model,
    bottles,
    dropped,
  };
  await setSetting(HISTORY_KEY, JSON.stringify([run, ...history].slice(0, HISTORY_LIMIT)));
  return run;
}
