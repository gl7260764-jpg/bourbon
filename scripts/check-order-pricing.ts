/**
 * Checks the checkout arithmetic in src/lib/order-pricing.ts — the one
 * function both the checkout summary and the orders route charge with.
 *
 *   npm run check:pricing
 *
 * Pure: no database, no network. Exits non-zero on the first wrong figure.
 * Run it after changing a price, a percentage or the rounding.
 */
import {
  calculateDiscounts,
  cleanGiftNote,
  oneTimeFlags,
  priceOrder,
  type PricingInput,
} from "../src/lib/order-pricing";

const base: PricingInput = {
  subtotal: 200,
  shipping: "standard",
  mysteryBox: false,
  giftNote: false,
  subscriber: false,
  appInstall: false,
  paymentRate: 0,
  paymentLabel: "Zelle",
};
const CRYPTO = { paymentRate: 0.1, paymentLabel: "Cryptocurrency" };

interface Case {
  name: string;
  input: Partial<PricingInput>;
  expect: {
    discount: number;
    shipping: number;
    addOns: number;
    total: number;
    lines?: [string, number][];
  };
}

const cases: Case[] = [
  // Shipping
  { name: "Regular, under $500", input: {}, expect: { discount: 0, shipping: 9.99, addOns: 0, total: 209.99 } },
  { name: "Regular, $499.99", input: { subtotal: 499.99 }, expect: { discount: 0, shipping: 9.99, addOns: 0, total: 509.98 } },
  { name: "Regular, exactly $500 (free)", input: { subtotal: 500 }, expect: { discount: 0, shipping: 0, addOns: 0, total: 500 } },
  { name: "Express, under $500", input: { shipping: "express" }, expect: { discount: 0, shipping: 50, addOns: 0, total: 250 } },
  { name: "Express, over $500 (never free)", input: { shipping: "express", subtotal: 650 }, expect: { discount: 0, shipping: 50, addOns: 0, total: 700 } },

  // Add-ons
  { name: "Neither add-on", input: {}, expect: { discount: 0, shipping: 9.99, addOns: 0, total: 209.99 } },
  { name: "Mystery Box only", input: { mysteryBox: true }, expect: { discount: 0, shipping: 9.99, addOns: 49.99, total: 259.98 } },
  { name: "Gift Note only", input: { giftNote: true }, expect: { discount: 0, shipping: 9.99, addOns: 4.99, total: 214.98 } },
  { name: "Both add-ons", input: { mysteryBox: true, giftNote: true }, expect: { discount: 0, shipping: 9.99, addOns: 54.98, total: 264.97 } },
  { name: "Add-ons do not reach free shipping ($480 + $54.98)", input: { subtotal: 480, mysteryBox: true, giftNote: true }, expect: { discount: 0, shipping: 9.99, addOns: 54.98, total: 544.97 } },

  // One-time discounts
  { name: "Subscriber only", input: { subscriber: true }, expect: { discount: 20, shipping: 9.99, addOns: 0, total: 189.99, lines: [["Email subscriber discount (one-time)", 20]] } },
  { name: "App install only", input: { appInstall: true }, expect: { discount: 20, shipping: 9.99, addOns: 0, total: 189.99, lines: [["App install discount (one-time)", 20]] } },
  { name: "Subscriber + app", input: { subscriber: true, appInstall: true }, expect: { discount: 40, shipping: 9.99, addOns: 0, total: 169.99 } },
  {
    name: "Both already used (oneTimeFlags)",
    input: oneTimeFlags({ subscriber: true, appInstall: true }, { subscriber: true, appInstall: true }),
    expect: { discount: 0, shipping: 9.99, addOns: 0, total: 209.99, lines: [] },
  },
  {
    name: "Subscriber used, app unused",
    input: oneTimeFlags({ subscriber: true, appInstall: true }, { subscriber: true, appInstall: false }),
    expect: { discount: 20, shipping: 9.99, addOns: 0, total: 189.99, lines: [["App install discount (one-time)", 20]] },
  },
  { name: "Crypto 10% only", input: { ...CRYPTO }, expect: { discount: 20, shipping: 9.99, addOns: 0, total: 189.99, lines: [["Cryptocurrency discount (10%)", 20]] } },
  {
    name: "Subscriber + app + crypto (additive, 30%)",
    input: { subscriber: true, appInstall: true, ...CRYPTO },
    expect: {
      discount: 60, shipping: 9.99, addOns: 0, total: 149.99,
      lines: [["Email subscriber discount (one-time)", 20], ["App install discount (one-time)", 20], ["Cryptocurrency discount (10%)", 20]],
    },
  },
  {
    name: "Each line rounded down ($129.99 x 10% = $12.99)",
    input: { subtotal: 129.99, subscriber: true, appInstall: true, ...CRYPTO },
    expect: { discount: 38.97, shipping: 9.99, addOns: 0, total: 101.01 },
  },
  {
    name: "Add-ons never discounted (30% off $200 only)",
    input: { subscriber: true, appInstall: true, ...CRYPTO, mysteryBox: true, giftNote: true },
    expect: { discount: 60, shipping: 9.99, addOns: 54.98, total: 204.97 },
  },
  {
    name: "Free shipping keyed on undiscounted $520",
    input: { subtotal: 520, subscriber: true, appInstall: true },
    expect: { discount: 104, shipping: 0, addOns: 0, total: 416 },
  },
  {
    name: "Express + all discounts + both add-ons on $600",
    input: { subtotal: 600, shipping: "express", subscriber: true, appInstall: true, ...CRYPTO, mysteryBox: true, giftNote: true },
    expect: { discount: 180, shipping: 50, addOns: 54.98, total: 524.98 },
  },
  {
    name: "Cap: 10% + 10% + a 95% rail = 115% is capped at the subtotal",
    input: { subscriber: true, appInstall: true, paymentRate: 0.95, paymentLabel: "Test rail", shipping: "express", mysteryBox: true, giftNote: true },
    expect: {
      discount: 200, shipping: 50, addOns: 54.98, total: 104.98,
      lines: [["Email subscriber discount (one-time)", 20], ["App install discount (one-time)", 20], ["Test rail discount (95%)", 160]],
    },
  },
];

let failed = 0;
const near = (a: number, b: number) => Math.abs(a - b) < 0.005;
const rows: string[] = [];

for (const c of cases) {
  const p = priceOrder({ ...base, ...c.input });
  const problems: string[] = [];
  if (!near(p.discount, c.expect.discount)) problems.push(`discount ${p.discount} != ${c.expect.discount}`);
  if (!near(p.shippingCost, c.expect.shipping)) problems.push(`shipping ${p.shippingCost} != ${c.expect.shipping}`);
  if (!near(p.addOnsTotal, c.expect.addOns)) problems.push(`add-ons ${p.addOnsTotal} != ${c.expect.addOns}`);
  if (!near(p.total, c.expect.total)) problems.push(`total ${p.total} != ${c.expect.total}`);
  // Invariants that must hold for every order.
  const lineSum = p.discountLines.reduce((n, l) => n + l.amount, 0);
  if (!near(lineSum, p.discount)) problems.push(`lines sum ${lineSum} != discount ${p.discount}`);
  if (p.discount > p.subtotal + 0.001) problems.push(`discount ${p.discount} exceeds subtotal ${p.subtotal}`);
  if (!near(p.total, p.subtotal - p.discount + p.shippingCost + p.addOnsTotal)) problems.push("total != subtotal - discount + shipping + add-ons");
  if (c.expect.lines) {
    const got = p.discountLines.map((l) => [l.label, l.amount] as [string, number]);
    if (JSON.stringify(got) !== JSON.stringify(c.expect.lines)) problems.push(`lines ${JSON.stringify(got)}`);
  }

  const status = problems.length ? "FAIL" : "ok  ";
  if (problems.length) failed++;
  rows.push(
    `${status} ${c.name.padEnd(62)} sub ${p.subtotal.toFixed(2).padStart(7)}  −${p.discount.toFixed(2).padStart(6)}  ship ${p.shippingCost.toFixed(2).padStart(5)}  +add ${p.addOnsTotal.toFixed(2).padStart(5)}  = ${p.total.toFixed(2).padStart(7)}` +
      (p.discountReason ? `  [${p.discountReason}]` : "") +
      (problems.length ? `\n     ${problems.join("; ")}` : ""),
  );
}

// Float traps the integer arithmetic exists to avoid: 0.29 * 100 in floats
// is 28.999999999999996, which a naive floor turns into 28.
const trap = calculateDiscounts(1, { subscriber: false, appInstall: false }, { rate: 0.29, label: "Trap" });
const trapOk = near(trap.total, 0.29);
if (!trapOk) failed++;
rows.push(`${trapOk ? "ok  " : "FAIL"} 29% of $1.00 is $0.29, not $0.28 (float trap)${trapOk ? "" : ` — got ${trap.total}`}`);

const note = cleanGiftNote("  Happy birthday!\r\n\r\n\r\n\r\nLove, Sam\u0007  ");
const noteOk = note === "Happy birthday!\n\nLove, Sam";
if (!noteOk) failed++;
rows.push(`${noteOk ? "ok  " : "FAIL"} gift note is trimmed, line breaks normalised, control characters dropped${noteOk ? "" : ` — got ${JSON.stringify(note)}`}`);

console.log(rows.join("\n"));
console.log(failed ? `\n${failed} failed` : `\nall ${rows.length} checks passed`);
process.exit(failed ? 1 : 0);
